#!/usr/bin/env bash
# 로컬 Postgres(+pgvector)에 임시 DB를 만들어 검사한다.
#   1) 마이그레이션 → RLS 스모크 테스트
#   2) 마이그레이션 → seed.sql → 시드 검사 (GoTrue·Vault·pg_net 스텁 사용)
# 사용: bash supabase/tests/run.sh   (PGHOST/PGUSER 등 표준 libpq 환경변수 사용)
set -euo pipefail
cd "$(dirname "$0")/.."
DB="sodam_test_$$"
SEED_DB="sodam_seed_$$"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X)
trap 'dropdb --if-exists "$DB"; dropdb --if-exists "$SEED_DB"; dropdb --if-exists "sodam_pricing_$$"' EXIT
filter() { sed 's/^psql:[^ ]* NOTICE:  /  /'; }

createdb "$DB"
"${PSQL[@]}" -d "$DB" -f tests/_supabase_stub.sql
for f in migrations/*.sql; do "${PSQL[@]}" -d "$DB" -f "$f"; done
"${PSQL[@]}" -d "$DB" -f tests/rls_smoke.sql 2>&1 | filter
# 요금 정책 A·B·C 는 깨끗한 DB 에서 따로 (가격 버전·배정 규칙을 바꾸므로)
PRICING_DB="sodam_pricing_$$"
createdb "$PRICING_DB"
"${PSQL[@]}" -d "$PRICING_DB" -f tests/_supabase_stub.sql
for f in migrations/*.sql; do "${PSQL[@]}" -d "$PRICING_DB" -f "$f"; done
"${PSQL[@]}" -d "$PRICING_DB" -f tests/pricing_smoke.sql 2>&1 | filter

createdb "$SEED_DB"
"${PSQL[@]}" -d "$SEED_DB" -f tests/_supabase_stub.sql -f tests/_seed_stub.sql
for f in migrations/*.sql; do "${PSQL[@]}" -d "$SEED_DB" -f "$f"; done
"${PSQL[@]}" -d "$SEED_DB" -f seed.sql 2>&1 | filter
"${PSQL[@]}" -d "$SEED_DB" -f tests/seed_check.sql 2>&1 | filter
# 시드 사진 행이 가리키는 파일이 seed-media 에 모두 있는지
missing=0
while read -r key; do
  [ -f "seed-media/$key" ] || { echo "FAIL: seed photo file missing: seed-media/$key"; missing=1; }
done < <("${PSQL[@]}" -d "$SEED_DB" -Atc "select r2_key from public.photos order by r2_key")
[ "$missing" = 0 ] && echo "ok: every seed photo row has a file in seed-media" || exit 1
