# TESTING & ACCEPTANCE
## Automated (run locally; see TEST_REPORT.md for what was actually run)
- `bash supabase/run_db_tests.sh` — needs PostgreSQL 16 (throw-away DB, stub auth).
- `npm run test:engine` — 20 unit tests.
- `npm run test:differential` — prototype vs TS vs SQL grading (needs DB `cc_diff` + Playwright).
- Prototype regression: `cd reference/prototype && for t in r_smoke ... ; do node $t.js; done`.
## Manual acceptance (must pass on real Supabase before any pilot)
1. Teacher signs in; learner (no account) cannot reach any teacher screen or table (try via the browser console with the anon key).
2. Learner joins with code on a phone; duplicate name is rejected/deduped; locked session refuses new joins.
3. Teacher creates a quiz, launches, runs every question: learners never see correctness before reveal (except Free mode); network tab shows no answer key in snapshot.
4. Speed, first-3 and timed scoring produce expected points; late submission after deadline is rejected.
5. Reconnect a phone mid-question: state restored from `get_my_state`.
6. Teacher closes/reveals/ends; leaderboard counts only revealed questions; points are not double-awarded on resubmission.
7. Board: learner posts item, moderation per setting, learner cannot edit others' items.
8. No microphone prompt appears anywhere; meeting link is optional text only.
9. 30 simultaneous learners on real phones (not yet done by anyone).
