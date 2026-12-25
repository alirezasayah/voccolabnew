# 14 Bolt.new handoff for the planner

Keep as is: `src/planner/*` (pure TypeScript, no deps beyond node built-ins used by registry.ts for file read/hash), registry generator, tests, migration 0007 + test.
To do in Bolt: (1) planner UI per doc 11; (2) edge function per doc 12; (3) a real LLM `LessonProvider` (server side) + tests against it; (4) have `registry.ts` load JSON via import in the browser (it uses fs now); (5) multi-activity server sessions to launch lesson stages; (6) builders for infogap, roleplay, domino, sbuild, sortit content.
Run: `bash scripts/run_all_tests.sh` or `tsx --test tests/planner/*.test.ts`. Regenerate registry after changing prototype capabilities: `NODE_PATH=... node scripts/gen_registry.cjs`.
Do not rewrite: the registry-from-code approach, the hard-constraints-before-ranking matcher, the no-invented-content rule, the honest audit status.
