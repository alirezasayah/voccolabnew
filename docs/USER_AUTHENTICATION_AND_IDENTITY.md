# User authentication and identity: PROPOSAL (not implemented)

Status: **proposal for approval.** Nothing in this document is built. The browser prototype has no accounts, no passwords and no database; students are anonymous per class session. No destructive or irreversible change has been made, and none will be made before you approve this plan.

## 1. Principles (from your brief)
1. A student can join a live class with **no account** (class code or invitation link, a name, an optional avatar).
2. Account creation is offered **after** the class, once the student has experienced it, and is skippable.
3. Class code = permission to join one live session. It is never an identity and never proof of an account.
4. Teachers always have an authenticated account.
5. A guest's history can later be **claimed** by a registered account without loss or double counting.

## 2. Entities (they are not interchangeable)
| Entity | What it is | Lifetime |
|---|---|---|
| `teacher` | Authenticated owner of classes. Email + password. | Permanent |
| `class` | A teacher's group of learners ("Year 9 B"). Owns a roster. | Permanent |
| `session` | One live run of one or more activities for a class, with a join code, link and QR. | Hours; kept as history |
| `participant` | Someone present in one session. Either a guest or linked to a student account. Holds display name, avatar, that session's coins and results. | Per session |
| `guest_identity` | A persistent anonymous identity on one device: random secret token (hashed server-side), created at first join. Links all of that device's participants across sessions. | Until claimed or purged |
| `student` | Registered account (username + password, optional email). Holds profile, avatar, lifetime stats. | Permanent |
| `roster_member` | A teacher-owned link `class` to `student` (or to a still-guest identity). | Teacher-managed |
| `session_result` | Immutable record per participant per activity (answers, coins awarded, completion). | Permanent history |
| `coin_event` | Append-only ledger row (participant, session, key, points). Unique `(session, participant, key)` prevents double counting. | Permanent |

## 3. Journey
```
Teacher: register/login -> create class -> start session -> gets code + link + QR
Student (first visit): open link/enter code -> choose name -> avatar (skip ok) -> live class
                       participant row created; device gets a guest token
Teacher ends session -> student sees summary (rank, coins, activities) -> "Keep your progress?"
        |-- Skip: data stays attached to the guest identity (nothing discarded)
        '-- Create account: username + password -> guest identity claimed -> history linked
Later: student logs in (or is recognised by device), joins the next class through the teacher's code/link
Teacher: sees participants as Registered or Guest, per-student history, roster
```

## 4. Authentication decisions and trade-offs
- **Teachers:** email + password, email verification and password-reset link by email. Reasonable: teachers have email and need recovery.
- **Students: username + password, email optional.** Many (especially younger) learners have no email and collecting it raises privacy issues. Without email, recovery is done **by the teacher** (teacher issues a one-time reset code for a student on their roster). If the student supplied an email (or a parent's), self-service reset by email is also allowed. Trade-off: teacher-assisted recovery is less convenient but avoids collecting children's emails.
- **Hashing:** Argon2id (e.g. memory 19 MiB, 2 iterations, parallelism 1 as a floor; tune on the real server), per-password salt, optional server-side pepper in an environment variable. Never store or log plaintext.
- **Sessions:** random 256-bit opaque tokens, only a hash stored in the DB. Delivered as `HttpOnly; Secure; SameSite=Lax` cookies (no tokens in localStorage). Teacher sessions 12 h idle / 14 d max; student 30 d rolling; explicit logout revokes server-side. Guest token behaves the same way but with no password.
- **Rate limiting:** per IP and per account on login, register, reset, class-code attempts (code guessing: 6-digit codes are brute-forceable, so lock per IP after N bad codes and expire codes).
- **Duplicate prevention:** unique lower-case username and email; display names are NOT identities (two guests may share a name only if the teacher allows; the prototype already refuses duplicates inside one class).
- **Authorization:** every request is checked as "who is this (teacher/student/guest) and are they a member of this class/session". Students can only read their own history; teachers only their own classes' sessions and rostered students. Enforced in server code and, on PostgreSQL, additionally by row-level security.
- **Secrets** stay on the server (env vars). No service-role style key ever reaches the browser.

## 5. Guest-to-account linking (the delicate part)
Rules:
1. The guest secret token proves control of the guest identity. Claiming requires **the same device/session holding the token at registration time**; knowing a name or a class code is not enough.
2. Registration with a claim runs in one DB transaction: create `student`, set `guest_identity.student_id`, attach its `participant` rows, copy avatar/name defaults, and recompute lifetime coins from `coin_event` (never copy a stored total, so nothing is double counted; the unique key makes replays harmless).
3. A guest identity can be claimed **once**. Attempts to claim an already-claimed identity fail and are logged.
4. A student already holding an account who joins as a guest on a new device: after login on that device, the new guest identity can be claimed by the same account; history merges by the same ledger rules.
5. Teacher view of a guest who later registers: the participant row simply shows as Registered; the teacher's roster can add that student.
6. Unclaimed guest data is kept for a stated retention period (proposal: 180 days) then anonymised.

## 6. Teacher roster logic
- A class has a roster of students. Teachers add students by searching **username** (exact match only, no browsing of all students) or by an **invitation** (link/code) the student accepts after registering.
- Roster membership never lets a student bypass joining: to enter a live session the student still needs the session's code or link.
- Removing a student from a roster removes the teacher's access to that student's future data in that class; past session records stay with the class for the teacher's history (stated in the privacy note).
- "Online now" = a participant currently connected to a live session.

## 7. Database changes (PostgreSQL; additive only)
New tables: `teachers`, `students`, `password_credentials` (hash, algorithm params), `auth_sessions` (token hash, role, expiry, revoked), `password_resets`, `classes`, `roster_members`, `sessions`, `guest_identities` (token hash, student_id nullable), `participants`, `session_results`, `coin_events` (unique `(session_id, participant_id, event_key)`), `invitations`. Unique indexes: `lower(username)`, `lower(email)`, `(class_id, student_id)`.
**Migration plan:** all additive, no existing table is altered or dropped. The current prototype stores nothing server-side, so there is no existing user or session data to lose. The existing Supabase-era SQL migrations (0001-0008, Supabase has been abandoned) are not applied to the ArvanCloud database; these tables would be a fresh schema reviewed separately. Each migration ships with a rollback script and is applied first to a dev database.

## 8. API / RPC requirements
`POST /auth/teacher/register|login|logout|reset-request|reset-confirm` · `POST /auth/student/register|login|logout|reset-confirm` · `POST /auth/student/claim-guest` · `POST /classes`, `GET /classes`, `POST /classes/:id/sessions` · `POST /sessions/:code/join` (code -> guest token + participant) · `POST /sessions/:id/end` · `GET /classes/:id/roster`, `POST /classes/:id/roster` (add by username), `DELETE /classes/:id/roster/:studentId` · `POST /classes/:id/invitations`, `POST /invitations/:code/accept` · `GET /me/history`, `GET /classes/:id/students/:studentId/history` (teacher, authorised) · realtime: existing relay plus authenticated teacher identity on the host channel (today a shared "teacher key" env var).

## 9. Edge cases
Two devices claiming one guest; a student registering twice; shared classroom phone (guest token is per browser, so siblings could merge: offer "this isn't me" on the summary screen); cleared storage before claiming (history is orphaned, expires under retention, can be re-claimed only if the student can show the session's participant to the teacher, who can link it manually); teacher removes a student mid-session; class code reuse across sessions (codes are single-session and expire); password-reset abuse; very young learners (privacy notice, no mandatory email, teacher-assisted recovery); username squatting or offensive names (teacher can rename/disable).

## 10. Testing strategy
Unit tests for hashing parameters and token handling; integration tests against a real PostgreSQL for claim transactions, uniqueness and ledger idempotence; authorization matrix tests (student A cannot read student B or another teacher's class); rate-limit tests; end-to-end tests with emulated phones for guest -> summary -> register -> history; and a real-device pass before any production use.

## 11. What can and cannot run in the browser prototype
- Prototype today: anonymous join with code/link, name, optional avatar, per-phone progression in localStorage, session summary strip. No accounts.
- Could be **simulated** in the prototype (UI only, localStorage "accounts", clearly labelled as demo and insecure): the post-class summary, "Create account" form and the claim flow, so you can review the screens. It would prove nothing about security.
- Needs a backend: password hashing, sessions, recovery, rosters, authorization, history, claim transactions, rate limiting.

## 12. Decisions I need from you
1. Student recovery: teacher-assisted plus optional email (recommended), or email required?
2. Guest data retention period (proposal 180 days).
3. Do you want the UI-only simulated registration screens in the prototype now (labelled as demo), or wait for the backend?
4. Any minimum age / parental-consent wording required for your students?
5. Confirm Argon2id and cookie sessions on the ArvanCloud Node/PostgreSQL stack (or specify another).
