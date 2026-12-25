# Integration verification reports (branch `integration/real-app`)

Environment for every result: one Linux container, no internet for npm, PostgreSQL 16 started locally, emulated Chromium (Playwright). No real phones, no ArvanCloud, no Supabase project, nothing deployed.

## Report 1: Prototype regression
Command: `bash tests/run-all.sh` on a clean copy of the integrated tree (final code, after the one fix below).
- **24 suites, 674 PASS, 0 FAIL, 0 CRASH. ALL SUITES PASSED.** (The suites include the 21 earlier prototype suites, the five product-decision suites and the new integration suite.)
- The 21 pre-existing prototype suites were **not rewritten**. Their only change is the address they open: `/` became `/prototype/`, `/?join` became `/prototype/?join`, and two asset URLs gained `/prototype`. They therefore now prove the prototype works at `/prototype/`.
- A first full run on the integrated tree had **1 failure**: `H5` in `e2e-hosted.cjs`. The hosted teacher banner told students to open `/?join`, which would now land on the production app. Fixed in `hosted.js` (the public address it passes to the page now ends in `/prototype`). `e2e-hosted` then passed, and the full run above was repeated afterwards.
- The prototype's own behaviour and mechanics were not edited (`src-prototype/`, `build/`, `public/` are untouched).
- Not covered: real phones, a hosted public server.

## Report 2: Database migrations and SQL tests
Command: `bash supabase/run_db_tests.sh` against a fresh PostgreSQL 16 database (plain PostgreSQL plus the test compatibility stub).
- Migrations 0001 to 0008 apply cleanly; `APPLY_ALL.sql` equals the migrations.
- Suites: 56 checks + 34 checks + demo seed + 23 lessons checks: **113 passed, 0 failed.** 17 tables, 58 functions.
- 0008 specifically: with pgcrypto placed in a schema named `extensions` (as on Supabase), `cc_new_code()` fails ("gen_random_bytes does not exist") after 0001-0007 and returns a valid six-digit code after 0008. On plain PostgreSQL (pgcrypto in `public`) the function also works.
- **0008 is a reconstruction**, not Bolt's file (see `supabase/migrations/README.md`).
- Not covered: a real Supabase project, a production authentication layer, backups, ArvanCloud.
- Also in this report: `tests/e2e-integration.cjs` checks (G5 to G8) run the health endpoint against a real PostgreSQL 16 (not installed -> `schema_missing`; migrations applied -> `up`). That path used the `psql` client; the `pg` driver is declared in `package.json` but could not be installed offline, so the driver path is **not** exercised.

## Report 3: React application type-check and production build
- **Offline type-check** (`npm run typecheck:offline`): **passes, 0 errors**, but only against hand-written stand-in declarations for `react`, `react-router-dom` and `@supabase/supabase-js` (`tests-ts/typecheck/shims.d.ts`). It proves the project's own code is internally consistent, not that it matches the real library types.
- **Real type-check** (`npm run typecheck` = `tsc --noEmit`): **NOT PASSED here.** It stops at missing packages (`react-router-dom`, React types), because npm packages cannot be installed in this environment. This must be run where `npm install` works (for example in Bolt).
- **Production build** (`npm run build`, Vite): **NOT RUN.** Vite is not installed and cannot be installed here. Treat the production build as unverified.
- Substitute checks that were run (not equivalent to the above): an esbuild bundle of `src/main.tsx` with stubs for the two missing packages succeeds (232 KB), and the `ConnectionGate` component was bundled and exercised in real Chromium (tests G1 to G8).
- Unit tests of the TypeScript logic: engine 20/20, planner 24/24 (run with `tsx`).
- Not covered: the React screens against any backend, because no backend API exists yet.

## File-by-file summary
Totals on this branch vs `main`: 199 files added, 32 modified, 0 deleted, 0 moved.

**Added**
- Production app: `index.html`, `vite.config.mts`, `tsconfig.json`, `.env.example`, `src/` (40 files: React app, planner, engine, plus new `src/lib/backend.ts`, `src/app/ConnectionGate.tsx`, `src/package.json`).
- Database: `supabase/` (18 files: migrations 0001-0008, `migrations/README.md`, dev-setup, SQL tests, `run_db_tests.sh`).
- TypeScript tests: `tests-ts/` (8 files: engine, planner, differential, fixture, offline type-check config).
- `scripts/` (3 files: registry and seed generators, old combined test script).
- `reference/` (89 files: original briefs, mockups, earlier prototype and test copies; reference only).
- `docs/platform/` (34 files recovered with `pkg/`), `docs/INTEGRATION_STATUS.md`, `docs/INTEGRATION_REPORTS.md`, `docs/BOLT_PROMPT_PROTOTYPE_ARCHIVE.md` (the previous prompt, kept).
- `tests/e2e-integration.cjs` (21 checks).

**Modified**
- `server.js`: root now serves only the production build (503 page if missing); prototype under `/prototype/`; `/api/health`; `/api/*` 404.
- `hosted.js`: opens `/prototype/` and passes `/prototype` as the students' address.
- `package.json`, `.gitignore`, `README.md`, `tests/run-all.sh`: merged scripts and dependencies (React, router, supabase-js, pg; `npm run build` is now the production build, the prototype build is `npm run build:prototype`).
- `docs/BOLT_PROMPT.md` (new instructions), plus a routes note at the top of `docs/TEACHER_QUICKSTART.md`, `DEPLOY_NODE.md`, `DEPLOY_BOLT.md`.
- 21 existing `tests/*.cjs` files: URL prefix only.
- In the recovered React code: `src/main.tsx` (wraps the app in the gate) and `src/features/shared/SetupScreen.tsx` (text no longer demands a Supabase project; says the API is not implemented).

**Left untouched**
`src-prototype/` (approved prototype), `build/`, all of `public/` (prototype runtime, brand, avatars, `live.js`, etc.), `Dockerfile`, `netlify.toml`, all other existing docs, the migrations and SQL tests as recovered.

## Known consequences to be aware of
- `netlify.toml` still publishes `public/` at a site root: a static Netlify deploy serves the prototype at `/`. That is a separate prototype-only deployment and not the production app; do not use it for production.
- The Dockerfile (hosted prototype image) does not build `dist/`, so `/` there answers 503 by design.
- Old student links of the form `https://host/?join=CODE` now reach the production app, not the prototype.
