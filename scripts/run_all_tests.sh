#!/usr/bin/env bash
# Runs every test that works offline. Requires: node 22, tsx, PostgreSQL 16, playwright (NODE_PATH).
set -u
cd "$(dirname "$0")/.."
export NODE_PATH=${NODE_PATH:-/opt/npm-tools/node_modules}
echo "== DB tests";        bash supabase/run_db_tests.sh
echo "== Engine tests";    tsx --test tests-ts/engine.test.ts
echo "== AI Lesson Planner tests"; tsx --test tests-ts/planner/registry.test.ts tests-ts/planner/pipeline.test.ts
echo "== Offline typecheck"; tsc -p tests-ts/typecheck/tsconfig.json
echo "== Prototype regression"
( cd reference/prototype && for t in r_smoke r_smoke2 r_t3 r_t4 t5 t6 t7 t9 t10 t13 t14 t15 t16 t17 t18 t19 t20 t21 t22 t23 t12 t8; do echo "-- $t"; timeout 560 node $t.js 2>&1 | grep -v "fonts.google\|agent-proxy" | tail -4; done )
