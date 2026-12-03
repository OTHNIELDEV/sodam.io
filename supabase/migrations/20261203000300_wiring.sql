-- =============================================================================
-- 운영 연결 (원격 Supabase 전용 기능은 존재할 때만 동작 — 로컬 순수 Postgres 테스트에서는 건너뜀)
--   1) messages INSERT(text) → pg_net 으로 translate-message Edge Function 호출
--      URL·공유 비밀은 코드에 두지 않고 Supabase Vault 에서 읽는다:
--        vault 'sodam_project_url'        = https://<ref>.supabase.co
--        vault 'sodam_db_webhook_secret'  = Edge Function 시크릿 DB_WEBHOOK_SECRET 과 같은 값
--      둘 중 하나라도 없으면 아무것도 보내지 않는다(메시지 저장은 영향 없음).
--   2) pg_cron: 매일 05:00 KST(= 20:00 UTC) 오늘의 추천 생성
-- =============================================================================

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;  -- 함수는 net 스키마에 생성됨
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
  end if;
end $$;

create or replace function public.dispatch_translate_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_url    text;
  v_secret text;
begin
  if to_regclass('vault.decrypted_secrets') is null or to_regnamespace('net') is null then
    return new;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'sodam_project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'sodam_db_webhook_secret';
  if v_url is null or v_secret is null then
    return new;
  end if;

  -- 비동기 요청: 응답을 기다리지 않으므로 메시지 INSERT 지연에 영향 없음
  perform net.http_post(
    url     := v_url || '/functions/v1/translate-message',
    body    := jsonb_build_object('type', 'INSERT', 'table', 'messages', 'schema', 'public', 'record', to_jsonb(new)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    timeout_milliseconds := 10000
  );
  return new;
end $$;
revoke execute on function public.dispatch_translate_message() from public, anon, authenticated;

create trigger messages_dispatch_translate after insert on public.messages
  for each row when (new.type = 'text')
  execute function public.dispatch_translate_message();

do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('sodam-daily-picks', '0 20 * * *', 'select public.generate_daily_picks();');
  end if;
end $$;
