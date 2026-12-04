-- =============================================================================
-- 사진 AI 1차 검수
--   photos INSERT → pg_net 으로 photo-moderate Edge Function 호출 → Claude 이미지 판독
--     · 문제없음      → photos.moderation_status = 'approved' (바로 추천 카드에 노출)
--     · 명백한 위반    → 'rejected' (노출·성적·폭력·혐오·연락처 노출) + 감사용 대기열 기록(resolved)
--     · 애매함/민감    → 'pending' 유지 + moderation_queue(source 'auto_photo') 로 운영자에게
--   미성년 의심·타인 사진 의심은 AI 가 자동 반려하지 않고 항상 사람이 본다.
--   URL·공유 비밀은 번역 호출과 같은 Vault 값을 쓰고, 없으면 아무것도 보내지 않는다(사진 등록은 영향 없음).
--   호출이 실패해 판정 없이 남은 사진은 15분마다 다시 보낸다.
-- =============================================================================

-- 사진 판정 라벨 (메시지용 safety_flags 와 따로 둔다)
alter table public.moderation_queue
  add column if not exists labels text[] not null default '{}';

-- 같은 사진이 대기열에 두 번 들어가지 않게
create unique index if not exists moderation_queue_photo_once
  on public.moderation_queue (photo_id) where photo_id is not null;

-- 아직 AI 판정을 받지 않은 사진: pending 이고 대기열에도 없는 것 (10분 넘게 지난 것만 — 방금 올린 사진은 트리거가 처리 중)
create or replace function public.photos_awaiting_ai_review(p_limit int default 20)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id
  from public.photos p
  where p.moderation_status = 'pending'
    and p.created_at < now() - interval '10 minutes'
    and not exists (select 1 from public.moderation_queue q where q.photo_id = p.id)
  order by p.created_at
  limit greatest(1, least(p_limit, 100));
$$;
revoke execute on function public.photos_awaiting_ai_review(int) from public, anon, authenticated;
grant execute on function public.photos_awaiting_ai_review(int) to service_role;

create or replace function public.post_photo_moderate(p_body jsonb)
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
    url     := v_url || '/functions/v1/photo-moderate',
    body    := p_body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    timeout_milliseconds := 60000
  );
end $$;
revoke execute on function public.post_photo_moderate(jsonb) from public, anon, authenticated;

create or replace function public.dispatch_photo_moderation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.post_photo_moderate(jsonb_build_object('photo_id', new.id));
  return new;
end $$;
revoke execute on function public.dispatch_photo_moderation() from public, anon, authenticated;

drop trigger if exists photos_dispatch_moderation on public.photos;
create trigger photos_dispatch_moderation after insert on public.photos
  for each row when (new.moderation_status = 'pending')
  execute function public.dispatch_photo_moderation();

-- 15분마다: 판정 없이 남은 사진 다시 보내기
do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('sodam-photo-moderation-sweep', '*/15 * * * *',
      $cmd$select public.post_photo_moderate('{"sweep": true}'::jsonb);$cmd$);
  end if;
end $$;
