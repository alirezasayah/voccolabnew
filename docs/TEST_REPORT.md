# Test report (executed Dec 20, from a clean copy of this package)

Command: `bash tests/run-all.sh` (Playwright + Chromium; real `server.js` process; one teacher browser context and 2-4 *separate* phone browser contexts per run, phone-sized touch viewports). Result: **ALL SUITES PASSED, 0 failures (see table).**

| Suite | What it proves | Checks |
|---|---|---|
| e2e.cjs directed | join with code, typing a name without lost characters, lobby, teacher-guided instruction, quiz question, wrong answer recorded wrong and round stays open, correct answer graded correct and closes the speed round, no-answer learner has none, each phone gets only its own screens, session end reaches phones | 35 |
| e2e.cjs broadcast | same flow when the relay delivers every message to everyone and payloads are encrypted: phones only see ciphertext for each other | 36 |
| e2e-formats.cjs | all 8 library activities (quiz, info-gap, interview, questionnaire, role-play, find-someone-who, 2 boards) start on 4 phones; info-gap: each phone shows only its own private values, never the partner's; role-play: each phone sees exactly one of the two private cards | 30 |
| e2e-board.cjs | typing + Send button, typing + Enter, items reach the teacher board and other phones, input clears, fast typing not truncated | 6 |
| e2e-resilience.cjs | class-size cap, phone reload returns as the same participant, wrong code message, a stranger cannot register as host (409) or send as host (403) | 9 |
| e2e-control-center.cjs | 2-activity sequence: phones stay connected and switch to activity 2, no duplicate participants | 6 |
| e2e-matchbuild.cjs | all 5 Match & Build formats show content on phones and accept taps (smoke test, not full gameplay) | 11 |
| e2e-teacher-key.cjs | optional teacher key accepted/refused; phones need none | 4 |
| e2e-hosted.cjs | HOSTED MODE: wrong key refused; host connection from outside refused; teacher signs in and gets the streamed screen; real clicks on the remote screen launch a quiz; public join address shown; 2 phones join; teacher closes the tab, phones stay in the class; teacher signs in from a NEW browser and finds the same session/code/learners; quiz starts, answer graded on the server; forged host message refused; second teacher isolated; private profile folders | 20 |
| e2e-student-cursor.cjs | Image assets exist; sample activity pictures render with aspect ratio kept and fallback; join screen, invitation link, name step, duplicate-name refusal, live screens, readable options, touch targets; teacher pointer on 4 phone sizes incl. landscape (position, follow, hide, forged student/host messages rejected, other class isolated, hidden on private screens, stale clearing). 44 checks, emulated phones only. |
| e2e-live-classroom.cjs | Sequential onboarding (code → name → avatar/skip → classroom; code kept, invalid/ended/empty-name errors, refresh survival), shared-canvas teacher cursor (centre, 4 corners, edges on 4 phone sizes vs a 1600×900 teacher, content-match, resize/rotate, scroll compensation, hide outside, forged messages ignored, 4 s expiry), Lab Control redesign (stacked preview + live stats, sidebar reveal/next/sound/feedback/end-session with confirm, Progress scores table, no duplicates in Activity tools, all 8 sample activities). Emulated viewports only. | 125 |
| e2e-reliability.cjs | Phase 1 reliability: storage-failure bar and downloads, unreadable-data backup, running-class confirmation, empty-title save, launch-time validation (deck deleted, draft, plan). Emulated browser only. | 38 |
| e2e-state.cjs | Phase 3: two-tab library/deck/result merge, conflict copies, edit-vs-delete, no resurrection, unsaved-editor protection, ledger split, post-end adjustments in Results/report/CSV/reload, preview/simulation guards, host lease, stale-learner answer. Two tabs of emulated Chromium. |
| e2e-config-integrity.cjs | Phase 2: first-3 points display, timer kept across modes, reward/bonus/timer ranges, capacity label, class-mode rule text, deck vs typed questions, wording fixes. Emulated browser only. | 25 |
| e2e-gamify.cjs | Levels (all 10 thresholds), persistence after reload, removals never lower level, duplicate/replayed events, every badge, streak reset, Perfect Round / Team Champion guards, Trophy Room earned vs locked, victory vs completion strip, real engine with 2 phones (coins match ledger, reload does not double count, ranking-based Victory). 62 checks, emulated phones only. |
| e2e-avatar.cjs | VOCCO Lab branding (title, header, logo), avatar picker after the name step on 3 phone sizes (360/390 px), 18 presets, arrows + real touch swipe, no age/gender labels, Continue, skip never blocks entry, own-photo upload (and refusal of a non-image), stored photo < 40 KB, avatar shown on the teacher side, reload reuses the saved avatar, change later from the phone button, quiz still starts after the avatar step | 31 |
| e2e-supabase-adapter.cjs | our Supabase adapter + encryption against a FAKE client | 7 |

Defects found by these tests during development and fixed: directed `to` field missing in broadcast mode (all phones tried every handshake), Control Center sequence closed phones between activities, test mistakes about speed-mode scoring.
**Not tested:** a real Supabase project; physical phones / iOS Safari / bad networks; more than 4 phones at once; classes of 30; board pointer dragging from phones; Match & Build full gameplay to completion; any load or long-running soak; the prototype's own regression suites against the patched build (only one line changed: the learner cap).

Latest full run (tests/run-all.sh): 263 PASS lines, 0 FAIL lines, ALL SUITES PASSED.

Latest full run after the student-screens/pointer pass: 307 PASS lines, 0 FAIL lines, ALL SUITES PASSED.


## Latest full run (live classroom reorganisation)
`bash tests/run-all.sh`: 432 PASS lines, 0 FAIL, ALL SUITES PASSED. Emulated Chromium viewports against a localhost server only. No physical devices, no ArvanCloud, no real networks.

**After Phase 1 reliability repairs:** `bash tests/run-all.sh`: 471 PASS lines, 0 FAIL, ALL SUITES PASSED (includes `e2e-reliability.cjs`, 38 checks). Same emulated-browser limits as above.

**After Phase 2 (decision-free part):** `bash tests/run-all.sh`: 496 PASS lines, 0 FAIL, ALL SUITES PASSED (includes `e2e-config-integrity.cjs`, 25 checks). Emulated browser only.

**After Phase 3 (state ownership, multi-tab merge, results consistency):** `bash tests/run-all.sh`: 536 PASS lines, 0 FAIL, ALL SUITES PASSED (adds `e2e-state.cjs`, 40 checks; `e2e-reliability` A3.7 expectation updated for the new CSV columns). Emulated Chromium, two tabs of one profile; not real devices, not a hosted server, not a database. One bug found by the existing suite during this work (false conflicts from lazily filled defaults) and fixed; see `docs/STATE_ARCHITECTURE.md`.

**After F1 ranking privacy:** `bash tests/run-all.sh`: 557 PASS lines, 0 FAIL, ALL SUITES PASSED (adds `e2e-ranking.cjs`, 21 checks). Emulated Chromium only.

> **Known concurrency risk, and what these tests do not prove.** The merge-by-id saves in this document are read, merge, write on browser storage and are **not atomic**; two tabs can still interleave inside that window. Before several teachers work at once this must become server-side versioned rows or transactions. Also, everything here is *local browser persistence*. Passing the browser tests (including the storage-event sync tests) shows tabs of one browser agree with each other. It does **not** show multi-device synchronisation or genuine server-side persistence, neither of which exists yet.

## Product decisions F2 to F5 (emulated Chromium, localhost only)
- F2 participation: e2e-participation 23 checks. F3 groups of three: e2e-trios 22. F4 role-play timer: e2e-rptimer 23. F5 sound controls: e2e-sound.
- Full regression on a clean copy of the tree with all five features: **653 PASS, 0 FAIL, ALL SUITES PASSED**.
- Not covered: real phones, a hosted server, a database, multi-device synchronisation, real audio output.
