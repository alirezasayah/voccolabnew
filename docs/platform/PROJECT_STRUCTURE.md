# PROJECT_STRUCTURE
```
README.md
package.json, tsconfig.json, vite.config.ts, index.html, .env.example, .gitignore
src/
  main.tsx, app/App.tsx            routing + auth gate
  lib/  supabase.ts api.ts auth.tsx types.ts   client (anon key only) + typed RPC wrappers
  engine/                          pure TS: grading, groups, class picker, prototype importer (unit-tested)
  features/shared|teacher|learner  SetupScreen, Countdown, Login, Home, QuizEditor, LiveSession, Join, Play
  styles/app.css                   brand tokens
supabase/
  migrations/0001..0006            schema, RLS, grading, RPCs, realtime+storage, demo seed
  tests/00_supabase_stub.sql       LOCAL-ONLY stand-in for Supabase auth/storage (never run on Supabase)
  tests/10,11,12_*.sql             DB tests
  run_db_tests.sh
tests/  engine.test.ts  differential.ts  fixture_prototype_library.json  typecheck/
scripts/ gen_seed.js  run_all_tests.sh
reference/
  prototype/   current prototype, backups (before audit, published v12), ORIGINAL uploaded prototype, regression tests
  original-briefs/  all supplied briefs
  mockups/     PNG mockups
test-logs/     raw logs from the runs reported in TEST_REPORT.md
docs/          this documentation set
```
Rule: nothing under `reference/` is imported by the app. `supabase/tests/00_supabase_stub.sql` must never be applied to a real project.

## AI Lesson Planner additions
- `src/planner/` interpreter, planner, matcher, generator, audit, simulator, pipeline, provider, registry, contracts, types, schema; `src/planner/registry/` annotations.json + capabilities.generated.json
- `scripts/gen_registry.cjs` (generates/`--check`s the registry from the prototype and SQL)
- `tests/planner/registry.test.ts`, `tests/planner/pipeline.test.ts`
- `supabase/migrations/0007_lessons.sql`, `supabase/tests/13_lessons.sql`
- `docs/ai-lesson-planner/01..14`
