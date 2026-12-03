-- 로컬 개발용 시드. 운영 DB 에는 적용되지 않는다.
-- 1차 시장 활성 상태 확인용 (마이그레이션이 KR·VN 을 이미 활성화)
select code, enabled from public.markets order by code;
