# Backend implementation contract (Node.js + PostgreSQL 16)

This is the contract for the production backend. It is implemented by Claude in this repository (not by Bolt). It was previously part of the Bolt prompt and is preserved here without simplification. Ground rules: React frontend, Node.js backend, PostgreSQL 16, WebSockets, ArvanCloud later. No Bolt Database, no Supabase Cloud, no other backend. Grading, validation and permissions stay in the PostgreSQL functions. Secrets are server environment variables only.

## 1. Goal: this flow must work, in the production app, on real PostgreSQL
1. Teacher opens `/`, registers an account, signs in.
2. Teacher creates a quiz activity in the editor, saves it as ready.
3. Teacher creates a class session; a 6-digit join code appears.
4. A student on ANOTHER device (phone browser) opens `/join`, enters the code and a name, and joins. The teacher sees the learner appear without a manual refresh (WebSocket).
5. Teacher starts the session, moves through questions (close, reveal, next). The student answers; grading and points come from the SQL functions.
6. The leaderboard/results show correctly on both sides; teacher ends the session.

## 2. What to build (Node.js side). Keep it small and boring.
Put new code in `server/` (CommonJS modules) and mount it from `server.js` in place of the `/api/*` 404. Do not touch the prototype/relay routes.
Packages: `pg`, `hash-wasm` (Argon2id, pure WASM, works in Bolt and on ArvanCloud), `ws`.

### 2.1 Database access: `server/db.js`
One `pg.Pool` from `DATABASE_URL`. Every API request that acts for a user runs inside ONE transaction:
```
BEGIN;
SELECT set_config('request.jwt.claims', '{"sub":"<userId>","role":"authenticated","is_anonymous":<true|false>}', true);
SET LOCAL ROLE authenticated;
... queries ...
COMMIT;
```
That is how `auth.uid()` and row-level security see the user. Requests with no user use no role switch and may only hit public auth/health routes. Never build SQL by string-concatenating user input; use parameters.

### 2.2 Authentication and sessions (server-side sessions, not JWTs in the browser)
- `POST /api/auth/register {email, password, displayName, signupCode?}`: password at least 10 characters; hash with Argon2id (`hash-wasm`); insert into `auth.users(email, password_hash, raw_user_meta_data)` as the pool owner role (the existing trigger creates the `profiles` row, role `teacher`); then create a session.
- `POST /api/auth/login {email, password}`: verify Argon2id; same generic error for unknown email and wrong password; in-memory rate limit per IP+email.
- `POST /api/auth/guest`: creates an anonymous user (`is_anonymous = true`, no profile) and a session. Learners use this before `join_session`. A display name is not an identity; the guest id is.
- `POST /api/auth/logout`, `GET /api/auth/me` returning `{user:{id,email,isAnonymous}|null, role:'teacher'|'admin'|null}` (role from `profiles`).
- Session = 32 random bytes in cookie `vl_sid` (HttpOnly, SameSite=Lax, Secure when served over HTTPS, Path=/). Store only the SHA-256 of the token in `auth.sessions`; 12 hour expiry, refresh `last_seen_at`. Reject state-changing requests whose `Origin` is not the site's own origin.
- Never return or log `password_hash`, tokens or the database URL. Never plaintext passwords.
- Not in scope yet (open product decisions, do not implement): password recovery, student accounts, email verification, minimum-age wording.

### 2.3 RPC passthrough with an allowlist: `POST /api/rpc/:fn`
Body is a JSON object whose keys are the SQL parameter names (`p_session`, `p_code`, ...), exactly what `src/lib/api.ts` passes today. Allowlist (anything else is 404):
`save_activity, create_session, join_session, heartbeat, start_session, go_to_question, close_question, reveal_question, lock_session, end_session, remove_participant, award_points, set_spotlight, set_runtime, raise_hand, set_groups, submit_answer, get_reveals, get_leaderboard, get_my_state, board_add_item, board_edit_item, board_delete_item, save_lesson, set_lesson_status, duplicate_lesson, start_lesson_run, record_lesson_stage, end_lesson_run`.
Look up each function's argument names and types from `pg_proc` at start-up and cast parameters accordingly (all return `void`, `jsonb` or `public.sessions`; return `null` for void, otherwise the JSON value). The user must be signed in (guest or teacher). The database decides who may do what; do not add your own permission logic on top of it.

### 2.4 Reads (row-level security does the authorization)
`GET /api/activities` (not archived, newest first), `GET /api/activities/:id/versions/:v` (content), `GET /api/classes`, `POST /api/classes {name, meetingUrl, provider}`, `GET /api/sessions/:id`, `GET /api/sessions/:id/participants`. Match the shapes `api.ts` expects.

### 2.5 Real time: WebSocket `/ws?session=<id>` (library `ws`, same HTTP server)
Authenticate with the session cookie. Confirm the user may see the session (a `select` on `sessions` under their role). After any successful RPC that carries `p_session`, or a successful `join_session`, broadcast `{"type":"changed","session":"<id>"}` to everyone subscribed to that session. The client reacts exactly as it does today: it re-fetches state. Do NOT use the Supabase realtime publication (it exists only so a migration applies; it does nothing here). One in-memory hub is fine for a single Node process; say so in a code comment (a second server instance would need LISTEN/NOTIFY or similar).

### 2.6 Health
Keep `GET /api/health` as is. Change its `features` flags to true only for what you actually implemented and tested.

## 3. What to change in the React side
- Add `src/lib/http.ts` (fetch with `credentials: 'same-origin'`, JSON, throws on non-2xx with the server's error text).
- Re-implement `src/lib/auth.tsx` on `/api/auth/*`. Keep `signIn`, `signUp`, `signOut`, `ensureLearner`, `isTeacher` and the context shape.
- Re-implement `src/lib/api.ts` on `/api/rpc/*` and the read endpoints; `subscribeSession(sid, onChange)` on the WebSocket with automatic reconnect (call `onChange` after every reconnect).
- `src/lib/supabase.ts` is deleted at the end; `configured` in `App.tsx` becomes unnecessary (the ConnectionGate already covers it). Delete `SetupScreen` only after nothing imports it.
- Keep screens, routes, styles and wording. Do not add features. Match the brand: Electric Violet #813FFF, Deep Purple #35136F, Midnight #171321, Soft White #F8F7FC, fonts Inter and Vazirmatn.

## 4. Tests you must add and run
- Server: a script (for example `tests/api.test.cjs`) that registers a teacher, logs in, creates an activity and session, joins as a guest, starts, answers, reveals, and checks the points the SQL returned. Also: wrong password rejected; a guest cannot call teacher RPCs (database refuses); a second guest cannot read another guest's state; logout invalidates the cookie.
- Run the existing suites and report them: `npm run test:db` (needs local `psql`; if unavailable say so), `npm run test:engine`, `npm run test:planner`.
- Do NOT edit or loosen the prototype tests in `tests/e2e-*.cjs`. They need Playwright and a local browser and may not run in Bolt; say so rather than skipping silently.

