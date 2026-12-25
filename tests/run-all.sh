#!/usr/bin/env bash
# Runs every end-to-end suite. Needs Playwright + Chromium (npm i -D playwright && npx playwright install chromium).
set -u
cd "$(dirname "$0")/.."
node build/make-index.cjs >/dev/null
rc=0
for t in e2e.cjs:directed e2e.cjs:broadcast e2e-formats.cjs e2e-board.cjs e2e-resilience.cjs e2e-control-center.cjs e2e-matchbuild.cjs e2e-teacher-key.cjs e2e-supabase-adapter.cjs e2e-hosted.cjs e2e-avatar.cjs e2e-brand.cjs e2e-gamify.cjs e2e-student-cursor.cjs e2e-live-classroom.cjs e2e-reliability.cjs e2e-config-integrity.cjs e2e-state.cjs e2e-ranking.cjs e2e-participation.cjs e2e-trios.cjs e2e-rptimer.cjs e2e-sound.cjs e2e-integration.cjs; do
  f="${t%%:*}"; a="${t#*:}"; [ "$a" = "$t" ] && a=""
  echo "=== $f $a"; env CC_AVATAR_PROMPT="$([ "$f" = e2e-avatar.cjs ] || [ "$f" = e2e-brand.cjs ] || [ "$f" = e2e-gamify.cjs ] || [ "$f" = e2e-student-cursor.cjs ] || [ "$f" = e2e-live-classroom.cjs ] && echo 1 || echo 0)" node "tests/$f" $a 2>&1 | grep -E "^(PASS|FAIL|CRASH|FAILS)" ; [ "${PIPESTATUS[0]}" = "0" ] || rc=1
done
[ $rc = 0 ] && echo "ALL SUITES PASSED" || echo "SOME SUITES FAILED"
exit $rc
