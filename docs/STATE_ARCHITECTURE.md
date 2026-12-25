# State ownership, multi-tab safety and results consistency (Phase 3)

Status: implemented and tested in **emulated Chromium on localhost** (`tests/e2e-state.cjs`, 40 checks). Not verified on real devices, a hosted server or a database. Browser `localStorage` is still the only persistence in the tested path.

Source: `docs/PRODUCT_AUDIT.md` findings L5, L6, R2 and the "global session object" item, plus the five product decisions that specify the points model.

No replacement architecture was introduced. The prototype keeps its single global session `S` and its plan `PL`; `public/state.js` adds ownership rules, merging and a ledger on top, and two small display patches in `build/make-index.cjs` (patch 11).

---

## 1. Dependency audit: who owns what

| State | Lives in | Written by | Persisted as | Owner |
|---|---|---|---|---|
| `LIB` activities | tab memory | editor `commit`, `dupAct`, `delAct`, import, `load()` seeds | `cc2_lib` (whole array) | the library; **shared by every tab** |
| `DECKS` | tab memory | deck editor | `cc2_decks` | shared by every tab |
| `BOARDS` | tab memory | `bdSave` | `cc2_boards` | shared by every tab |
| `RES` results | tab memory | `endSession` | `cc2_res` (newest 30) | shared by every tab |
| `S` the running session | tab memory only | `mkSession` replaces it | not persisted (`cc2_sessions` keeps a summary) | **the one tab that created it** |
| `PL` / `PLD` plan and UI | tab memory | Control Center | summary in `cc2_sessions` | the tab that created it |
| `DEV` simulated phones | tab memory | `addDev` | no | the tab that created it |
| `REW` ledger (`S.led`, `S.scores`) | inside `S` | `REW.award` | inside the Results row at the end | the session |

Components that read `S` directly: the phone renderer, `serverTick`, the teacher stage, `live.js` (relay), `labcontrol.js`, `stage.js`, the report. They all assume exactly one `S`. That assumption is kept; what changed is who may replace `S`.

Timers: only two `setInterval`s exist (`serverTick`, the simulation auto-runner) and both read the current `S` on every tick. The one `setTimeout` that outlives a session (memory-card flip-back) only edits its own group state (`memTick(st)`), so it cannot score into a later session. Checked by reading the code; not provoked by a test.

---

## 2. Issue 3.1: two tabs silently overwrote each other

**Root cause.** Every save wrote the tab's whole in-memory array over the stored one (`localStorage.setItem('cc2_lib', JSON.stringify(LIB))`). A tab that had loaded the library an hour earlier therefore erased everything another tab saved since, and brought back anything the other tab deleted (audit L5, L6).

**Fix (`public/state.js`).** `saveLib`, `saveDecks`, `saveBoards`, `saveRes` now do a **three-way merge by id** just before writing:

- *base* = what this tab last synced (a canonical hash per id),
- *mine* = this tab's memory,
- *theirs* = what is stored now.

| Situation | Result |
|---|---|
| changed only here, or only there | the changed one wins |
| created in either tab | kept |
| deleted in one tab, untouched in the other | stays deleted (no resurrection) |
| **changed in both** | the other tab's version stays; this tab's version is saved as `Title (my changes)`; a dialog explains it and offers **Keep both** or **Use my version instead** (swaps them; the other becomes `Title (other tab)`) |
| edited here, deleted there (or the reverse) | the edited version is kept and the teacher is told |
| results | union by id, newest first, capped at 30; this tab's copy wins for the same id (adjustments) |

Idle tabs follow the other tab through the `storage` event. A tab with unsaved editor changes is **never overwritten**; it shows a banner and merges when saved.

**A false-conflict bug found while testing, and its fix.** The prototype fills in defaults for an activity lazily (`pmOf`, `capOf`, `preOf`), so the stored copy and the in-memory copy of an activity can differ although nobody edited it. The first merge version treated that as "changed in both tabs" and produced a storm of `(my changes)` copies (caught because the existing Phase 1 suite, `e2e-reliability` A3.6, was blocked by the resulting dialog). Comparing after normalising was tried and rejected (the defaults are not the same function in every layer). Fix: at start-up the normalised library is written back once, so every tab compares like with like; regression check S4.3.

**Remaining limitations.**
- Read-merge-write is not atomic across tabs. The window is a few milliseconds inside one synchronous task, so a collision needs two saves in the same instant. A server database with versioned rows removes it.
- The merge works per activity. Two edits to different parts of the *same* activity are a conflict, not an automatic merge.
- Results beyond the newest 30 are dropped by the existing cap (unchanged).
- Class state (`S`) is not merged; see 3.3.

---

## 3. Issue 3.2: teacher adjustments did not reach the results

**Root cause.** A teacher adjustment during a class went through `REW.award` into `S.scores` (correct). After the activity ended, it only changed `PL.pts` (the Control Center total). The stored Results row, the report and any export had been written at the moment the activity ended and were never updated (audit R2). The row also stored one number, so earned points and adjustments could not be told apart.

**Fix.**
- One ledger. Each entry in `S.led` has a `type` (`answer`, `participation`, `completion`, `match`, `bonus`…, or `teacher`). `CCState.breakdown(pid)` returns `{auto, adj, total, by:{type: sum}}`.
- When an activity ends, every Results row gets `pid` and `pts = {auto, adj, total, by}`, and each report learner gets `auto`/`adj`.
- `CCState.adjust(pid, amount, note)` is the single way a teacher changes points, **live or after the end**. After the end it updates, in one step: `S.scores`, the ledger entry (`type:'teacher'`, who, when, amount, note, `late:true`), the Control Center total, the plan item, the report, the Results row (memory and storage) and an `adjustments` log on the row.
- Removing more than a learner has stops at zero and writes nothing.
- The Results screen shows `24 (17 earned +7 teacher)`; the report table does the same; the CSV has `Earned points`, `Teacher adjustment`, `Total points` columns and one `adjustment` row per change (with time and note).
- Rankings read the same totals, so live ranking, final ranking and the stored row agree (tested).

Scoring rules and activity configuration are unchanged.

**Design note for the participation decision.** Because `by` keeps `answer`, `participation`, `bonus`… apart, correctness, participation and bonus rewards are already separately identifiable in every Results row. See `docs/PRODUCT_DECISIONS.md` for how the participation rule itself is specified.

**Remaining limitations.**
- The adjustment screen has no note field yet; the API accepts one.
- Adjustments are only possible for the session currently held in `S` (the last one). An older Results row cannot be adjusted from the UI.
- Results exported earlier are not retroactively changed (obviously).
- Arena (non-Control-Center) sessions have no adjustment control, so nothing to reconcile there.

---

## 4. Issue 3.3: one global session, no explicit owner

**Root cause.** `S` is one global object that `mkSession` replaces. Three routes replaced it without asking: **Preview**, **Simulate** and **re-opening a saved board**. Starting any of them during a real class destroyed that class (the phones lost their session). A second browser tab could start another class with no hint that one was already running. `acSubmit` accepted a learner id that does not belong to the current session and created a ghost score for it.

**Fix.**
- Explicit owner: `CCState.owner()` returns `{kind: class|preview|simulation|none, id, code, planId, phase, tab}`.
- Every ACT method that starts a preview, simulation or board re-open goes through the Phase 1 guard: if a real class is running the teacher must choose **Keep the current class** or **End it, save results and continue**.
- Host lease: a tab running a class writes `cc_lease` every 2.5 s (`tab`, title, code, time); it is removed on end and on `pagehide`; it is considered stale after 9 s (crashed tab). Creating a class in a second tab shows "Another tab is running a class" with **Cancel** / **Start here anyway**. It is a warning, not a lock: the teacher may still choose to start.
- `acSubmit` refuses a learner id that is not in `S.parts`.

**Remaining limitations.**
- There is still one `S` per tab. A single tab cannot run two classes, by design.
- The lease is advisory and time based; a frozen (not crashed) tab can look stale after 9 s.
- Only `acSubmit` got the membership check. Other activity entry points reach `S` through the phone frame, which already rejects events from an older screen version (`fv`); that path is existing behaviour and was not changed.
- Phones are not in this layer. A real second device and a real relay were not part of this test.

---

## 5. Test evidence

`tests/e2e-state.cjs`: 40 checks, emulated Chromium, two tabs in one browser profile, localhost relay. See `docs/TEST_REPORT.md` for the full-suite result.

> **Known concurrency risk, and what these tests do not prove.** The merge-by-id saves in this document are read, merge, write on browser storage and are **not atomic**; two tabs can still interleave inside that window. Before several teachers work at once this must become server-side versioned rows or transactions. Also, everything here is *local browser persistence*. Passing the browser tests (including the storage-event sync tests) shows tabs of one browser agree with each other. It does **not** show multi-device synchronisation or genuine server-side persistence, neither of which exists yet.
