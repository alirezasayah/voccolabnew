#!/usr/bin/env bash
# Applies the stub + all migrations to a throw-away database and runs the SQL tests. Needs a local Postgres 15+.
# Usage: PGHOST=... PGUSER=postgres ./supabase/run_db_tests.sh
set -euo pipefail
cd "$(dirname "$0")"
DB=cc_test_$$
PSQL="psql -v ON_ERROR_STOP=1 -q -X"
createdb "$DB"; trap 'dropdb --if-exists "$DB" >/dev/null 2>&1' EXIT
COMPAT=${COMPAT:-tests/00_supabase_stub.sql}   # set COMPAT=compat/plain_postgres.sql to test the real plain-PostgreSQL layer
$PSQL -d "$DB" -f "$COMPAT"
for f in migrations/*.sql; do echo "-- applying $f"; $PSQL -d "$DB" -f "$f"; done
for f in tests/[1-9]*.sql; do echo "-- running $f"; $PSQL -d "$DB" -f "$f"; done
echo "DB TESTS COMPLETE"
