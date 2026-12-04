-- =============================================================================
-- 1) 대화 상대가 이용 제한(정지·영구정지)되면
--    · 상대에게 '이용 제한된 계정' 안내 + 안전 안내를 보여 준다. 이유(미성년 등)는 알리지 않는다
--    · 제한된 사람에게는 더 이상 메시지를 보낼 수 없다 (지금까지는 보낼 수 있었고, 받는 쪽만 못 봤다)
--    · 해제되면 안내는 사라지고 대화가 다시 열린다 (상태로 판단, 따로 남기는 메시지 없음)
-- 2) 정지 처리 마무리 + 개인정보 보관 기간
--    · 운영자가 본인인증 결과를 다시 확인한 뒤: 해제(reinstated) 또는 미성년 확정(영구정지 permanent_ban)
--    · 미성년 확정 시 30일 보관 후 사진·대화·프로필을 자동 삭제 (수사 협조 요청 대비 기간)
--      수사기관 보존 요청이 오면 account_purges.legal_hold_until 로 삭제를 미룬다
--    · 남기는 것: users 행(상태 banned) · 본인인증 중복 차단 해시(재가입 차단) · 제재 이력 · 신고 증거(reports.snapshot)
-- =============================================================================

alter type public.sanction_type add value if not exists 'reinstated';

-- ---------------------------------------------------------------- 1) 대화 상대 제한
-- 내 매치 상대 중 이용 제한된 사람. 닉네임은 이미 대화하던 상대에게만 (프로필 열람 권한이 사라지므로)
create or replace function public.restricted_partners()
returns table (user_id uuid, nickname text)
language sql stable security definer set search_path = '' as $$
  select o.id, p.nickname
  from public.matches m
  cross join lateral (
    select case when m.user_a = (select auth.uid()) then m.user_b else m.user_a end as id
  ) x
  join public.users o on o.id = x.id
  left join public.profiles p on p.user_id = o.id
  where (select auth.uid()) in (m.user_a, m.user_b)
    and o.status in ('suspended', 'banned')
    and public.is_verified_active((select auth.uid()));
$$;
revoke execute on function public.restricted_partners() from public, anon;
grant execute on function public.restricted_partners() to authenticated;

-- 송신 조건에 '상대가 이용 가능한 상태' 추가
create or replace function public.can_send_in_conversation(cid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversations c
    join public.matches m on m.id = c.match_id
    where c.id = cid
      and (select auth.uid()) in (m.user_a, m.user_b)
      and m.closed_at is null
      and not public.is_blocked_between(m.user_a, m.user_b)
      and public.is_verified_active((select auth.uid()))
      and public.is_verified_active(case when m.user_a = (select auth.uid()) then m.user_b else m.user_a end)
  );
$$;

-- ---------------------------------------------------------------- 2) 정지 마무리 · 보관 기간
create table if not exists public.account_purges (
  user_id          uuid primary key references public.users (id) on delete cascade,
  reason           text not null,
  purge_after      timestamptz not null,
  legal_hold_until timestamptz,          -- 수사기관 보존 요청 시 운영자가 설정 (대시보드 SQL)
  purged_at        timestamptz,
  created_at       timestamptz not null default now()
);
alter table public.account_purges enable row level security;  -- 정책 없음: 클라이언트 접근 불가
comment on table public.account_purges is '미성년 확정 등으로 영구정지된 계정의 개인정보 삭제 예정일. 30일 보관 후 purge_restricted_accounts 가 지운다';

-- 본인인증 재확인 대기 중인 정지 계정 (운영자 전용)
create or replace function public.admin_suspended_accounts()
returns table (
  user_id uuid, nickname text, birth_year smallint, gender public.gender, country text,
  suspended_at timestamptz, sanction_reason text,
  verification_method public.verification_method, verified_at timestamptz, rejected_photos int
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query
  select u.id, p.nickname, p.birth_year, p.gender, coalesce(p.country, u.country)::text,
         s.created_at, s.reason,
         v.method, v.verified_at,
         (select count(*)::int from public.photos ph where ph.user_id = u.id and ph.moderation_status = 'rejected')
  from public.users u
  left join public.profiles p on p.user_id = u.id
  cross join lateral (
    select s.created_at, s.reason from public.sanctions s
    where s.user_id = u.id and s.type = 'suspend_pending_review'
    order by s.created_at desc limit 1
  ) s
  left join lateral (
    select v.method, v.verified_at from public.verifications v
    where v.user_id = u.id and v.result = 'passed'
    order by v.verified_at desc nulls last limit 1
  ) v on true
  where u.status = 'suspended'
  order by s.created_at;
end $$;
revoke execute on function public.admin_suspended_accounts() from public, anon;
grant execute on function public.admin_suspended_accounts() to authenticated;

-- 본인인증 재확인 결과: false = 성인 확인 → 해제 / true = 미성년 확정 → 영구정지 + 30일 뒤 삭제 예약
create or replace function public.admin_resolve_suspension(
  p_user uuid, p_confirm_underage boolean, p_note text default null
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  perform 1 from public.users where id = p_user and status = 'suspended' for update;
  if not found then
    raise exception 'user is not suspended' using errcode = 'P0002';
  end if;

  if p_confirm_underage then
    update public.users set status = 'banned' where id = p_user;
    insert into public.sanctions (user_id, type, reason, issued_by)
    values (p_user, 'permanent_ban', 'underage_confirmed' || coalesce(': ' || v_note, ''), (select auth.uid()));
    insert into public.account_purges (user_id, reason, purge_after)
    values (p_user, 'underage_confirmed', now() + interval '30 days')
    on conflict (user_id) do nothing;
  else
    update public.users set status = 'active' where id = p_user;
    insert into public.sanctions (user_id, type, reason, issued_by)
    values (p_user, 'reinstated', 'identity_rechecked' || coalesce(': ' || v_note, ''), (select auth.uid()));
  end if;
end $$;
revoke execute on function public.admin_resolve_suspension(uuid, boolean, text) from public, anon;
grant execute on function public.admin_resolve_suspension(uuid, boolean, text) to authenticated;

-- 보관 기간이 끝난 계정의 사진·대화·프로필 삭제. 지운 계정 수를 돌려준다
--   파일(R2/Storage)은 행이 사라진 뒤 다음 media-cleanup(매일 04:00 KST)이 지운다
create or replace function public.purge_restricted_accounts()
returns int language plpgsql security definer set search_path = '' as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select ap.user_id from public.account_purges ap
    join public.users u on u.id = ap.user_id
    where ap.purged_at is null
      and ap.purge_after <= now()
      and (ap.legal_hold_until is null or ap.legal_hold_until <= now())
      and u.status = 'banned'               -- 그 사이 해제된 계정은 지우지 않는다
    for update of ap skip locked
  loop
    delete from public.photos   where user_id = r.user_id;        -- 검수 대기열 행도 함께 삭제(cascade)
    delete from public.messages where sender_id = r.user_id;      -- 번역·안전 판정도 cascade
    delete from public.profiles where user_id = r.user_id;        -- 소개 번역도 cascade
    update public.verifications set provider_ref = null where user_id = r.user_id;  -- 중복 차단 해시만 남김
    update public.account_purges set purged_at = now() where user_id = r.user_id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.purge_restricted_accounts() from public, anon, authenticated;

-- 매일 03:30 KST (= 18:30 UTC): media-cleanup(04:00 KST) 전에 행을 지워 같은 밤에 파일까지 정리
do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('sodam-account-purge', '30 18 * * *', 'select public.purge_restricted_accounts();');
  end if;
end $$;
