# TEST_REPORT
Only tests that were actually executed are listed. Raw logs: `test-logs/`. Environment: sandbox, no network; local PostgreSQL 16 with a stub of Supabase auth; Chromium via Playwright. **No test touched a real Supabase project or a real device.**

| # | Suite | Result |
|---|---|---|
| 1 | `supabase/tests/10_rls_and_rpc.sql` | 56/56 checks pass |
| 2 | `supabase/tests/11_modes_groups_board_storage.sql` | 34/34 pass |
| 3 | `supabase/tests/12_seed.sql` | pass: 8 demo activities created, idempotent, validated, seed function not callable by clients |
| 4 | `tests/engine.test.ts` (tsx) | 20/20 pass |
| 5 | `tests/differential.ts` | TS engine vs prototype: 0 mismatches over 158 cases. SQL vs prototype: 0 mismatches except the 8 date-format cases (KL-05, known gap) |
| 6 | Offline TypeScript check with stub React/Supabase typings | clean. **Not a build.** |
| 7 | Prototype regression (22 scripts, run after the audit fixes; `test-logs/prototype_regression.log`) | r_smoke, r_smoke2, r_t3, r_t4, t5–t10, t13–t22, t8: pass; t12: 242 checks pass; t22: 61 checks 0 fails; t21 pass. **t23: 1 failure (UI6)** — the test expects a report card in preview mode, but preview deliberately says "nothing was saved"; the app behaviour is intended, the expectation is wrong (A-16). Other t23 checks pass. |

Note on the log: the "hardfail_lines" counter in the log is a crude grep that also matches the text `FAILS 0`; read the tail lines, which show `FAILS 0`.
The first regression attempt failed immediately because `"type":"module"` in the root package.json broke the CommonJS tests; fixed with a local package.json (REPAIR_LOG #12) and re-run.

## Not run
`npm install`, `vite build`, React app in a browser, real Supabase Auth/anonymous sign-in/Realtime/Storage, Edge Functions, multi-device or load tests, dedicated click-test of the new "Export library (JSON)" button.

## Addendum: Control Center (Dec 17)
- New `reference/prototype/t24.js`: 49 checks of the Control Center in the in-page simulation (plan, drag reorder, create, lobby, start, instruction pointer, feedback/points, event feed, add/remove/skip/jump during class, summary): **49/49 pass, 0 page errors**.
- Full prototype regression re-run with the Control Center code (log: `test-logs/prototype_regression.log`): all suites pass as before (t12 242 checks, t22 61 checks, t21, t8); t23 UI6 is still the known wrong expectation.
- Not tested: any real multi-device use, backend, realtime, mobile/small-screen drawer layout. One screenshot at 1500 px was inspected; layout was corrected once (stage reserved a 690 px column for hidden phones).

## Addendum: Control Center redesign (Dec 18)
- `t24.js` updated for the new layout and extended: **51/51 pass, 0 page errors** (includes: large non-phone presentation canvas with pointer coordinates reaching the learner screen, real quiz submissions feeding the answer distribution, feedback/points independence, add/remove/skip/jump during class, summary).
- Full prototype regression re-run after the redesign: all suites pass except the known wrong expectation in t23 (UI6). Final re-run of t24, t22 (61 checks), t12 (242 checks), t21, t13 on the final file: clean.
- Visual check: screenshots at 1600x950 of instruction mode and active quiz mode inspected; contrast and page-edge issues found and fixed. Not tested: other resolutions, touch, real learners.

## Addendum: Control Center fixes (Dec 18, board / learner actions / preview)
- `t24.js` (now covers avatar icons, sidebar learner panel, no popup, inline +/− control, message panel, read-only preview, no duplicate quick-feedback): all checks pass, 0 page errors.
- New `t25.js` (teacher live board, 17 checks incl. teacher↔learner visibility on the shared board data, edit/remove, tab switch, preview shows board): all pass.
- Full prototype regression re-run on the final file: all suites pass except the known wrong expectation t23/UI6; the only console error is the blocked Google Fonts request.
- Screenshots at 1600x950 of the preview, inline points control, feedback panel and board tab were inspected.
- Not tested: real devices, network synchronisation, private-role (info gap/role-play) previews specifically, other resolutions.

## Addendum: AI Lesson Planner (Dec 18)
See docs/ai-lesson-planner/13-test-results.md: planner tests 24/24, engine 20/20, lessons SQL 23/23, earlier DB suites complete, typecheck clean, prototype regression unchanged (known t23 UI6). Planner is an offline rule-based baseline; no UI; nothing tested with a real LLM.
