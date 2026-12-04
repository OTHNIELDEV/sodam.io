-- =============================================================================
-- 주인 없는 미디어 파일 정리 (하루 1번)
--   media-upload-url 로 URL 만 받고 photos/messages 행을 만들지 않았거나, 사진·계정을 지워
--   행이 사라진 파일은 R2(운영) / Storage 'media'(로컬·브랜치)에 남는다.
--   media-cleanup Edge Function 이 24시간 넘은 파일 중 아래 함수가 '참조 없음'이라 답한 것만 지운다.
--   신고 증거(reports.snapshot 의 메시지 media_key)는 원본 메시지가 사라져도 지우지 않는다.
-- =============================================================================

create or replace function public.referenced_media_keys(p_keys text[])
returns setof text language sql stable security definer set search_path = '' as $$
  select k
  from unnest(p_keys) as k
  where exists (select 1 from public.photos p where p.r2_key = k)
     or exists (select 1 from public.messages m where m.media_key = k)
     or exists (
       select 1
       from public.reports r, jsonb_array_elements(coalesce(r.snapshot -> 'messages', '[]'::jsonb)) as msg
       where msg ->> 'media_key' = k
     );
$$;
revoke execute on function public.referenced_media_keys(text[]) from public, anon, authenticated;
grant execute on function public.referenced_media_keys(text[]) to service_role;

-- pg_cron → media-cleanup 호출. URL·공유 비밀은 번역 호출과 같은 Vault 값을 쓰고, 없으면 아무것도 보내지 않는다.
create or replace function public.dispatch_media_cleanup()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_url    text;
  v_secret text;
begin
  if to_regclass('vault.decrypted_secrets') is null or to_regnamespace('net') is null then
    return;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'sodam_project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'sodam_db_webhook_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_post(
    url     := v_url || '/functions/v1/media-cleanup',
    body    := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    timeout_milliseconds := 60000
  );
end $$;
revoke execute on function public.dispatch_media_cleanup() from public, anon, authenticated;

-- 매일 04:00 KST (= 19:00 UTC), 오늘의 추천 생성(05:00 KST) 한 시간 전
do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('sodam-media-cleanup', '0 19 * * *', 'select public.dispatch_media_cleanup();');
  end if;
end $$;
