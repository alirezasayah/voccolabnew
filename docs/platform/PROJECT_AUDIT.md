# PROJECT_AUDIT — Class Contest

Audit date: 2026-12-17. Scope: everything supplied in this project (briefs, specs, prototype, mockups) plus the package assembled in this pass.
Status words are literal: **Resolved** = changed and re-tested; **Open** = still true; **Documented** = cannot be fixed without an owner decision or external system.

## 1. File inventory

### Inspected (present)
| Group | Files | Notes |
|---|---|---|
| Master spec | `Class_Contest.md` (962 lines) | Two families only; external meeting only. Superseded in part by D-01 (third family Match & Build). |
| Bolt instructions | `CLASS_CONTEST___BOLT_IMPLEMENTATION_INSTRUCTIONS.md` (344 lines) | Defines Supabase stack, phases, definition of done. Says "exactly two families" (conflicts with D-01). |
| Briefs (12) | UX Correction; Short Answer Validation; Role-play UX Redesign; Teacher-Led Instructions/Modeling/Competition Feedback (+pointer); Collaborative Board; Foundational Upgrades; Expanded Configuration Design Requirements; Match & Build prompt; Match & Build UI/UX design; Whole-Class Interview; Master "# CLASS CONTEST" (595 lines); this audit brief | Copied to `reference/original-briefs/`. |
| Prototype | Original uploaded HTML (103 KB) and the current prototype (v12 + audit fixes) | Both in `reference/prototype/`. |
| Mockups | 9 PNG files | `reference/mockups/`. Listed, not re-analysed pixel-by-pixel in this pass. |
| Prototype tests | r_smoke, r_smoke2, r_t3, r_t4, t3–t23 + fixtures | `reference/prototype/`. |

### Referenced but NOT supplied (cannot be audited)
- "Generalized Activity Configuration Expansion" brief (only its companion "Expanded Configuration Design Requirements" was available).
- Individual per-activity-type manuals, the separate Discuss & Decide and Match & Build manuals, the learner mobile-UX and visual-identity manual files.
- Any earlier Supabase schema/migrations, any existing `package.json`/React project. **No earlier backend existed; the backend in this package is new.**
- The "corrected Class Contest – Activity Configuration Settings and Logic.md" named in the Bolt instructions (the supplied `Class_Contest.md` is treated as that document).

## 2. Issues
| ID | Sev | Finding | Evidence | Status |
|---|---|---|---|---|
| A-01 | High | Prototype has no real auth, DB or realtime; all "server" logic is an in-page simulation with localStorage. | 11 localStorage refs; `S` object in script | Documented. New Supabase backend created and DB-tested locally; frontend not wired/built (A-02). |
| A-02 | High | React/Vite app could not be installed or built in this environment (no network, npm refused). | `npm install` refused | **Open.** Only an offline type-check with stub shims was run. First Bolt task. |
| A-03 | High | Answer keys and role-private data must not reach learners. | Prototype keeps keys client-side | Resolved in new backend: keys in `session_keys`, learners get stripped snapshot (DB tests). Not resolved for prototype (simulation). |
| A-04 | Med | Duplicate `function ansTx` in prototype; the later one silently won. | script scan | **Resolved** (earlier copy removed; regression run). |
| A-05 | Low | Dead helper `findDev`. | no callers | **Resolved** (removed). |
| A-06 | Low | No way to take a library out of the prototype. | — | **Resolved**: "Export library (JSON)" button. |
| A-07 | Med | Prototype IDs use `Math.random`. | grep | Documented; new backend uses `gen_random_uuid()`/server codes. |
| A-08 | Med | Spec conflict: master spec says two families; later owner brief added Match & Build. | docs vs Match & Build brief | Documented as **D-01** in SOURCE_OF_TRUTH; schema allows `match_build`. |
| A-09 | Med | SQL grader lacks format-aware DATE equivalence (8 date-format cases in the differential suite differ). | `tests/differential.ts` | **Open** (KL-05). TS engine and prototype agree on all 158 non-SQL-diff cases. |
| A-10 | Med | Server only launches answer_check/quiz and exchange interview/questionnaire/fsw/board. Info-gap, role-play, match&build, other formats raise `format_not_available_yet`. | `cc_launchable` | **Open** (roadmap Phase 2). Role-private content not yet modelled in DB. |
| A-11 | Med | Board: server stores/moderates items; move/connect/vote and realtime UI not implemented in React app. | code | **Open**. |
| A-12 | Med | Whole-Class mode: server RPCs (spotlight, hands, runtime) exist; React teacher/phone UI for it not built (prototype has it). | code | **Open**. |
| A-13 | Med | Postgres exceptions roll back side effects (rate limit, lazy close). | found by tests | **Resolved**: those paths return `{ok:false}` instead of raising. |
| A-14 | Low | Name column/variable collision in `board_add_item`. | test failure | **Resolved**. |
| A-15 | Med | Anonymous sign-in must be enabled in the Supabase project; otherwise learners cannot join. | design | Documented; external config. |
| A-16 | Low | Prototype test t23 check UI6 expected a report card in preview mode (preview hides it). | t23 | Test expectation bug; recorded in TEST_REPORT. |
| A-17 | Med | Images are stored as data URLs inside content (≤300 KB policy) rather than uploaded to Storage by the UI. Bucket + policies exist, UI upload not built. | code | **Open**. |
| A-18 | High | No Edge Functions, no captcha, no email/SMTP setup, no production rate limiting beyond join RPC counter. | — | Documented external work. |
| A-19 | Med | No multi-device or real-browser test of the React app; no load test. | — | **Open**. |

## 3. Architecture audit (meeting separation)
No code in the package opens microphones, WebRTC, or any media transport. Sessions hold an optional external `meeting_url` string only; joining a session never authenticates into the meeting. (Verified by grep for `getUserMedia|RTCPeerConnection|livekit` — no matches in `src/`/`supabase/`.)

## 4. Control Center audit (Dec 17 brief)
| ID | Sev | Finding | Status |
|---|---|---|---|
| A-20 | High | Prototype sessions are single-activity; no sequence/persistent participants. | **Resolved in prototype** by session wrapper (CONTROL_CENTER.md). |
| A-21 | High | Server model is single-activity per session. | **Open**; needs `session_activities` migration. |
| A-22 | Med | Simulated phones always shown in live view. | **Resolved**: hidden unless developer simulator is toggled. |
| A-23 | Med | Pointer worked only in modeling. | **Resolved in prototype** for instruction slides (coordinates + visible on learner screen); no network sync. |
| A-24 | Med | Brief names Discuss & Decide and Describe & Guess as systems; neither exists; conflicts with D-01/D-02 family structure. | Documented (U-08). |
