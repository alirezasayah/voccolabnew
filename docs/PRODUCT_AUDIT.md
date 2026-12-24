# VOCCO Lab: product consistency, configuration and reliability audit

Status: audit delivered; **Phase 1 repairs implemented** (see `docs/RELIABILITY.md`): A1, A2, A3, E1, B1/E2. Phase 2 decision-free items (Q1, Q9, Q10, B3, B5, B6, B7) are implemented (see `docs/CONFIG_INTEGRITY.md`). Phase 3 (L5/L6 multi-tab overwrite, R2 post-end adjustments, session ownership) is implemented (see `docs/STATE_ARCHITECTURE.md`). Everything else below is still open. Findings in this document describe the state at commit `bf61329`, before the repairs.
Scope of source: repo `alirezasayah/voccolabnew` at commit `bf61329` (prototype engine `src-prototype/class-contest.html`, build patches `build/make-index.cjs`, overrides `public/*.js`, relay `server.js`, `hosted.js`).
Probe scripts that produced the evidence: `audit/probes/*.cjs` (diagnostic only, not part of `tests/run-all.sh`). They drive the real built app in headless Chromium on localhost.

## How to read this report

Every finding carries one evidence label:

- **VERIFIED (probe)**: reproduced by running the app; the probe file is named.
- **VERIFIED (code)**: traced in source with file/function; not reproduced at runtime.
- **SUSPECTED**: plausible from code, not confirmed.
- **NOT TESTED**: could not be examined here.

Limits of this audit: all runtime evidence is from emulated Chromium on localhost. No physical phones, no real network, no ArvanCloud deployment, no real Supabase project. The persistence layer is browser `localStorage`; there is **no database** in the tested path, so "database interactions" means localStorage plus the in-memory relay. Existing automated tests (432 PASS) were not treated as proof; several defects below exist alongside a green suite.

## Executive summary

The product is mostly internally consistent for the main paths (quiz modes, timers, completion rules, board and Match & Build settings are all referenced by the engine). The serious problems are not in individual settings but in **what happens around them**:

1. A live class can be destroyed by one click (launching another activity replaces the running session with no confirmation).
2. Saving can fail silently in several places (storage errors, empty title) while the interface shows success.
3. A corrupted library is silently replaced by sample data.
4. A Ready activity is never re-validated at launch; a deleted card deck makes students see "Activity complete" instantly.
5. A few visible settings are ignored or overridden (`Show ranking to learners`, question points in "first 3", capacity number, role-play timer).
6. Groups of three are given two learners with the same role.

Severity is given per finding; the repair roadmap is at the end.

## The five systems: what exists

| System | Authoring | Engine | Status |
|---|---|---|---|
| Answer & Check | Yes (quiz, mc/tf/short etc.) | Yes | Implemented, probed |
| Exchange & Interview | Yes (interview, questionnaire, info gap, role-play, find-someone-who, boards) | Yes | Implemented, partly probed |
| Match & Build | Yes | Yes | Settings referenced in engine; **runtime not probed** |
| Discuss & Decide | **No** (a "formats" placeholder card only, prototype line 856) | **No** | Spec never supplied: product decision required |
| Describe & Guess | **No** | **No** | Spec never supplied: product decision required |

Nothing was invented for the last two (see `docs/SPEC_GAP_DISCUSS_DECIDE_DESCRIBE_GUESS.md`).

---

## A. Critical problems

**A1. Launching an activity silently replaces a running class.** Severity **Critical**.
- Location: Challenge Library "Launch", Lab Control "new session"; `ACT.launchAct`, `ACT.createSession`, `ACT.plCreate` → `mkSession` (`src-prototype/class-contest.html`).
- Evidence: VERIFIED (probe) `audit/probes/p4-sessions.cjs` S1 and S2. With a learner joined and the session started, launching another activity produced a new code, new session id, 0 learners; the Launch button was not disabled. The old session is never written to Results because results are saved only at `endSession`.
- Current: the old code stops working, joined learners are dropped, scores are lost, no confirmation.
- Expected: if a session is live, Launch is blocked or asks "End the current class first?"; the old session is saved to Results if the teacher ends it.
- Recommendation: guard `launchAct`/`createSession`/`plCreate` on `S.phase` in {lobby, live}; offer End & save, or Cancel.
- Dependencies: Results, Lab Control, Live Arena, relay (old code remains open on the relay until idle).

**A2. A corrupted library is silently replaced by sample data and overwritten.** Severity **Critical**.
- Location: `load()` in the prototype (library load), key `cc2_lib`.
- Evidence: VERIFIED (probe) `p2-lifecycle.cjs` L4. A truncated `cc2_lib` value (as left by an interrupted write) caused the app to reseed 8 sample activities and write them back; the teacher's own activity was gone.
- Expected: keep the unreadable value under a backup key, tell the teacher, offer recovery/import.
- Recommendation: on parse failure, copy the raw string to `cc2_lib_corrupt_<time>`, show a blocking banner, never overwrite until the teacher chooses. Also guard against reseeding when the array is merely empty.
- Dependencies: Challenge Library, Export/Import, Results (same pattern).

**A3. Saving failures are swallowed and the UI reports success.** Severity **Critical**.
- Location: `saveLib()`, `saveRes()` (try/catch with empty handler); `ACT.saveReady/saveDraft`; `endSession`.
- Evidence: VERIFIED (probe) `p2-lifecycle.cjs` L2 and L3. With `localStorage.setItem` throwing a quota error: the editor cleared its "unsaved" state and showed READY while nothing persisted; at end of class the Results entry existed in memory only (`stored=false`) with no warning.
- Expected: a visible error, the activity left marked unsaved, and results offered as a downloadable file.
- Recommendation: make `saveLib/saveRes` return success/failure; surface a persistent error bar; offer "Download results" when saving fails.
- Dependencies: every Save button, Results tab, backup/export.

## B. Functional inconsistencies

**B1. A Ready activity is not re-validated at launch; missing deck gives a false "complete".** Severity **High**.
- Location: `createSession` does not call `actIssues`; deck lookup in the card-deck engine.
- Evidence: VERIFIED (probe) `p2-lifecycle.cjs` L7, `p3-deck.cjs`. After the referenced deck was deleted, the library still showed Ready and launched. Students immediately saw "Activity complete! All turns are finished, 0 turns spoken"; the teacher saw "Finished". No error.
- Expected: launch blocked with "This activity's card deck no longer exists", or deletion of a used deck refused.
- Recommendation: run `actIssues` + a launch-time compatibility check in `createSession`/`plCreate`; block decks that are referenced; show per-activity warnings in the plan list.

**B2. "Show ranking to learners" is bypassed.** Severity **High**.
- Location: `lb` toggle; `compHTML` / `phAC` in the quiz phone view.
- Evidence: VERIFIED (probe) `p1-quiz.cjs` Q2. With `lb=false`, `comp=true`, timed mode, a learner's phone still showed "Top 3" with other learners' names and points, immediately after the first answer.
- Expected: either `lb=false` hides every ranking, or the two settings are merged.
- Recommendation: product decision. See C1.

**B3. Class mode silently forces Timed.** Severity **Medium**.
- Evidence: VERIFIED (probe) Q3. `mkSession` overwrites `set.mode='timed'` for class mode, while the Set-up screen text (`ptsRules`) still describes the stored mode (e.g. "Fastest correct answer earns…").
- Recommendation: hide or disable competition mode when class mode is chosen, and make the rule text read the effective mode.

**B4. Groups of three give two learners the same role.** Severity **High**.
- Location: `makeGroups` (`roles` assigned `j%2?'B':'A'`), `phRP`, info-gap views.
- Evidence: VERIFIED (probe) `p7-trio.cjs`: role-play and info-gap groups of 3 produce roles `ABA`. Two learners hold identical private information/role. `planGroups` also folds a lone leftover into the previous group, so "pair" work with 3 learners becomes a trio (VERIFIED, `p6` E2). Only two roles exist in the editor.
- Expected: product decision (trio rules, a third role, or refuse trios for two-role formats), plus a launch warning.
- Dependencies: grouping options in Task Design; all two-role formats.

**B5. Interview with a card deck still requires a Partner A question.** Severity **Medium**.
- Evidence: VERIFIED (code + probe `_dbg.cjs`): with deck on, `actIssues` still reports a missing Partner A question although the deck replaces the list; the question list stays visible but is unused.
- Recommendation: validate against the active source only; hide or label the unused list.

**B6. Misleading messages.** Severity **Low**.
- Speed mode: a learner who did not answer before someone else won is told "Time's up. No answer was submitted." (VERIFIED p1 Q2b). Find-someone-who with "different person for each mission" shows "Wait for more people to join" when classmates are exhausted (VERIFIED code `phFS`; the Skip button is the only way forward).

**B7. Lab Control capacity shows "n / 12".** Severity **Medium**.
- Location: Control Center learner card (prototype line 2414: `S.max||12`).
- Evidence: VERIFIED (code): `S.max` is never assigned. The real cap is `CC_CONFIG.maxLearners` (default 30, patched in `build/make-index.cjs`), relay cap `MAX_PHONES` is a third number. A teacher sees 12 while the 13th learner can still join.
- Recommendation: one source (`CC_CONFIG.maxLearners`) displayed everywhere.

## C. Competing and duplicated features

| ID | Duplicate | Owners today | Intentional? | Recommended owner |
|---|---|---|---|---|
| C1 | "Show ranking" (`lb`) vs "live competition progress" (`comp`) | Task Design (two toggles) | Overlapping, bypass shown in B2 | One setting, "What learners see about others", with explicit levels (VERIFIED p1) |
| C2 | Two session runners: Live Arena (`createSession`) and Lab Control (`plCreate`) | both write the single global `S` | Partly | Lab Control as the only runner; Arena becomes its single-activity view. Interim: block overlap (A1). VERIFIED S1/S2 |
| C3 | Timer/feedback in both the Set-up "mode card" and the quiz "Competition" card | same state, two editors | Unclear | One place (Task Design) |
| C4 | "Sound": Task Design `set.sound`, Lab Control "Sound", student phone mute | three controls | No | VERIFIED (code): the first two only control beeps on the **teacher's browser** for quiz timer warnings; neither affects phones; phones have their own mute. Rename and scope: "Timer beeps on this computer". Product decision needed |
| C5 | Role-play `timer` (per learner, advisory) vs completion rule "time limit" | both can exist | Unclear | VERIFIED (code): role-play `timer` only displays "time is up"; it does not end anything. Product decision: enforce or relabel as "suggested time" |
| C6 | Board settings in Task Design vs Lab Control board panel | Lab Control edits the session copy (`S.bd`), not the saved activity | Yes (session-scoped) | Keep, but label "this session only" |
| C7 | Old tab names (Control Center, Live session) in prototype/docs vs UI names (Lab Control, Live Arena, Challenge Library) | build patch renames | No | Align docs, tests and code identifiers |

Not removed or merged here; each needs your decision first.

## D. Dead or ineffective configuration

Classification: Working / Partial / UI only / Ignored / Conflicting / Unclear. "Probe" means runtime-verified; "code" means traced in source only.

### Answer & Check (solo)

| Setting | Displayed | Saved → engine → student | Class | Evidence |
|---|---|---|---|---|
| Competition mode (timed, speed, first 3, free) | Task Design | yes | Working (class mode overrides it: B3) | Probe Q1, Q3 |
| Timer seconds | Task Design | yes; not shown in free mode | Working; value reset to 20 when toggling modes (45 → 20) | Probe Q9 |
| Speed bonus | Task Design | needs timer > 0; otherwise 0 silently | Partial | Probe Q4 |
| First-3 reward table | Task Design | used; **negative, NaN, 1e9 accepted** | Working, unvalidated | Probe Q10 |
| Question points | per question | **ignored in first-3 mode, field still editable** | Conflicting | Probe Q1 and UI probe |
| Feedback (teacher/auto) | Task Design | closeQ reveals on auto | Working | Code only |
| Show ranking to learners (`lb`) | Task Design | **bypassed by live competition** | Conflicting | Probe Q2 |
| Live competition progress (`comp`) | Task Design | used | Working (shows names + scores immediately) | Probe Q2 |
| Timer beeps (`sound`) | Task Design | teacher browser only | Partial | Code |
| Randomise questions | Capability | used | Working | Code |
| Randomise options | Capability | per-learner order; teacher preview shows original order | Working | Probe Q8 |
| Reward participation | Capability | awarded even for a wrong answer | Working, needs decision | Probe Q5 |
| Complete by time | Capability | ends the quiz | Working | Probe Q6 |
| Complete by score | Capability | ends on next tick | Working | Probe Q7 |

### Exchange & Interview

| Setting | Class | Evidence |
|---|---|---|
| Question source: list vs deck | Conflicting (B1, B5) | Probes |
| Roles (two only) | Conflicting in groups of 3 | Probe p7 |
| Grouping: pair/group size/count/manual | Partial: leftover folded into last group | Probe E2 |
| Role-play timer | Partial (advisory) | Code |
| Info-gap max tries, fields | Referenced in engine | Code only, **runtime not probed** |
| Questionnaire respondents-per-learner | Referenced | **Not probed**; suspected impossible when fewer classmates than required |
| Find-someone-who: reuse, confirm | Referenced; message misleading (B6) | Code |
| Boards: type, permissions, frequency, merge | Referenced; Lab Control copy is session-only | Code, no-op sweep partly inconclusive (see F6) |

### Match & Build

`time, shuffle, tries, diff, pts, reveal` are all referenced in the engine code (grep of `c.<key>`). **Runtime not probed**; classification "Unclear (not tested)" until a probe is written. Note: the global completion rule `done.time` is not offered for Match & Build, so there is no conflict with its own `time`.

### Discuss & Decide, Describe & Guess

No settings exist. Not audited beyond confirming absence.

### Lab Control (current layout)

All visible buttons were clicked for all 8 sample activities (`p5-controls.cjs`). No page errors except **Share code** (`plCopy`): it calls `navigator.clipboard.writeText` unguarded; on a non-HTTPS origin the API is undefined and in some browsers it rejects. It sets `PLD.copied` but nothing displays it, so the teacher gets no confirmation either way (VERIFIED code + sweep). Several board buttons were reported "no change" because the board state lives outside the fields the sweep observed: **inconclusive, not counted as dead**.

## E. Missing validation and error handling

| ID | Gap | Sev | Evidence |
|---|---|---|---|
| E1 | "Save draft & leave" with an empty title discards the whole activity, no message (`ACT.leaveSave` → `commit` returns early) | High | Probe L1 |
| E2 | No launch-time validation (B1) | High | Probe L7 |
| E3 | Reward/bonus/timer ranges not validated | Low | Probe Q10 |
| E4 | Share code gives no result feedback | Low | Code |
| E5 | Relay: a host message to a disconnected phone still returns 204; the teacher is not told | Medium | Code (`server.js` `send`) |
| E6 | Results saved for an empty class (0 rows) | Low | Probe E5 |
| E7 | Start with 0 learners is correctly blocked | OK | Probe E4 |
| E8 | No warning at launch when learners are fewer than a format needs (pairs with 1 learner show "Waiting for a partner", which is accurate, but the teacher gets no hint) | Medium | Probe E3 |
| E9 | "Ready" activity downgraded to Draft by "Save draft" without telling the teacher | Low | Code `commit` |

## F. Architecture and state management

- **F1. One global session `S`.** Everything (Arena, Lab Control, phones, relay frames) reads and writes the same object, which is why A1 can happen. VERIFIED.
- **F2. Teacher browser is the only authority.** Reload ends the class; scoring is client-side. Already documented in `docs/KNOWN_LIMITATIONS.md`. Not re-tested here.
- **F3. Library and Results are whole-array writes to `localStorage`.** Two tabs overwrite each other (VERIFIED, Probe L6, Medium). No versioning, no migration marker, no merge.
- **F4. Sample seeds re-created on load.** A deleted sample board returns every time (VERIFIED L5, Low); an emptied library is reseeded.
- **F5. Scores in several places.** Engine `S.scores`, reward ledger (`REW`), `PL.pts` (after the end), Results rows, report rows. Before the end they agree (VERIFIED p6 R1: engine, Results row and Progress all 20 after a +5 adjustment). **After the activity ends, a teacher adjustment updates Progress (24) but not the stored Results row (15)** (VERIFIED p6 R2, Medium).
- **F6. Pointer and live updates have no acknowledgement.** Frames are idempotent HTML, which limits harm; a lost frame self-heals on the next render. Supabase transport does not carry the pointer. Not load-tested.
- **F7. Double session shuffle.** `startItem` calls `sessionShuffle()` after `mkSession` already did (VERIFIED code). Harmless for quizzes; for deck-based formats it may instantiate the deck twice. SUSPECTED.
- **F8. Preview vs live:** preview uses the same engine functions (VERIFIED code) but was not compared screen-by-screen. NOT TESTED.
- **F9. Backend.** `server.js` relay: input validation, size limit, rate limit, token-gated host are present (VERIFIED code). Unknown codes create idle channels on phone connect (SUSPECTED memory growth, pruned by timer, not load-tested). `hosted.js` and Supabase adapter: NOT AUDITED in depth; Supabase only verified earlier against a fake client.

## G. UX and information architecture

1. Single owner for ranking visibility (C1) with plain labels.
2. Replace "Sound" with "Timer beeps on this computer" in both places, or move it to teacher settings.
3. Show an "Ready check" list on every library card and in the plan (missing deck, trio roles, no timer for speed bonus) with warnings vs blockers.
4. Show the effective mode on the Set-up screen (class mode, first-3 points).
5. Hide fields that do nothing in the chosen mode (question points in first 3; unused question list when a deck is chosen).
6. Banner for storage problems; "Download backup" always one click away.
7. Terminology: use Lab Control / Live Arena / Challenge Library consistently in code comments, docs and tests.

---

## Repair roadmap (no work started)

**Phase 1: Critical reliability.** A1 block/confirm session overlap; A2 corrupted-library backup; A3 surface storage failures and offer results download; E1 empty-title save; B1/E2 launch-time validation. Order: A3 first (needed to report the others), then A2, A1, E1, B1.

**Phase 2: Configuration integrity.** B2/C1 ranking decision; B3 class-mode mode text; B4 trio rules (product decision first); B5 deck-vs-question validation; Q1 hide points in first-3; Q9 keep timer value; Q10 range validation; B7 capacity number; C4/C5 sound and role-play timer decisions.

**Phase 3: Architecture and state.** Session object guard and single runner (C2/F1); library storage versioning and multi-tab safety (F3); Results adjustment sync (F5); seed handling (F4).

**Phase 4: UX simplification.** Section G items.

**Phase 5: Regression tests.** Convert each probe in `audit/probes` into a test that fails today and passes after its fix; add probes for Match & Build, info gap, questionnaire, boards, and a real-device pass.

## Product decisions needed from you

1. Should a learner ever see other learners' names/scores when "Show ranking" is off?
2. What should a group of three do in role-play and info-gap (third role, shared role, or no trios)?
3. Is the role-play timer advisory or enforced?
4. Should participation points be awarded for a wrong answer?
5. What do "Sound" settings mean: teacher computer only, or the whole class?
6. Specs for Discuss & Decide and Describe & Guess.

## Not tested

Physical devices, real networks, ArvanCloud, real Supabase, hosted mode in depth, Match & Build and board runtime behaviour, questionnaire/info-gap edge cases, preview-vs-live screen comparison, load.


## Added after the audit
- **Dark-on-dark text on the learner "Activity complete" summary card** (labels such as Total score / Correct answers / Your rank are dark grey on near-black) was seen in a screenshot of the simulated phone while verifying Phase 1. Not yet investigated or fixed. Low to Medium (UX/contrast).
