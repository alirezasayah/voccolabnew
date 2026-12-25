# Bolt.new prompt for the EXISTING Bolt project (copy everything between the lines)

----------------------------------------------------------------------

You are working inside the EXISTING Bolt project for VOCCO Lab (formerly "Class Contest"), a live English-classroom platform. A teacher runs activities on a computer; students join on their phones with a 6-digit code. This project is already connected to my GitHub repository `alirezasayah/voccolabnew`. Do NOT create a new project, a new app or a new repository, and do not redesign anything. The project currently shows the approved PROTOTYPE. Your job is to switch it to running the PRODUCTION React application in full-stack mode (Vite frontend + Node.js backend together + PostgreSQL), then implement the missing backend described below.

## Step 0. Inspect and synchronise (do this before anything else, and report it)
1. List the project files and the current `package.json` scripts. Tell me which branch the project is connected to and what the preview currently runs.
2. The correct content is branch `integration/real-app`. You are on it only if ALL of these exist: `src/app/ConnectionGate.tsx`, `supabase/compat/plain_postgres.sql`, `scripts/dev-all.cjs`, `docs/BOLT_PROMPT.md`, and `package.json` has the scripts `dev:full` and `db:migrate`.
3. If any is missing, STOP. Do not recreate files by hand, do not copy code from memory, do not start a new app. Tell me exactly what is missing and ask me to sync the branch (I will pull `integration/real-app` through Bolt's GitHub controls, or change the repository's default branch to it). Continue only after the files exist.
4. If the content is correct, change nothing yet: do not delete or overwrite any existing file. In particular keep `src-prototype/`, `public/`, `build/`, `tests/`, the `server.js` relay and `hosted.js`.
5. Switch what runs: stop any running dev server that serves the prototype (for example `node server.js` on its own or a static server of `public/`). The project must now run with `npm run dev:full` (Node server on :3000, Vite on :5173). The preview must open the Vite page at `/` (the production app). `/prototype/` must still open the prototype, served by the Node server. If the preview only exposes one port, expose the Vite port. If Bolt keeps launching its own start command, change Bolt's start/dev command to `npm run dev:full`; do not edit the repo scripts to point back at the prototype.

## 0. Ground rules (read first)
- Work on branch `integration/real-app`. Do NOT commit to `main`.
- The repo holds TWO apps. Do not merge them, replace one with the other, or delete either:
  1. PRODUCTION APP (React + Vite): `index.html`, `src/`, served at `/`. This is what you develop.
  2. PROTOTYPE (approved, working classroom demo, no accounts): `src-prototype/`, `public/`, `build/`, `server.js` relay, `tests/`. Served at `/prototype/`. Do not edit, restyle or "fix" it. `/` must never show it.
- Target architecture, do not change it: React frontend, Node.js backend, PostgreSQL 16, WebSockets, hosted later on ArvanCloud. Do NOT use Bolt Database, Supabase Cloud/Auth/Realtime/Storage, Firebase or any other backend. Remove the `@supabase/supabase-js` dependency once the replacement works.
- Grading, validation, scoring and permissions already live in PostgreSQL functions (`supabase/migrations`). Do NOT reimplement them in JavaScript.
- Do not invent activity mechanics. The production app currently has ONE activity system: Answer & Check (quiz). The other systems exist only in the prototype. Discuss & Decide and Describe & Guess have no specification; do not create them.
- Secrets (database URL, signup code) exist only as server environment variables, never in `src/`, never in `VITE_*` variables, never committed. `.env` and `.env.local` are gitignored; keep them that way.
- Never claim something works unless you ran it. At the end, report what you ran and what you saw. If you could not test something (for example a second device), say so.
- If the browser shows "Cannot reach the server" at `/`, that is the intended error state (`src/app/ConnectionGate.tsx`). Do not remove it or fall back to the prototype; fix the backend instead.

## 0b. My additional specification
(The owner may paste an additional technical specification here before sending this prompt. Where it adds detail to sections 4 to 6, follow it. Where it conflicts with sections 4 to 6, stop and ask me which wins. It can never override the ground rules in section 0 or the secret-handling rules in section 2.)

## 1. What is in the repository
| Path | What it is |
|---|---|
| `index.html`, `src/main.tsx`, `src/app/` | Production React app. `ConnectionGate` calls `GET /api/health` first. |
| `src/features/teacher/` | LoginPage, TeacherHome, QuizEditor, LiveSession |
| `src/features/learner/` | JoinPage, PlayPage |
| `src/lib/api.ts`, `src/lib/auth.tsx`, `src/lib/supabase.ts` | The data layer. TODAY it talks to Supabase. You replace `supabase.ts` (and the calls in `api.ts`/`auth.tsx`) with a small HTTP client for our Node API (section 4). Keep every function name and return shape in `api.ts` so the screens do not change. |
| `src/engine/`, `src/planner/` | Pure TypeScript logic with tests (`npm run test:engine`, `npm run test:planner`). Leave alone. |
| `server.js` | Node HTTP server: serves `dist/` at `/`, the prototype at `/prototype/`, the prototype relay (`/relay/*`), `GET /api/health`, and currently answers every other `/api/*` with 404 `not_implemented`. You extend it (section 4). Keep it CommonJS. |
| `supabase/compat/plain_postgres.sql` | Our own compatibility layer for PLAIN PostgreSQL: roles `anon`/`authenticated`, `auth.users` (with `password_hash`), `auth.sessions`, `auth.uid()` read from the per-request setting `request.jwt.claims`. |
| `supabase/migrations/0001..0008` | Schema (17 tables), row-level security, 58 functions. `0008` was reconstructed by the owner, not by Bolt; do not rewrite it. `0006_demo_seed.sql` is optional demo content. |
| `scripts/migrate.cjs` | `npm run db:migrate`: applies compat + migrations once each. |
| `scripts/dev-all.cjs` | `npm run dev:full`: starts `server.js` on :3000 and Vite on :5173 (Vite proxies `/api` and `/ws` to :3000). |
| `docs/INTEGRATION_STATUS.md`, `docs/platform/` | Status and the original design documents. They still mention Supabase in places; this prompt wins. |

## 2. Setup (do these in order, and report each result)
1. `npm install`
2. `npm run typecheck` (real `tsc --noEmit`) and `npm run build` (Vite). Fix only genuine errors, minimally, without changing behaviour. Report the output. These have never been run with the real packages before, so errors are possible.
3. Database. Temporary development infrastructure (clearly NOT production):
   - Recommended: a free Neon project (plain PostgreSQL 16). THE CONNECTION STRING IS A SECRET. Do not ask me to type or paste it into this chat, never print it, never echo it in logs or terminal output, never write it into any file except the gitignored `.env`, never commit it, never put it in a `VITE_` variable. Procedure: (a) create `.env` in the project root containing exactly the lines `DATABASE_URL=` and `TEACHER_SIGNUP_CODE=` with empty values, and confirm `.env` is listed in `.gitignore`; (b) STOP and tell me: "Open `.env` in the editor, paste your connection string after `DATABASE_URL=`, choose a signup code after `TEACHER_SIGNUP_CODE=`, save, then reply `done`"; (c) after I reply, only check that the variable is non-empty (print its length or the host name only, never the password) and continue. The connecting role must be able to `SET ROLE authenticated` (the compat file grants what is needed; the role that creates the schema is fine).
   - Alternative only if I say I cannot create one: `@electric-sql/pglite` with `@electric-sql/pglite-socket` as an in-process PostgreSQL. Before relying on it, check that `scripts/migrate.cjs` applies cleanly (roles, RLS, pgcrypto). If it does not, stop and tell me; do not hack the SQL.
   - Production later: PostgreSQL 16 on an ArvanCloud Ubuntu server, same migrations, same `DATABASE_URL` variable. Nothing in your code may depend on Neon or PGlite.
4. `npm run db:migrate` (add `-- --seed` only if I ask for demo content). Expect "applied ..." for compat and 0001-0005, 0007, 0008. Report the output.
5. Run `npm run dev:full` and open the preview at `/` (Vite port). Before you implement the API, `/` is expected to show the connection error ("The server is not ready"), because `/api/health` reports the database is up only once `DATABASE_URL` is set; after step 4 it must return `{"status":"ok","database":"up"}` and the page changes. Then continue with section 4.

Environment variables
| Variable | Where | Meaning |
|---|---|---|
| `DATABASE_URL` | server only | PostgreSQL connection string |
| `TEACHER_SIGNUP_CODE` | server only | optional; if set, teacher registration requires it (stops strangers becoming teachers). Ask me for a value. |
| `PORT` | server | default 8080 (dev runner uses 3000) |
| `VITE_API_URL` | browser, optional | only if the API is on another origin; default same origin |
Never put the database URL in any `VITE_` variable.

## 3. Goal: this flow must work, in the production app, on real PostgreSQL
1. Teacher opens `/`, registers an account, signs in.
2. Teacher creates a quiz activity in the editor, saves it as ready.
3. Teacher creates a class session; a 6-digit join code appears.
4. A student on ANOTHER device (phone browser) opens `/join`, enters the code and a name, and joins. The teacher sees the learner appear without a manual refresh (WebSocket).
5. Teacher starts the session, moves through questions (close, reveal, next). The student answers; grading and points come from the SQL functions.
6. The leaderboard/results show correctly on both sides; teacher ends the session.

## 4. What to build (Node.js side). Keep it small and boring.
Put new code in `server/` (CommonJS modules) and mount it from `server.js` in place of the `/api/*` 404. Do not touch the prototype/relay routes.
Packages: `pg`, `hash-wasm` (Argon2id, pure WASM, works in Bolt and on ArvanCloud), `ws`.

### 4.1 Database access: `server/db.js`
One `pg.Pool` from `DATABASE_URL`. Every API request that acts for a user runs inside ONE transaction:
```
BEGIN;
SELECT set_config('request.jwt.claims', '{"sub":"<userId>","role":"authenticated","is_anonymous":<true|false>}', true);
SET LOCAL ROLE authenticated;
... queries ...
COMMIT;
```
That is how `auth.uid()` and row-level security see the user. Requests with no user use no role switch and may only hit public auth/health routes. Never build SQL by string-concatenating user input; use parameters.

### 4.2 Authentication and sessions (server-side sessions, not JWTs in the browser)
- `POST /api/auth/register {email, password, displayName, signupCode?}`: password at least 10 characters; hash with Argon2id (`hash-wasm`); insert into `auth.users(email, password_hash, raw_user_meta_data)` as the pool owner role (the existing trigger creates the `profiles` row, role `teacher`); then create a session.
- `POST /api/auth/login {email, password}`: verify Argon2id; same generic error for unknown email and wrong password; in-memory rate limit per IP+email.
- `POST /api/auth/guest`: creates an anonymous user (`is_anonymous = true`, no profile) and a session. Learners use this before `join_session`. A display name is not an identity; the guest id is.
- `POST /api/auth/logout`, `GET /api/auth/me` returning `{user:{id,email,isAnonymous}|null, role:'teacher'|'admin'|null}` (role from `profiles`).
- Session = 32 random bytes in cookie `vl_sid` (HttpOnly, SameSite=Lax, Secure when served over HTTPS, Path=/). Store only the SHA-256 of the token in `auth.sessions`; 12 hour expiry, refresh `last_seen_at`. Reject state-changing requests whose `Origin` is not the site's own origin.
- Never return or log `password_hash`, tokens or the database URL. Never plaintext passwords.
- Not in scope yet (open product decisions, do not implement): password recovery, student accounts, email verification, minimum-age wording.

### 4.3 RPC passthrough with an allowlist: `POST /api/rpc/:fn`
Body is a JSON object whose keys are the SQL parameter names (`p_session`, `p_code`, ...), exactly what `src/lib/api.ts` passes today. Allowlist (anything else is 404):
`save_activity, create_session, join_session, heartbeat, start_session, go_to_question, close_question, reveal_question, lock_session, end_session, remove_participant, award_points, set_spotlight, set_runtime, raise_hand, set_groups, submit_answer, get_reveals, get_leaderboard, get_my_state, board_add_item, board_edit_item, board_delete_item, save_lesson, set_lesson_status, duplicate_lesson, start_lesson_run, record_lesson_stage, end_lesson_run`.
Look up each function's argument names and types from `pg_proc` at start-up and cast parameters accordingly (all return `void`, `jsonb` or `public.sessions`; return `null` for void, otherwise the JSON value). The user must be signed in (guest or teacher). The database decides who may do what; do not add your own permission logic on top of it.

### 4.4 Reads (row-level security does the authorization)
`GET /api/activities` (not archived, newest first), `GET /api/activities/:id/versions/:v` (content), `GET /api/classes`, `POST /api/classes {name, meetingUrl, provider}`, `GET /api/sessions/:id`, `GET /api/sessions/:id/participants`. Match the shapes `api.ts` expects.

### 4.5 Real time: WebSocket `/ws?session=<id>` (library `ws`, same HTTP server)
Authenticate with the session cookie. Confirm the user may see the session (a `select` on `sessions` under their role). After any successful RPC that carries `p_session`, or a successful `join_session`, broadcast `{"type":"changed","session":"<id>"}` to everyone subscribed to that session. The client reacts exactly as it does today: it re-fetches state. Do NOT use the Supabase realtime publication (it exists only so a migration applies; it does nothing here). One in-memory hub is fine for a single Node process; say so in a code comment (a second server instance would need LISTEN/NOTIFY or similar).

### 4.6 Health
Keep `GET /api/health` as is. Change its `features` flags to true only for what you actually implemented and tested.

## 5. What to change in the React side
- Add `src/lib/http.ts` (fetch with `credentials: 'same-origin'`, JSON, throws on non-2xx with the server's error text).
- Re-implement `src/lib/auth.tsx` on `/api/auth/*`. Keep `signIn`, `signUp`, `signOut`, `ensureLearner`, `isTeacher` and the context shape.
- Re-implement `src/lib/api.ts` on `/api/rpc/*` and the read endpoints; `subscribeSession(sid, onChange)` on the WebSocket with automatic reconnect (call `onChange` after every reconnect).
- `src/lib/supabase.ts` is deleted at the end; `configured` in `App.tsx` becomes unnecessary (the ConnectionGate already covers it). Delete `SetupScreen` only after nothing imports it.
- Keep screens, routes, styles and wording. Do not add features. Match the brand: Electric Violet #813FFF, Deep Purple #35136F, Midnight #171321, Soft White #F8F7FC, fonts Inter and Vazirmatn.

## 6. Tests you must add and run
- Server: a script (for example `tests/api.test.cjs`) that registers a teacher, logs in, creates an activity and session, joins as a guest, starts, answers, reveals, and checks the points the SQL returned. Also: wrong password rejected; a guest cannot call teacher RPCs (database refuses); a second guest cannot read another guest's state; logout invalidates the cookie.
- Run the existing suites and report them: `npm run test:db` (needs local `psql`; if unavailable say so), `npm run test:engine`, `npm run test:planner`.
- Do NOT edit or loosen the prototype tests in `tests/e2e-*.cjs`. They need Playwright and a local browser and may not run in Bolt; say so rather than skipping silently.

## 7. Troubleshooting
- Page shows "The server is not ready / database not configured": `DATABASE_URL` missing in the server process. "tables are not installed": run `npm run db:migrate`.
- `permission denied` or `must be member of role authenticated`: the connecting role cannot `SET ROLE authenticated`; run `GRANT authenticated, anon TO <role>;` as the database owner, and tell me.
- `function gen_random_bytes does not exist`: pgcrypto missing; `CREATE EXTENSION pgcrypto;` (migration 0008 already searches `public, extensions`).
- Vite shows the page but `/api` calls fail: start both processes with `npm run dev:full`, not `npm run dev`.
- WebSocket does not connect through the preview: confirm Vite's `/ws` proxy (`vite.config.mts`) and that the server upgrades only `/ws`.
- `npm run build` type errors from missing types: install `@types/react`, `@types/react-dom`; do not weaken `strict`.
- Preview URL cannot be opened from a phone: tell me; do not work around it by exposing the database or secrets.

## 8. Final report (required)
State separately: (a) what you ran and the exact results, (b) what works end to end, (c) what you could not test, (d) files added/changed, (e) any place you deviated from this prompt and why. Commit to `integration/real-app` with clear messages.
----------------------------------------------------------------------
