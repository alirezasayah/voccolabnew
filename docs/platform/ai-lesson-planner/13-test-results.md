# 13 Test results (Dec 18, this environment; all numbers from runs actually executed)

| Suite | Command | Result |
|---|---|---|
| Planner registry + contracts + registry-sync | `tsx --test tests/planner/registry.test.ts` | 8 pass, 0 fail |
| Planner pipeline (10 lesson patterns + extras) | `tsx --test tests/planner/pipeline.test.ts` | 16 pass, 0 fail |
| Engine unit tests (regression) | `tsx --test tests/engine.test.ts` | 20 pass, 0 fail (44 total in one combined run) |
| Lessons SQL (migration 0007) | `bash supabase/run_db_tests.sh` -> 13_lessons.sql | 23 checks pass, 0 fail; existing 10/11/12 suites still complete |
| Offline typecheck | `tsc -p tests/typecheck/tsconfig.json` | exit 0 (node built-ins stubbed in shims.d.ts; noImplicitAny off) |
| Prototype regression (24 scripts) | /tmp/runreg.sh | no new failures; only the known wrong expectation t23 UI6 (test bug). The `hardfail_lines` counter is a crude grep that also matches "FAILS 0" |

Defects found by these tests and fixed: sentence splitting broke question lists; setup lines were not merged into the following task; "unsupported" decision was assigned to teacher-led stages without a gap; whole-class default made Match & Build unmatchable; `cc_validate_lesson` array concatenation error and `save_lesson` ambiguous variable (SQL).
Not tested: any real LLM, Supabase hosted project, real devices/realtime, planner UI (does not exist), launching lesson stages in a live session, full React build (npm unavailable).
Phase status: registry, pipeline, audit/simulation, persistence = implemented and tested at the level above. UI, edge function/provider, live-session launch/execution tracking = NOT done.
