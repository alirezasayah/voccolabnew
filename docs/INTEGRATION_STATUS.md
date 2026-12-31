# Integration status (branch `integration/real-app`)

One repository, two applications. Nothing was deployed. Nothing was removed.

## Routes
| Path | Serves | Notes |
|---|---|---|
| `/` and any deep link | **Production app** (`dist/`, React) | If `dist/` is missing the server answers 503 "The application is not built". It never serves the prototype. |
| `/prototype/` | The classroom prototype | Redirect from `/prototype`. Same files as before (`public/`). Phones join with `/prototype/?join`. |
| `/prototype/config.js` | Prototype runtime config | Also served at `/config.js` for compatibility with older links. |
| `/api/health` | JSON health | 200 only when the server **and** PostgreSQL (with the `sessions` table) answer. Otherwise 503 with the reason. |
| `/api/*` (anything else) | 404 `not_implemented` | There is no API yet. There is no login endpoint. |
| `/relay/*`, `/healthz`, `/t/*` | Prototype relay, plain health, hosted teacher view | Unchanged. |

In the browser, the production app first calls `/api/health`. On any failure it shows a connection error with a retry button, the technical reason, and a labelled link to `/prototype/`. It does not load the prototype by itself, shows no cached data, and has no login form.

## What exists
> The lists in this section are from the earliest stage and are out of date. The current state is in the dated updates below, especially (j), the final prototype-versus-real audit.

**Implemented and tested**
- Prototype: all five activity systems as before (Discuss & Decide and Describe & Guess remain placeholders, specs never supplied), unchanged mechanics, 653+ checks on emulated Chromium. See the regression report.
- Routing split and the connection-error state (`tests/e2e-integration.cjs`, real Chromium, real PostgreSQL 16 for the database checks).
- PostgreSQL schema, row-level security, grading and validation functions: 17 tables, 58 functions, 113 SQL checks pass on plain PostgreSQL 16 with the test compatibility stub.
- Engine and planner TypeScript tests (20 + 24).

**Added for the Bolt step (tested only where stated)**
- `supabase/compat/plain_postgres.sql`: plain-PostgreSQL layer (roles, `auth.users` with `password_hash`, `auth.sessions`, `auth.uid()`). The SQL suites pass on PostgreSQL 16 with it (56 + 34 + seed + 23 lessons, plus its own checks). Not tested against Neon, PGlite or ArvanCloud.
- `scripts/migrate.cjs` (`npm run db:migrate`): applied cleanly on a fresh PostgreSQL 16 database and skipped everything on a re-run (psql path; the `pg` path is untested).
- `scripts/dev-all.cjs` (`npm run dev:full`): written, **not run** (Vite is not installed here).

**Partially implemented**
- React app: a quiz-only scaffold (login, quiz editor, live session, join, play) written against the Supabase client library. Type-checked only against stand-in declarations (see report 3). Not run against any backend. Its screens are reachable only after the health check passes AND a Supabase-compatible data layer is configured; otherwise a plain status screen says the data layer is not set up.
- Plain-PostgreSQL path: migrations apply with a **test** compatibility stub; no production layer yet.
- Planner code (`src/planner`): logic and tests only; no UI, no OpenAI wiring.

**Missing (do not treat as working)**
- Teacher authentication, student accounts, guest identities, account recovery
- The Node.js API (`/api/*`) and the replacement for the Supabase client library
- Live sessions on the production app, WebSocket communication
- Multi-device synchronisation and server-side persistence for the production app
- The prototype's other activity types in the production app (only quiz exists there)
- Any deployment, real-device test, backups, HTTPS or ArvanCloud setup

## Source questions still open
- **Old `voccolab` repository:** could not be reached from this environment. Treated as unverified. `pkg/` was recovered from this session's workspace, which equals the package documented there as the repo's contents (one commit) plus later additions. If that repository has newer commits, compare before using either.
- **Migration 0008** is reconstructed (see `supabase/migrations/README.md`). Bolt's own file is not available.
- Bolt's own changes (if any) to the React scaffold were never committed and are not included.

## Layout
`src/`, `index.html`, `vite.config.mts`, `tsconfig.json`: production app. `supabase/`: SQL (name kept; no Supabase Cloud dependency). `tests-ts/`: engine, planner and type-check tests. `scripts/`: registry/seed generators and the old combined test script. `reference/`: original briefs, mockups and the earlier prototype/test copies (reference only). `docs/platform/`: documents recovered with `pkg/` (they predate this integration and still say "Supabase" in places; this file wins where they disagree). Prototype: `src-prototype/`, `public/`, `build/`, `server.js`, `hosted.js`, `tests/`, existing docs.

## Update 2026-12-27 (Supabase route, approved by the owner)
The owner dropped ArvanCloud for now and approved running on Supabase. The production app talks to a Supabase project directly (the Node API in `docs/BACKEND_SPEC.md` is NOT built). Migrations 0001-0005, 0007-0009 are applied to the dev Supabase project; 0006 (demo seed) is not.

| Area | In the production app | Checked how |
|---|---|---|
| Teacher sign-in/up, student join (anonymous) | Yes | Owner saw it in Figma Make; DB paths run on the real project |
| Answer & Check quiz | Yes (earlier scaffold) | SQL suites; not re-run in a browser by me |
| Pair interview | Yes | Real-project rolled-back transaction; 11 logic checks |
| Collaborative board (categorized, list, word cloud; add/edit/delete/lock/approve/move) | Yes | Real-project rolled-back transactions; 6 logic checks |
| Simulation flags (`is_simulation`, `is_simulated`) | Database only; no simulator yet | Real-project test |
| Questionnaire, Find Someone Who, information gap, role-play | No (need new tables/functions) | - |
| Match & Build, Discuss & Decide, Describe & Guess | No | - |
| Live control centre, avatars, levels/badges, sound, lesson planner UI | No | - |

Not verified anywhere: the real Vite production build, browser tests against Supabase, multi-device sync with real phones.

## Update 2026-12-28: classroom simulator (build 2026-12-28-a)

Teacher live screen → "Class rehearsal (virtual students)" (quiz sessions only).
- Flow: create a session → in the lobby press "Make this a rehearsal session" (`set_session_simulation`) → choose students (1–30), class level (Strong 85 / Average 70 / Weak 50 / Struggling 30 / Custom), speed, participation, differences, randomness → "Start virtual students" → they sign in anonymously, join with the class code and are marked as test participants (`mark_simulated`) → press "Start activity" → they answer through `submit_answer` (graded by the database). Pause / Resume / Stop available. A "SIMULATION MODE" banner and a "test" tag on each virtual student are shown.
- Engine: `src/sim/engine.ts` (profiles, decisions), `src/sim/runner.ts` (timing, pause/resume), `src/sim/supabaseTransport.ts` (one real anonymous Supabase user per student).
- Checked: engine unit tests 16/16 (`npm run test:sim`); end-to-end on a real local PostgreSQL 16 with the real migrations, RLS and grading, 20/20 (`npm run test:sim-e2e`); offline typecheck 0 errors.
- NOT checked: the panel in a real browser; against the real Supabase Auth (anonymous sign-in rate limit is per hour per IP); real devices. Not simulated: interview and board activities.
- In teacher-revealed classes the virtual students cannot see their own result (as real learners cannot); read points in the learner table.

## Update 2026-12-28 (b): Questionnaire (build 2026-12-28-b)

Exchange & Interview → Questionnaire is now in the production app. Teacher: "New questionnaire" (questions of type short text / yes-no / one choice / several choices / number, 1–10 classmates per learner). Learner: picks a classmate, records the answers, repeats. Teacher live screen: progress and class summary (counts, averages, sample answers).
- Database: migration 0010 (`survey_rows`, `survey_save_row`, `survey_delete_row`) applied to the Supabase project and checked there. Rows are visible only to the surveyor and the teacher. Answer types and the respondent limit are enforced in the database.
- Checked: SQL suite 15_questionnaire 19/19 (local PostgreSQL 16, other suites unchanged), model tests 12/12 (`npm run test:questionnaire`), offline typecheck 0 errors.
- NOT checked: the screens in a real browser; two real phones. No points are awarded (the prototype's reward settings for questionnaires are not ported). The prototype's "auto-reveal results to learners" option is not ported: results are teacher-only.
- Still missing in Exchange & Interview: Find Someone Who, information gap, role-play.

## Update 2026-12-28 (c): Find Someone Who (build 2026-12-28-c)

Exchange & Interview → Find Someone Who is in the production app: teacher editor (missions, confirmation = classmate confirms / self-reported, reuse = different person / same allowed), learner mission screen with classmate picker, confirmation requests on the classmate's phone, skip, and a teacher progress table.
- Database: migration 0011 (`fsw_records`, `fsw_record`, `fsw_answer`, `fsw_skip`) applied to the Supabase project. SQL suite 16_fsw 20/20 on local PostgreSQL 16 (suites 10–15 unchanged), model tests 11/11 (`npm run test:fsw`), offline typecheck clean.
- NOT checked: the screens in a real browser or on two phones. No points are awarded (completion rewards are not ported).

## Update 2026-12-28 (d): Information gap (build 2026-12-28-d)

Exchange & Interview → Information gap is in the production app: teacher editor (task, role names, fields with owner/alternatives/case, attempts), pairs (pairs only; with an odd class one learner waits, no rule for a third person has been defined), learner private card + shared card with "Check answers", attempts limit with reveal, teacher "Show correct answers" switch and result table.
- Security: migration 0012 moves the correct values out of the session snapshot into `session_keys` (server only). A learner only receives the values of the fields their own role owns. Checked on local PostgreSQL (suite 17_infogap, 20/20: snapshot has no values, partner values never in the card, learners cannot read session_keys) and on the real Supabase project (rolled-back run: snapshot clean, each role sees only its value, both solved).
- Other checks: model tests 7/7, typecheck clean. SQL suites 10–16 unchanged (M26 test now uses role-play as the "not launchable yet" format).
- NOT checked: screens in a real browser or on two phones. Completion rewards are not ported.

## Update 2026-12-28 (e): Role-play (build 2026-12-28-e)

Exchange & Interview → Role-play is in the production app: teacher editor (setting, shared task, timer, optional reflection, two roles with goal / private information / expressions, stages), pairs (pairs only), learner role cards (setting, goal, private information, expressions) → scene with stage stepping and countdown → optional reflection → done, and a teacher status table.
- Security: migration 0013 keeps each role's goal, private information and expressions server-side; a learner only receives their own role's cards. Checked on local PostgreSQL (suite 18_roleplay 17/17) and on the real Supabase project (rolled-back run: snapshot clean, each role sees only its own card).
- Other checks: model tests 10/10, typecheck clean, SQL suites 10–17 unchanged (M26 now uses a Match & Build format as the "not launchable yet" example).
- NOT ported: self / peer / teacher evaluation of role-plays (belongs to the evaluation capability system), completion rewards. NOT checked: screens in a real browser or on two phones.
- Exchange & Interview formats now in the production app: interview, questionnaire, Find Someone Who, information gap, role-play, board. Still missing: board mind map, and the other Exchange formats named in the database (opinion, open discussion, debate, advice, prediction, decision), which belong to the unspecified Discuss & Decide.

## Update 2026-12-29 (f): Match & Build (build 2026-12-28-f)

All five Match & Build formats are in the production app: Match pairs, Dominoes, Sentence builder, Sort it and Memory. Teacher editor (`/teacher/mb/:format/:id`, one editor for all five: content, relationship type for pairs, hints easy/normal/challenging, tries, time limit, points, shuffle, reveal), learner boards on phones, teacher results table, and team play (teams share one board; points go to whoever made the move; the teacher makes teams from the live screen).
- Security: migrations 0014 and 0015. The pairing, tile order, sentences, categories and memory card faces live in `session_keys` / `mb_state.sec`, which no learner or teacher can read. Learners send moves; the database grades them and returns only feedback. Full points first try, half after a mistake; with a time limit, finishing early earns up to 20% extra.
- Checked: local PostgreSQL suite 19_match_build 37/37 (all five formats, secrets not in the snapshot, hints, tries, time limit, team board, other teacher sees nothing); model tests 13/13; typecheck clean; integration e2e unchanged. Applied to Supabase and verified with a rolled-back run on the real database (snapshot has no pairing; learner can open the board; `mb_state.sec` is permission-denied).
- NOT ported: pictures on cards (text only), ranking rules specific to Match & Build, the prototype's separate "team vs team" scoring screen. NOT checked: screens in a real browser or on phones, and the free-pace/time-limit behaviour with real clocks.

## Update 2026-12-29 (g): live control centre, avatars, levels and badges, sounds, ranking privacy (build 2026-12-29-g)

Migrations 0016 and 0017 (applied to Supabase).
- **Teacher "Class control" panel** (live session screen): pause / resume class (phones show a pause screen and hide the activity; moves already in flight are still recorded, the server does not block them), timer ±1 minute on an open quiz question, announce to the class, feedback to the class or to one learner (presets for positive and corrective, plus custom text; select a learner with the new "Message" button), ranking switch for learners, timer beeps on the teacher computer, and class sound limits. Feedback never changes points.
- **Avatars:** learners choose from 24 animals in their player card; the choice is remembered on that device and applied when they join another session. Avatars show in the teacher's learner table and in leaderboard rows.
- **Levels and badges:** computed by the database from recorded points and answers (`my_progression`), not from the phone: lifetime coins drive 10 levels (Rookie to Legend, thresholds as in the prototype), 10 of 11 badges are earnable. Trophy Room in the player card; level-up and new-badge toasts. Progress belongs to one phone and browser (an anonymous account), exactly as the prototype's per-name storage did, but it cannot be edited from the phone.
- **Sounds:** eight categories with per-device on/off and volume, master volume and mute; the teacher can silence categories, silence everything or lower a volume ceiling for the class; teacher computer plays timer warnings (10 s, 5 s, 0 s). Tones are synthesised in the browser.
- **Ranking privacy:** teacher switch (`set_ranking_visible`) hides the leaderboard from learners while the teacher always sees it. Learners do not see "Rank #n" when hidden.
- Checked: SQL suite 20_control_centre 25/25 (avatars, messages private to the addressed learner, other teacher and learners refused, timer clamp, badges from real answers, ranking switch), full SQL suite green, model/sound tests 19/19, typecheck clean, rolled-back run on real Supabase (avatar saved, class and private message delivered, progression returned).
- NOT ported / differences: Team Champion badge (no activity names a winning team, same as the prototype), "Perfect Round" only for Answer & Check quizzes, non-quiz activities give coins and completion only; the prototype's multi-activity Control Center sequence (planned lessons run activity after activity) belongs to the lesson planner and comes with it; the old per-class "Random" and "Pairs" shortcuts are not duplicated (pairs and teams are made in each activity's own panel). Sounds were not listened to on speakers or phones; screens not checked in a real browser or on phones.

## Update 2026-12-29 (h): lesson planner screens and stored lessons (build 2026-12-29-h)

No new migration: lessons and lesson runs use the tables and functions from migration 0007 (already applied).
- **Screens:** `/teacher/lessons` (list: open, duplicate, archive, delete, run), `/teacher/lessons/:id` (paste a lesson plan, build, edit stage titles, minutes and instructions, see the check result, gaps and how each step was handled, save draft, check again, approve) and `/teacher/lessons/:id/run` (start a run, start / done / skip / reset each stage with a countdown, create the activity a stage needs, edit it, launch it to a class, finish or abandon the lesson). Stage progress is saved on the server; the link between a stage and the activity created for it is remembered in this browser only.
- **Production capability list:** the generated registry describes the prototype. `src/planner/productionRegistry.ts` states what the production app can run (all twelve formats: quiz, interview, questionnaire, information gap, role-play, Find Someone Who, board, and the five Match & Build formats) with evidence; Discuss & Decide and Describe & Guess stay "planned". `registry.ts` was split (`registry-core.ts` has no Node imports) so the planner runs in the browser. Lessons store the registry version with a `+production` suffix.
- **Rules kept:** no AI is connected, the planner is the rule-based baseline; it never invents answers or hidden content (missing content opens the activity as a draft); approval is only possible after a check that did not fail, and editing an approved lesson sends it back to draft; only the owner sees and runs their lessons.
- Checked: planner suites 24/24 (unchanged after the split), new lessons test 13/13 (production registry, generation, stage-to-activity conversion, paths), typecheck clean, rolled-back run on real Supabase (save, approval required for a run, stage progress, unknown stage refused, edit returns to draft, duplicate).
- NOT done: a single live session that chains several activities (each stage launches its own session; the server has no multi-activity sessions), a "back to the lesson" link inside the live session screen, AI generation, a lessons view for the learner. Screens not checked in a real browser.

## Update (i): mind map, questionnaire extras, role-play evaluation (build 2026-12-29-i)

Migration `0018` (applied to the dev Supabase project; function privileges checked there: anon cannot execute, signed-in users can).

- **Mind map board.** New board type "Mind map". Ideas branch from the topic or from another idea (`parent_id`). Tap an idea to add a branch to it; radial SVG view, "Copy outline" text export. `board_set_parent` moves an idea with its branch (teacher always; author only if "move" is allowed and the board is not locked; cycles refused). Not built: free dragging of nodes and extra cross-links between ideas (the prototype had both).
- **Questionnaire extras.** Points per classmate interviewed (0 to 20) and a finishing bonus (0 to 50), paid by a database trigger once per classmate (editing a row never pays twice). `survey_results` gives class results with no names: the teacher always, learners only after "Show results to learners" or, with the auto option, when everyone has finished.
- **Role-play evaluation.** Optional self rating, partner rating (up to 5 criteria, optional/required comment) and teacher rating (meets / partly / not yet, finished learners only). Steps run scene, self, partner, reflection. Ratings are teacher-readable only and never change points. The prototype's "anonymous" peer option was dropped on purpose: the teacher sees who rated whom.

Tests: `supabase/tests/21_mindmap_qn_eval.sql` (28 checks), `tests-ts/extras.test.ts` (18). Full local DB suite and typecheck pass. Not verified: real browser or phones, Vite production build.

## Update 2026-12-30 (j): final prototype-versus-real audit (build 2026-12-30-j)

Checked by comparing the prototype source with the production routes, editors and database functions (code reading plus the automated tests; nothing here was run on real phones).

**In production, same mechanics:** Answer & Check (mc, select-all, true/false, short answer, sentence completion); Exchange & Interview (pair interview, questionnaire with points and class results, Find Someone Who, information gap, role-play with timer and optional evaluation, collaborative board with categories, list, word cloud and mind map); Match & Build (word-meaning pairs, dominoes, sentence building, sorting, memory); live control centre; avatars, levels, badges, sounds, ranking privacy; lesson planner with stored lessons and runs; classroom simulator; library import from the prototype.
Added in this audit: Duplicate and Archive on the activity list, and a Results screen (past sessions, final ranking, CSV download).

**Still prototype-only or different (not in production):**
- Discuss & Decide and Describe & Guess: no specification was ever supplied, so nothing was invented.
- Card decks (the prototype's reusable "DECKS" for instruction cards) and "Saved boards" reopened from Results; production keeps the board items in the session and shows the ranking only.
- Mind map: no free dragging of nodes and no cross-links (production uses a branch tree with a move-under picker).
- Match & Build: text only, no pictures.
- Lesson planner: no AI generation, no chained multi-activity sessions, no "back to lesson" link from the live screen.
- Questionnaire: results list text answers without names; the prototype's per-learner breakdown is intentionally not offered to learners.
- Role-play evaluation: the prototype's anonymous peer option is dropped (the teacher sees who rated whom).
- Pause is advisory on the server (moves already in flight are still recorded).

**Open before sharing links with other teachers:** a teacher sign-up guard (open sign-up currently makes every new account a teacher); the five authentication decisions in `docs/USER_AUTHENTICATION_AND_IDENTITY.md`; Supabase anonymous sign-in rate limits.

**Never verified anywhere:** a real Vite production build, any screen in a real browser or on real phones, sounds on speakers, multi-device synchronisation under classroom load. The prototype regression suite was not re-run after the production work (it was last run before it).

## Update 2026-12-30 (k, l): the real app now uses the approved prototype design

Cause of the mismatch: until this point the React screens used a plain generic stylesheet instead of the prototype's. Fix: `src/styles/proto.css` is the prototype's branded stylesheet (taken from `public/index.html` plus `public/brand.css`), `src/styles/phone.css` adapts the 318x650 device frame to a real phone.
- Student: `PhoneShell` (dark phone, logo, title, coin pill, progress bar, big footer button); two-step join (code, name; `?join=CODE` skips step 1); lobby with the room list; quiz question with lettered options, true/false tiles, answer field, feedback card with the correct answer and rank; final screen with score and leaderboard. Free mode now keeps the feedback on screen until Next.
- Teacher: navy top bar with tabs (Challenge Library, Lab Control = lesson planner, Live Arena, Results), family cards and format picker, activity rows with READY/DRAFT badges, live screen header and question box.
- Checked: typecheck, tests, and static renders of the question/feedback and library screens in Chromium against the shared stylesheet. Not checked: the React app itself in a browser (no build tooling here).
- Still to port to the prototype look: format-specific student screens (they inherit white cards on the dark phone but keep their own layout), the live "student phones" strip and teacher control-room layout, picture avatars, and the editors.

### (m) Instruction cards stage (build 2026-12-30-m)
"Before the activity" section in all eight editors; teacher-paced or learner-paced cards; `start_session` opens `runtime.stage='pre'` (migration 0019, applied to the dev Supabase project); teacher Previous/Next/Start activity; student phone follows. Verified: DB suite incl. test 22 (4 checks), TS test pre (6), typecheck. NOT verified: real browser/phones. Not done: card images, modeling examples, partner/group names in cards (generic fallback text).

### (n) Who is it for, class turn-taking, shuffle, participation coins (build 2026-12-30-n)
Quiz editor: Individual / Whole class (+ who answers, points on/off), participation coins, shuffle options per learner. Migration 0020 (applied to dev Supabase): random pick of the answering learner when a question opens. Teacher "Answering now" card, student "It is your turn!" banner and blocked submit for others. Verified: DB test 23 (4 checks) and full suite, TS test classmode (9), typecheck. NOT verified: real browser/phones. Not built: Pairs/Groups for quizzes, question shuffle, confidence rating, "show class responses" toggle.

### (o) Teacher live screen, lobby in prototype layout (build 2026-12-30-o)
Header with family / mode / status and join-code pill; join-code card (Lock joining, meeting button); participants list with avatars, "connected" pills and Remove; Start activity / Cancel session; session bar once live. Checked by a static Chromium render of the same markup with the real stylesheets next to the prototype golden. NOT checked: the React page itself in a browser. Not built: "Student phones" strip, answered-count per question, class response distribution, scores table in the prototype's form.

### (p) Live screen scores, library rows, interview flow (build 2026-12-31-p)
- Teacher live screen: question box shows type, points and "n of m answered"; Scores table (rank, learner, this question, correct, points); class controls moved below; rehearsal panel only shown in the lobby.
- Library rows in the prototype layout (title + family/format, READY/DRAFT pill, Launch, Edit, Duplicate, Archive); Classes card moved below activities; pages use the full width.
- Interview: migration 0021 (`iv_state`, `iv_get`, `iv_act`, applied to the dev Supabase project). Phone flow now matches the prototype (intro, one question at a time, "Answer received", switch roles, private notes, finished). The teacher sees each pair's progress. Progress is self-reported.
- Verification this time included RENDERING THE REAL REACT SCREENS in headless Chromium against mocked data (React 19 + esbuild, supabase stubbed): student quiz question, feedback, instruction card, interview flow, teacher lobby/live, library, quiz editor. This proves the layout and that the components run; it does not prove the real Supabase calls work in a browser.
- Tests: DB test 24 (13 checks), full DB suite, TS tests, typecheck.

### (q) Editors: CEFR level and pair "Who is it for?" (build 2026-12-31-q)
See the update at the end of docs/PARITY_AUDIT.md. Verified by typecheck, TS tests and rendering all eight editors in headless Chromium against mocked data (no runtime errors). Not verified against the real Supabase from a browser.

### (r) Library: "Simulate class" (build 2026-12-31-r)
Quiz rows in the library have Simulate class: creates a session, switches on rehearsal mode and opens the control room (use the Class rehearsal panel there). Rendered in headless Chromium; the real call chain was not run against Supabase from a browser.
