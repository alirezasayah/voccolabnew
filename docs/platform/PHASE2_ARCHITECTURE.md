# Phase 2 — Architecture, components, migration plan, Milestone 1 acceptance criteria
Status: PROPOSAL for the owner's review. Nothing in this document is implemented yet unless stated.

## 1. Decisions taken (from the owner, Dec 20)
Five separate top-level systems (Answer & Check, Exchange & Interview, Discuss & Decide, Match & Build, Describe & Guess). Supabase is the production backend and source of truth; no competing database. OpenAI for the planner (key server-side only, swappable provider, rule-based fallback kept). Bolt only for build/deploy if the repo deploys reliably; Claude develops. Session engine is built alongside Answer & Check. Demos at every milestone; prototype stays the behavioural/visual reference; nothing is deleted until its replacement is verified.

## 2. Repository: one source of truth
The GitHub repo `voccolab` (checked today: one commit, contents = `pkg/`; Bolt's changes never reached it, see §4). Target layout (additive; nothing removed):
```
supabase/migrations/        schema, RLS, RPCs (0001-0008 + new)   <- source of truth
supabase/functions/         Edge Functions (planner-ai, later others)  <- secrets live here only
supabase/tests/             SQL tests
src/                        native React app (Vite + TS)
  app/                      router, shell, theme (tokens from prototype: navy/coral/yellow/purple, Poppins/Vazirmatn)
  lib/                      supabase client, typed RPC wrappers, realtime hooks
  shared/                   design-system components, forms, timer, scoreboard
  teacher/                  dashboard, classes, library, session wizard, control room, results, planner
  student/                  join, lobby, play shell, feedback
  systems/
    answer-check/           editor, student view, control panel, rules (first)
    exchange-interview/     (second)   match-build/ (third)
    discuss-decide/ describe-guess/    (placeholders only; blocked by spec gap)
  planner/                  existing rule-based planner + provider interface
  engine/                   existing TS engine (grading shared with SQL where applicable)
reference/prototype/        approved prototype = behavioural/visual oracle (never edited)
dev-tools/live-relay/       current app/ (relay + hosted mode), kept as dev/test tooling only
demo/                       seed + reset scripts and demo guide
tests/                      unit, planner, e2e (Playwright)
```
Rule: UI components never contain business rules. Rules live in SQL/RPC (authoritative) and `systems/<x>/rules.ts` (client-side preview only, never trusted). Each system exposes the same plug-in interface so the shell does not know about formats:
`SystemModule { id, label, formats[], Editor, StudentView, ControlPanel, defaults, validate }`.

## 3. Runtime architecture
- **Auth:** Supabase Auth (email+password for teachers; sign-up policy = U-02 default: open sign-up, email confirmation on). Students: anonymous auth + `join_session` (existing), optional roster match later.
- **Data:** existing tables (profiles, classes, class_members, activities+versions, sessions, participants, groups, submissions, score_events, session_events, board_items, lessons, lesson_runs). Teacher isolation by RLS (existing, tested).
- **Realtime:** Supabase Realtime (Postgres changes on session state + broadcast for presence/heartbeat). Students never read answer keys (existing `cc_strip_keys`, `get_my_state`).
- **Authority:** all state transitions and grading are RPCs; the browser only calls them.
- **Multi-activity session:** new `session_items` table (session_id, position, activity_version_id, system, status, settings snapshot, started_at, ended_at) + `sessions.current_item` pointer; RPCs `add_session_item`, `reorder_session_items`, `start_item`, `pause_item`, `resume_item`, `end_item`. Activities are copied by **version** into a session so editing the library never changes a running/finished session (requirement: reuse without altering the original). Existing single-activity sessions keep working (one implicit item).
- **Rosters:** RPCs over existing `classes`/`class_members` (create/update/import CSV/archive); `participants.roster_member_id` (nullable).
- **Results/history:** `score_events` + a `session_results` view per item and per session; teacher-scoped.
- **AI planner:** Edge Function `planner-ai` holds `OPENAI_API_KEY` as a Supabase secret; the browser calls the function with the teacher's JWT; function validates the teacher, builds the prompt from the capability registry (generated from code), calls the provider through `PlannerProvider` (existing interface; adapters: `OpenAIProvider`, `RuleBasedProvider` fallback), validates the output against the existing schema/audit, returns a plan. No key in any browser code or repo. Limits: per-teacher rate limit and logged usage.
- **Dev/test tooling kept:** live-relay + hosted mode remain for development, demo of the prototype and regression comparison; not part of the product.

## 4. Database migration plan
| # | Migration | Content | Verification |
|---|---|---|---|
| 0001-0007 | existing | unchanged | existing SQL suites (executed: complete) |
| **0008** | `0008_cc_new_code_search_path.sql` (added today) | `cc_new_code()` searches `public, extensions` so pgcrypto works on Supabase | Applied on local plain Postgres after 0001-0007 and **all SQL suites completed again** (executed today). **Not yet applied on a real Supabase project.** |
| 0009 | session items | `session_items`, RLS, RPCs above, back-compat for single-activity sessions | new SQL tests: ordering, isolation, version pinning |
| 0010 | rosters | roster RPCs, `participants.roster_member_id`, CSV-import helper | SQL tests + e2e |
| 0011 | results | views/RPCs for per-item and per-session results, history | SQL tests |
| 0012 | planner usage | `planner_runs` (teacher, provider, tokens, status) for rate limiting/audit | SQL + function test |
| later | per-system tables/RPCs | Exchange & Interview, Match & Build (D&D, D&G after spec) | per system |
**Reconciling Bolt's 0008.** Bolt applied its own migration 0008 in its Bolt Database project but did not commit it; the GitHub repo contains only 0001-0007 and no React changes from Bolt. I reconstructed 0008 from the reported defect. Request to owner: if you want Bolt's exact file compared, paste/export it; otherwise the repo's 0008 is authoritative and must be applied to the Supabase project in order (Bolt's DB already has an equivalent fix, so apply ours with `create or replace`, which is idempotent).
Process: every migration is forward-only, idempotent where possible, applied by CI to a clean DB, then test suites run. Rollback = restore from backup (documented in Phase 7).

## 5. First milestone (M1) — what it contains
Native teacher app + native student app + auth + activity library + **complete Answer & Check** + basic multi-activity sessions + realtime teacher/student + seeded, resettable demo, all from the same code.

### M1 scope detail
Teacher: sign up/in/out/reset; dashboard; classes + students (create, add, import CSV); library (list, filter by system, duplicate, delete, mark ready); Answer & Check editor with every question type and setting in the manuals (multiple choice, true/false, short answer with the validation/feedback rules, order/other types as defined in manual 645d…, speed/first-3/timed/free modes, points, media where specified); session wizard (class → students → add activities → order → settings → start); control room for Answer & Check (start, pause/resume, next, timer, lock, reveal, spotlight, leaderboard, end, save results); results + history.
Student: join with code, name, lobby, waiting for teacher, question screen with timer, submit, feedback/score, leaderboard, reconnect.
Demo: `npm run demo:seed` creates 2 teachers, 2 classes, 12 students, sample quizzes for every question type, a finished session with results, a ready-to-run session; `npm run demo:reset` restores it; a demo guide with the test script "create quiz → session → join from another browser → launch → submit → see monitor update".

### M1 acceptance criteria (a criterion counts only when its automated browser test passes AND I list it as verified)
A1 Teacher signs up, signs in, signs out, wrong password refused; second teacher cannot see the first teacher's anything (UI + direct API attempt).
A2 Teacher creates a class and adds students; CSV import.
A3 Teacher creates a quiz with each supported question type, saves, reopens, edits; edits create a new version; a past session still shows the old version.
A4 Teacher builds a 2-activity session from saved activities and starts it; the library original is unchanged afterwards.
A5 3 students in separate browsers (mobile viewport) join by code; teacher sees them appear live.
A6 Launch quiz: students see the question; submissions appear on the teacher monitor within 2 s; short-answer validation cases from the manual pass.
A7 Grading is server-side: a student calling the API with a forged "correct" flag gets no points; students never receive answer keys before reveal (network inspection test).
A8 Timer: expiry locks submissions; late submit rejected; pause/resume stops/restarts the timer for everyone.
A9 Teacher lock/reveal/next question/next activity work; leaderboard and scores correct against hand-computed expectations.
A10 Student drops network/reloads mid-question and returns as the same participant with valid progress kept.
A11 Teacher reloads the control room mid-session and returns to the same live state (state is in Supabase).
A12 Results page persists after reload, history lists past sessions, isolated per teacher.
A13 Two sessions run concurrently with different teachers without crosstalk.
A14 Demo seed + reset work from a clean database; demo guide steps succeed as written.
A15 Existing suites still pass (engine, planner, SQL, prototype regression, live-relay suites).
Out of M1 (explicit): Exchange & Interview, Match & Build, Discuss & Decide, Describe & Guess, planner UI, OpenAI integration (milestone M5), production deployment verification (M7).

## 6. Later milestones (each ends with a demo you can use)
M2 Exchange & Interview (all formats, board, private-data rules) · M3 Match & Build · M4 reports/history polish, roster refinements · M5 AI Lesson Planner (OpenAI via Edge Function, fallback, launch lessons into sessions) · M6 Discuss & Decide + Describe & Guess **when specs arrive** · M7 deployment, backup/recovery, logging, security review, real-server verification.

## 7. Demonstration environment (how you will use it)
Needs a Supabase project (free tier is enough for demos) and a place to serve the web build. Options: (a) I run everything locally with local Postgres + the same migrations and give you a hosted preview only if a host is available to me — I cannot host publicly from this sandbox; (b) you create a Supabase project, give me the project URL + anon key (never the service_role key in chat or code), and the build is deployed to Bolt/Netlify for you. Until a hosted URL exists, each milestone ships as a ZIP plus a recorded set of screenshots from the real app, and I will say clearly that you could not click it yet. **Open question for you in §8.**

## 8. Questions that remain
1. Demo hosting: will you create the Supabase project (URL + anon key) and let Bolt/Netlify serve the web build? Without that I cannot give you a clickable URL.
2. Teacher sign-up: open or invitation-only? Email confirmation on?
3. Specs for Discuss & Decide / Describe & Guess: see `SPEC_GAP_DISCUSS_DECIDE_DESCRIBE_GUESS.md`.
