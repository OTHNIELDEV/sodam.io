#!/usr/bin/env bash
# 로컬 Postgres(+pgvector)에 임시 DB를 만들어 마이그레이션 → RLS 스모크 테스트를 실행한다.
# 사용: bash supabase/tests/run.sh   (PGHOST/PGUSER 등 표준 libpq 환경변수 사용)
set -euo pipefail
cd "$(dirname "$0")/.."
DB="sodam_test_$$"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X)
createdb "$DB"
trap 'dropdb --if-exists "$DB"' EXIT
"${PSQL[@]}" -d "$DB" -f tests/_supabase_stub.sql
for f in migrations/*.sql; do "${PSQL[@]}" -d "$DB" -f "$f"; done
"${PSQL[@]}" -d "$DB" -f tests/rls_smoke.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /  /'
