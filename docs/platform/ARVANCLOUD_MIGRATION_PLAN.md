# Class Contest — ArvanCloud migration and purchasing plan (report only; no code changed)
Date: 2026-12-20. Supersedes the Supabase decisions in PHASE2_ARCHITECTURE.md (kept for reference; nothing deleted). The Supabase dev project and `supabase/dev-setup/*` are no longer needed.

**Reading guide — evidence levels used below:** *Executed* = I ran it here today. *Repo-verified* = read from the repository. *Vendor page* = taken from an ArvanCloud web page (copies I could fetch have unknown dates). *Unknown* = I could not confirm; you must check in the ArvanCloud panel or with their support before buying.

## 0. Findings that change the plan
1. **ArvanCloud Managed Database does not offer PostgreSQL** (vendor docs page: "Only MySQL is available now"; MongoDB, PostgreSQL and Redis listed as planned). *Vendor page, date unknown — confirm in the panel before purchase.* Consequence: PostgreSQL must be installed and operated by us on an ArvanCloud Cloud Server. A MySQL port of 58 PL/pgSQL functions and 24 RLS policies is not reasonable and is not recommended.
2. **The existing SQL already runs on stock PostgreSQL.** The migrations were never Supabase-only: they depend on a handful of Supabase objects (listed in §2) that a small shim recreates. *Executed today:* migrations 0001–0008 applied to a plain PostgreSQL 16 using the shim in `supabase/tests/00_supabase_stub.sql`; all SQL suites completed; 9 schema/RLS/RPC checks passed. So the data model, 58 functions and 24 policies can be preserved almost unchanged.
3. **The Supabase coupling in application code is tiny:** 104 lines (`src/lib/*`) and one realtime subscription. There is no Edge Function in the repo yet.
4. **I cannot access ArvanCloud from my workspace** (network is restricted) and I cannot deploy or administer your server. Everything real-network must be done by you/your teachers with scripts I provide.
5. **I could not retrieve current official Toman prices** (see §10). The cost section is an estimate with stated gaps.

## 1. Current vs proposed architecture
```
CURRENT (Supabase)                          PROPOSED (ArvanCloud, all in Iran)
Browser (React)                             Browser (React, same UI)
  |-- supabase-js (Auth, REST/RPC, Realtime)  |-- HTTPS REST  -> Node API (auth, authorization, RPC gateway)
  v                                           |-- WSS         -> Node realtime (Socket.IO)
Supabase Cloud: GoTrue, PostgREST,            v
 Realtime, Storage, Edge Functions,         Cloud Server (Ubuntu LTS): nginx (TLS) -> Node.js
 Postgres + RLS + 58 RPCs                      -> PostgreSQL 16 (same schema, RLS, RPCs)
                                              -> ArvanCloud Object Storage (S3 API) for media
                                              -> planner provider interface (rule-based now; DeepSeek later, server-side key)
```
Principle: **keep the logic where it already is (PostgreSQL functions + RLS)**, and replace only the platform around it.

## 2. Every Supabase dependency found (repo-verified)
| # | Dependency | Where | Count | Replacement |
|---|---|---|---|---|
| 1 | `auth.uid()` / `auth.jwt()` used in policies and RPCs | 0002, 0004, 0005, 0007 | 51 / 1 | **Keep.** Shim `auth` schema + functions read per-request settings (as in the test stub) |
| 2 | `auth.users` table + trigger `on_auth_user_created -> handle_new_user` | 0001 | 1 trigger | **Keep** with shim `auth.users` (id, email, is_anonymous, meta). Node inserts users there |
| 3 | Roles `anon`, `authenticated` (grants, `to authenticated`, 34 grant/revoke lines); `service_role` only in stub | 0002–0007 | — | **Keep.** Create the roles; Node switches role per request (§5) |
| 4 | RLS policies | 0002, 0007 (+4 on storage) | 24 | **Keep 20**; the 4 on `storage.objects` are replaced by server-side checks |
| 5 | `storage.buckets/objects`, `storage.foldername` | 0005 | 1 bucket, 4 policies | **Replace** with Object Storage + presigned URLs issued by Node after a DB permission check; skip that part of 0005 |
| 6 | `supabase_realtime` publication | 0005 | 7 tables | **Replace** with `pg_notify` triggers + Node WebSocket fan-out (§6). Publication line is already guarded (`if exists`) |
| 7 | `pgcrypto` (`gen_random_bytes`), `gen_random_uuid` | 0001, 0004, 0008 | — | **Keep.** `postgresql-contrib` is part of the standard packages; `gen_random_uuid` is built in |
| 8 | Client: `supabase.auth.*` (6 calls), `.rpc`, `.from` (7), `.channel` (1) | `src/lib/api.ts`, `auth.tsx`, `supabase.ts` | 104 lines | **Rewrite** as a typed API client |
| 9 | Edge Functions | none exist | 0 | Planner server route in Node |
| 10 | Anonymous sign-ins (students) | `JoinPage`, `join_session` | — | Node issues student tokens (§7) |
| 11 | Supabase dev project, `supabase/dev-setup`, `run_db_tests.sh` stub approach | tooling | — | Keep files; stub becomes the production shim basis |
No use found of `pg_cron`, `pg_net`, `vault`, `uuid-ossp`, `pg_trgm`, `citext`, `unaccent`.

## 3. Keep vs rewrite
**Keep unchanged:** prototype (`reference/`), data model (17 tables), 58 functions, RLS, grading SQL + `src/engine`, planner (`src/planner`, rule-based) and its tests, all SQL and planner tests, activity/lesson schema, the live-relay dev tools (as test tooling).
**Adapt (small):** 0005 (drop `storage.*` block; keep nothing Supabase-specific), new `0009_notify.sql` (NOTIFY triggers), shim file promoted from test stub to `db/00_platform_shim.sql` with a real `auth.users` ownership note.
**Rewrite / new:** Node API (auth, RPC gateway with allow-list, storage presign, realtime hub, planner route), `src/lib` client, deployment scripts (nginx, systemd/Docker, backups), the not-yet-built native UI (unchanged plan, now calling the Node API).

## 4. Database architecture
- PostgreSQL **16** on the Cloud Server (Ubuntu LTS package or PGDG). Same schema/migrations; migration runner = plain `psql` ordered files with a `schema_migrations` table (forward-only, recorded checksums).
- Roles: `postgres` (admin, not used by the app), `cc_owner` (owns objects, runs migrations), `cc_api` (LOGIN, used by Node; member of `authenticated` and `anon`; **not superuser, no BYPASSRLS**), `authenticated`, `anon` (NOLOGIN). `service_role` is **not created**.
- Network: PostgreSQL listens on localhost (same server) or a private network address only; never on the public IP.
- Extensions: `pgcrypto` only.
- Connection budget for the pilot: 30 students + 1 teacher => pool of 10–20 connections is ample (`max_connections` default 100).
- Backups (details §11): nightly `pg_dump` -> Object Storage, 14-day retention, plus server snapshot before each deploy; restore drill before the pilot.
- If you later want a second server: PostgreSQL on its own server in the same ArvanCloud private network, no schema change.

## 5. Authentication and authorization architecture
**Principle:** authorization stays in the database (RLS + SECURITY DEFINER RPCs already written and tested); Node proves *who* the caller is and nothing more, then runs the call as that user.
- Per request, Node opens a transaction on `cc_api`, then `select set_config('request.jwt.claims', '{"sub":"<uid>","role":"authenticated","is_anonymous":false}', true); set local role authenticated;`. `auth.uid()` and every policy then behave exactly as on Supabase. For unauthenticated join calls it uses role `anon`.
- **RPC gateway = explicit allow-list** (one route per RPC with argument validation), not a generic passthrough. Table reads that the UI does today via `.from()` become named endpoints.
- **Teachers:** email + password hashed with argon2id (or scrypt) in an app table; access token JWT 15 min (signed with a server-only secret from env) + rotating refresh token in an httpOnly Secure SameSite cookie; login throttling; teacher rows mirrored into `auth.users` + `profiles` through the existing trigger. Pilot: accounts created by an admin script (no open sign-up).
- **Students:** `POST /join {code, name}` -> Node calls `join_session` and issues a student token (`is_anonymous: true`, bound to the session/participant); refresh token stored in the phone for reconnection. Existing join-attempt throttling (`join_attempts`) stays.
- **Password reset / email:** needs an email or SMS channel reachable in Iran. **Open decision (§13).** Pilot fallback: admin resets passwords.
- Server config in environment variables only; no secrets in the repository or the browser.
- Isolation tests: existing SQL isolation suites are reused unchanged and re-run through the Node API.

## 6. Realtime architecture
- **WebSocket server in the same Node process (Socket.IO, falls back to long-polling if a network blocks upgrades — useful on mobile carriers).**
- Source of truth for change events: `pg_notify('cc_events', {session_id, table, id, kind})` from triggers on the 7 tables already in the Supabase publication (migration 0009). Node `LISTEN`s once, then fans out.
- Rooms: `teacher:<session>` (only the owning teacher, verified through the DB), `student:<participant>` (only that participant). Students receive **only data the existing student-safe functions return** (`get_my_state`, reveals) — Node never forwards raw rows with answer keys.
- Presence/heartbeat: existing `heartbeat` RPC; socket disconnect marks away; reconnect restores via `get_my_state` (already exists).
- Scale for the pilot: 1 Node process comfortably handles hundreds of sockets; no Redis needed. Multi-process later needs the Socket.IO Redis adapter (not now).
- **Unknown:** whether ArvanCloud's CDN/proxy layer passes WebSockets reliably. Recommendation: for the pilot, point DNS at the server **without** CDN proxying (DNS-only), terminate TLS on nginx; evaluate CDN later with a test.

## 7. Object storage
ArvanCloud Object Storage (S3-style API) for teacher-uploaded media. Node signs short-lived upload/download URLs after checking ownership in PostgreSQL (replacing the 4 `storage.objects` policies). **Unverified:** I could not fetch ArvanCloud's S3-compatibility documentation (presigned URLs, CORS), so this is an assumption to confirm in the panel. The first MVP can launch **without** uploads (activities use text); object storage is first needed for backups and media.

## 8. Services you actually need to buy (pilot)
| Need | Service | Essential? |
|---|---|---|
| App + DB host | **1 Cloud Server** (Ubuntu LTS), public IPv4, firewall (22 restricted to your IP, 80, 443) | **Yes** |
| Backups/media | **Object Storage** bucket (private) | Yes for backups (cheap) |
| Domain + TLS | A domain (.ir or .com; note .ir needs Iranian registrant details) + ArvanCloud DNS (or registrar DNS) + free Let's Encrypt (or an Arvan SSL if they offer one) | **Yes** (HTTPS is required by browsers for the secure features we use) |
| Managed Database | **Not needed / not available for PostgreSQL** | No |
| Cloud Container (PaaS) | Not for the pilot (we need a long-lived server with PostgreSQL) | No |
| CDN, Load balancer, Floating IP, second server | Later | No |
| Email/SMS provider (password reset, notifications) | Decide (§13) | Optional for pilot |
| DeepSeek API | Later, separate test | No |

## 9. Recommended pilot specification
1 teacher, 15–30 students, one class at a time, light traffic:
- **Cloud Server: 2 vCPU, 4 GB RAM, 50–60 GB SSD**, Ubuntu 24.04 LTS (or 22.04), in an Iranian data center. Runs nginx, Node, PostgreSQL. Take 4 GB (not 2) because PostgreSQL + Node + OS updates leave little headroom otherwise.
- Object Storage: a private bucket, a few GB.
- Upgrade path: raise vCPU/RAM, or move PostgreSQL to a second server on the private network.
- Honest SPOF note: one server means a reboot or failure interrupts live classes; mitigated by snapshots + backups + a tested restore, not by redundancy (not warranted for a pilot).

## 10. Estimated monthly cost
**Source limits:** ArvanCloud's English pricing page shows per-resource monthly prices **in euros** (copy date unknown; it may be the international price list). Iranian Toman prices for your account were not retrievable by me. Use the panel's price calculator for the real figure. Per-resource list prices found: vCPU Gen1 €1.67, Gen2 €2.00, Gen3 €2.50, Gen4 €2.67; RAM per GB Gen1 €1.05 … Gen4 €1.67; SSD per GB €0.10; Economic tier vCPU €1.25, RAM €0.75/GB, disk €0.075/GB.
| Item | Basis | Indicative €/month |
|---|---|---|
| 2 vCPU (Gen1) | 2 × 1.67 | 3.34 |
| 4 GB RAM (Gen1) | 4 × 1.05 | 4.20 |
| 60 GB SSD | 60 × 0.10 | 6.00 |
| **Server subtotal** | | **≈ 13.5** (≈ €17 on Gen4 compute) |
| Object Storage (few GB) | price **unknown**; page mentions a free tier on the Basic plan | ≈ 0–1 (unverified) |
| DNS | unknown (often free) | ≈ 0 (unverified) |
| TLS | Let's Encrypt | 0 |
| Domain | registrar price, yearly | not included |
| Floating/extra IP, traffic | unknown | not included |
So the infrastructure is expected to be **small (roughly €15–20/month) but this is an estimate, not a quote**. Convert at your own rate; do not budget from this table without checking the panel.

## 11. Migration sequence and rollback
Each step ends with an executed test; nothing is deleted; Supabase code stays in the repo until the replacement passes.
1. **Provision (you):** server, firewall, domain/DNS, bucket. I provide a hardening + install script (nginx, Node LTS, PostgreSQL 16, ufw, unattended upgrades). *Rollback:* destroy server.
2. **Database:** create roles, shim, apply migrations (0005 adapted, 0009 notify) with the runner; run the full SQL suites on the server's PostgreSQL. *Rollback:* drop database, re-run; or restore from the pre-step snapshot.
3. **Node API (auth + RPC gateway + isolation tests).** Reuse SQL isolation tests via HTTP. *Rollback:* previous release directory (symlink switch).
4. **Realtime hub** + reconnect tests; the 30-virtual-student load script (runs here too).
5. **Client:** replace `src/lib` with the API client; the app builds with no `@supabase/supabase-js`.
6. **Storage presign** (when uploads are needed).
7. **Backups + restore drill** (must pass before pilot).
8. **Pilot dry run** with real devices/networks (§12).
Release process: build artifact -> upload -> switch symlink -> migrations forward-only -> smoke test; rollback = switch symlink back + restore DB dump if the migration was destructive (migrations are additive by policy).

## 12. Testing strategy on real Iranian connections
What I can run (here, automated): all SQL/engine/planner suites; API isolation suites; a **30-virtual-student WebSocket load test** against a local stack; Playwright browser flows (teacher desktop + mobile-viewport students) — these find logic bugs but say nothing about Iranian networks.
What must be run by people on real networks (I provide a checklist + a one-page "network check" tool that reports latency, WebSocket stability, reconnect time and prints a result to paste back):
- Networks: at least MCI, Irancell and RighTel mobile data; two or three home ISPs (e.g. TCI/Shatel/Asiatech); school Wi-Fi; one Wi-Fi->mobile switch mid-session.
- Devices: low-end Android (Chrome), iPhone Safari, one old browser version.
- Scenarios: join with code (all students within 60 s), 30-minute session with a timed quiz, deliberate network drop/reload (rejoin as the same participant), teacher reload, 30 simultaneous submissions.
- Pass criteria: join < 5 s p95, submission visible to teacher < 2 s p95, zero lost submissions, reconnect < 10 s, no forced re-login.
Results are labelled "verified on real network X on date Y" or are not claimed.

## 13. Decisions I need from you
1. Approve this direction (self-managed PostgreSQL on a Cloud Server; Node API keeps SQL logic).
2. **Before buying:** in the ArvanCloud panel/with support, confirm (a) Cloud Server price in Toman for 2 vCPU/4 GB/60 GB, (b) Object Storage price and S3 compatibility, (c) PostgreSQL really is unavailable as a managed service, (d) whether their CDN supports WebSockets, (e) firewall/port policy for 80/443/WebSocket.
3. Domain name and who registers it (.ir vs .com).
4. How teachers reset passwords (admin-only for the pilot is fine).
5. Who administers the server (you or someone you trust); I provide scripts but cannot log in.
6. DeepSeek: provider interface only for now (OpenAI is removed from the plan). Note: calls to a DeepSeek API from an Iranian server must be tested for reachability and cost separately; the key stays on the server.

## Sources
- [ArvanCloud Managed Database docs](https://docs.arvancloud.ir/en/databases/) (engines, PITR backups)
- [ArvanCloud Cloud Server pricing](https://www.arvancloud.ir/en/pricing/cloud-server) (per-resource prices, EUR)
- [ArvanCloud pricing overview](https://www.arvancloud.ir/en/pricing) (packages, free tier mention, calculator)
- [ArvanCloud Cloud Server product page](https://www.arvancloud.ir/en/products/cloud-server) (OS images, private networks, firewall, snapshots)
- [ArvanCloud Cloud Container (PaaS)](https://www.arvancloud.ir/en/products/paas)
- [Unofficial ArvanCloud price scraper repo](https://github.com/saqi-sn/arvan-pricing-all) (third-party; did not yield usable prices)
