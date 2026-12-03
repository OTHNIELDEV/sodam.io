-- =============================================================================
-- 테이블 권한을 마이그레이션에 명시
--   지금까지는 Supabase 프로젝트 생성 시의 기본 권한(default privileges)에 기대고 있었다.
--   새로 만든 데이터베이스(테스트 브랜치 · 재구축 · 복구)에는 그 기본 권한이 없어
--   authenticated 가 모든 테이블에서 permission denied 를 받는 문제가 웹 테스트 브랜치에서 드러났다.
--   운영 DB(sodam.io)에 현재 걸려 있는 권한을 그대로 옮겨 적었으므로 운영에서는 아무것도 바뀌지 않는다.
--   실제 행 단위 접근은 여전히 RLS 가 결정한다 (권한은 '테이블에 닿을 수 있는가'만 정함).
--   TRUNCATE·REFERENCES·TRIGGER 는 API 로 쓰지 않으므로 새 환경에는 주지 않는다.
-- =============================================================================

-- anon
grant delete, insert, select, update on
  public.blocks,
  public.consents,
  public.conversations,
  public.item_balances,
  public.ledger_entries,
  public.likes,
  public.markets,
  public.message_translations,
  public.profiles,
  public.purchases,
  public.reports,
  public.sanctions,
  public.subscriptions,
  public.translation_usage,
  public.users,
  public.verifications
  to anon;
grant delete, insert, select on
  public.daily_picks,
  public.matches,
  public.messages,
  public.photos
  to anon;
grant delete, insert, update on
  public.waitlist
  to anon;

-- authenticated
grant delete, insert, select, update on
  public.blocks,
  public.consents,
  public.conversations,
  public.item_balances,
  public.ledger_entries,
  public.likes,
  public.markets,
  public.message_translations,
  public.profiles,
  public.purchases,
  public.reports,
  public.sanctions,
  public.subscriptions,
  public.translation_usage,
  public.users,
  public.verifications
  to authenticated;
grant delete, insert, select on
  public.daily_picks,
  public.matches,
  public.messages,
  public.photos
  to authenticated;
grant delete, insert, update on
  public.waitlist
  to authenticated;
grant select on
  public.bio_edit_usage,
  public.profile_bio_translations
  to authenticated;

-- service_role (Edge Functions)
grant select, insert, update, delete on
  public.bio_edit_usage,
  public.blocks,
  public.consents,
  public.conversations,
  public.daily_picks,
  public.item_balances,
  public.ledger_entries,
  public.likes,
  public.markets,
  public.matches,
  public.message_translations,
  public.messages,
  public.moderation_queue,
  public.photos,
  public.profile_bio_translations,
  public.profiles,
  public.purchases,
  public.reports,
  public.sanctions,
  public.subscriptions,
  public.translation_usage,
  public.users,
  public.verifications,
  public.waitlist
  to service_role;

-- 열 단위 수정 권한 (테이블 단위 update 는 없는 표)
grant update (seen_at) on public.daily_picks to authenticated;
grant update (closed_at) on public.matches to authenticated;
grant update (read_at) on public.messages to authenticated;
grant update (position, is_private) on public.photos to authenticated;

-- identity 시퀀스
grant usage on sequence public.consents_id_seq, public.ledger_entries_id_seq to anon, authenticated, service_role;

-- 함수: authenticated·anon 실행 권한은 각 마이그레이션이 이미 명시한다. service_role(Edge Functions)만 채운다.
grant execute on all functions in schema public to service_role;
