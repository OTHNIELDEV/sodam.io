-- =============================================================================
-- 1) 운영 알림: 우선순위 1 검수 건(미성년 의심 사진 · 미성년/사기/성적 신고)이 들어오면 바로 Slack 으로
--    · 웹훅 주소는 코드에 두지 않는다: Vault 'sodam_ops_alert_webhook_url' (Slack Incoming Webhook URL)
--      없으면 아무것도 보내지 않는다(대기열 저장은 영향 없음)
--    · 개인정보는 보내지 않는다: 종류·라벨·AI 요약·대기열 ID 앞 8자리만. 사진·닉네임은 검수 화면에서 본다
--    · 처리 기준(1시간)을 넘기면 10분마다 확인해 한 번 더 알린다
-- 2) 미성년 확인 시 계정 처리: 운영자가 '반려 + 계정 정지'를 고르면
--    사진 반려(사유 'policy') + users.status 'suspended' + 제재 이력(suspend_pending_review)
--    정지는 운영자가 본인인증 결과를 다시 확인할 때까지 유지 (기간 없음)
-- =============================================================================

alter type public.sanction_type add value if not exists 'suspend_pending_review';

alter table public.moderation_queue
  add column if not exists alerted_at   timestamptz,
  add column if not exists escalated_at timestamptz;

-- Slack 으로 한 줄 보내기. 보냈으면 true
create or replace function public.send_ops_alert(p_text text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
begin
  if to_regclass('vault.decrypted_secrets') is null or to_regnamespace('net') is null then
    return false;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'sodam_ops_alert_webhook_url';
  if v_url is null then
    return false;
  end if;
  perform net.http_post(
    url     := v_url,
    body    := jsonb_build_object('text', p_text),
    headers := jsonb_build_object('Content-Type', 'application/json'),
    timeout_milliseconds := 10000
  );
  return true;
end $$;
revoke execute on function public.send_ops_alert(text) from public, anon, authenticated;

create or replace function public.alert_urgent_moderation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_kind   text;
  v_reason text;
begin
  if new.priority <> 1 or new.status = 'resolved' then
    return new;
  end if;
  if new.source = 'auto_photo' then
    v_kind := '사진 AI 검수';
  elsif new.source = 'report' then
    select r.reason::text into v_reason from public.reports r where r.id = new.report_id;
    v_kind := '신고(' || coalesce(v_reason, '?') || ')';
  else
    v_kind := '메시지 AI 검수';
  end if;
  if public.send_ops_alert(
       '[SODAM] 긴급 검수 P1 — ' || v_kind || ' 1건, 1시간 안에 처리해 주세요'
       || case when cardinality(new.labels) > 0 then E'\n라벨: ' || array_to_string(new.labels, ', ') else '' end
       || case when new.ai_summary is not null then E'\nAI: ' || left(new.ai_summary, 200) else '' end
       || E'\n대기열: ' || left(new.id::text, 8)) then
    new.alerted_at := now();
  end if;
  return new;
end $$;
revoke execute on function public.alert_urgent_moderation() from public, anon, authenticated;

drop trigger if exists moderation_queue_alert_urgent on public.moderation_queue;
create trigger moderation_queue_alert_urgent before insert on public.moderation_queue
  for each row execute function public.alert_urgent_moderation();

-- 기준(1시간) 넘긴 P1 을 모아 한 번 더 알림. 같은 건은 한 번만. 보낸 건수를 돌려준다
create or replace function public.escalate_overdue_moderation()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
  v_oldest timestamptz;
begin
  select array_agg(q.id), min(q.created_at) into v_ids, v_oldest
  from public.moderation_queue q
  where q.priority = 1 and q.status <> 'resolved' and q.escalated_at is null
    and q.created_at < now() - interval '1 hour';
  if v_ids is null then
    return 0;
  end if;
  if not public.send_ops_alert(
       '[SODAM] 처리 기준 초과 — 긴급(P1) 검수 ' || cardinality(v_ids) || '건이 1시간을 넘겼습니다 (가장 오래된 건 '
       || floor(extract(epoch from now() - v_oldest) / 60)::int || '분 대기)') then
    return 0;
  end if;
  update public.moderation_queue set escalated_at = now() where id = any (v_ids);
  return cardinality(v_ids);
end $$;
revoke execute on function public.escalate_overdue_moderation() from public, anon, authenticated;

do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('sodam-moderation-escalation', '*/10 * * * *', 'select public.escalate_overdue_moderation();');
  end if;
end $$;

-- 운영자 결정에 '계정 정지' 추가 (인자가 바뀌므로 옛 함수는 지운다)
drop function if exists public.admin_decide_photo(uuid, boolean, text);
create or replace function public.admin_decide_photo(
  p_queue_id uuid, p_approve boolean, p_reason text default null, p_suspend_user boolean default false
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_photo uuid;
  v_user  uuid;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  select q.photo_id, p.user_id into v_photo, v_user
  from public.moderation_queue q
  join public.photos p on p.id = q.photo_id
  where q.id = p_queue_id and q.source = 'auto_photo' and q.status <> 'resolved'
  for update of q;
  if v_photo is null then
    raise exception 'queue item not found or already resolved' using errcode = 'P0002';
  end if;
  if p_approve and p_suspend_user then
    raise exception 'cannot approve and suspend' using errcode = '22023';
  end if;
  if p_suspend_user then
    p_reason := 'policy';  -- 미성년 확인은 구체 사유를 알리지 않는다
  end if;
  if not p_approve and p_reason is null then
    raise exception 'rejection reason required' using errcode = '22023';
  end if;

  update public.photos
     set moderation_status = case when p_approve then 'approved' else 'rejected' end::public.moderation_status,
         rejection_reason  = case when p_approve then null else p_reason end
   where id = v_photo;
  update public.moderation_queue
     set status = 'resolved', resolved_by = (select auth.uid()), resolved_at = now()
   where id = p_queue_id;

  if p_suspend_user then
    update public.users set status = 'suspended' where id = v_user and status = 'active';
    insert into public.sanctions (user_id, type, reason, issued_by)
    values (v_user, 'suspend_pending_review', 'underage_suspected_photo', (select auth.uid()));
  end if;
end $$;
revoke execute on function public.admin_decide_photo(uuid, boolean, text, boolean) from public, anon;
grant execute on function public.admin_decide_photo(uuid, boolean, text, boolean) to authenticated;
