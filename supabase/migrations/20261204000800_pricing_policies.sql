-- =============================================================================
-- 요금 정책 세 가지를 함께 운영 (관리자: 앱 '나' 탭 → 요금 정책)
--   A 소담 기본형   : 구독 중심, 대화 무과금 (지금까지의 동작 그대로)
--   B 데이톡 개선형 : 재화 '담'. 먼저 다가간 사람(개시자)이 상대 답장 1턴마다 차감,
--                     매칭 후 무료 구간 · 대화방별 하루/누적 상한 · 무응답 예약 반환
--   C 데이톡 동일형 : 핀 충전. 남성(설정값)이 보내는 메시지마다 차감, 여성(설정값)은 무료 + 포인트 적립
--                     법무·스토어 두 승인 전에는 배정 비율 0% 에서 움직일 수 없음. 포인트 환전 기능은 없음
--
-- 운영 원칙
--   · 정책 값은 버전으로만 바꾼다(pricing_policy_versions). 만든 사람과 다른 운영자가 승인해야 적용
--   · 사용자에게 불리한 변경(가격 인상·무료 축소)은 적용 시각이 승인 시점 7일 뒤 이후여야 함 (사전 고지)
--   · 사용자는 본인인증 시 시장별 비율에 따라 정책 하나에 고정된다(user_pricing_policies)
--   · 대화방은 만들어질 때의 정책·버전을 끝까지 유지한다(conversations.policy, policy_version_id)
--   · C 사용자는 C 사용자끼리만 추천·좋아요·매칭 (성별 과금이 다른 정책과 한 방에 섞이지 않게)
--   · A·B 과금 함수는 성별을 참조하지 않는다 (테스트로 고정). 성별 판단은 C 전용 함수 하나에만 있다
-- =============================================================================

-- ---------------------------------------------------------------- 원장 아이템 확장
--   dam   : 정책 B 재화
--   pin   : 정책 C 재화 (지불 성별이 쓴다)
--   point : 정책 C 적립 (받는 성별). 환전 경로 없음 — 이용자 간 금전 보상 금지
alter table public.ledger_entries drop constraint if exists ledger_entries_item_check;
alter table public.ledger_entries add constraint ledger_entries_item_check
  check (item in ('opener', 'boost', 'dam', 'pin', 'point'));

-- ---------------------------------------------------------------- 정책 버전
create table public.pricing_policy_versions (
  id           bigint generated always as identity primary key,
  policy       char(1) not null check (policy in ('A', 'B', 'C')),
  version      int not null check (version > 0),
  params       jsonb not null,
  status       text not null default 'draft' check (status in ('draft', 'scheduled', 'rejected')),
  note         text check (char_length(note) <= 500),
  created_by   uuid references public.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  approved_by  uuid references public.users (id) on delete set null,
  approved_at  timestamptz,
  effective_at timestamptz,
  unique (policy, version),
  check ((status = 'scheduled') = (approved_at is not null and effective_at is not null))
);
comment on table public.pricing_policy_versions is
  '요금 정책 값의 버전. scheduled 이고 effective_at 이 지난 것 중 가장 늦은 것이 현재 값. 수정 없이 새 버전으로만 바꾼다';

-- 승인된 버전은 고칠 수 없다 (초안 → 승인/반려 전환만 허용)
create or replace function public.pricing_versions_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'pricing versions are kept forever' using errcode = '42501';
  end if;
  if old.status <> 'draft' then
    raise exception 'only drafts can change' using errcode = '42501';
  end if;
  if new.params is distinct from old.params or new.policy is distinct from old.policy
     or new.version is distinct from old.version or new.created_by is distinct from old.created_by then
    raise exception 'draft content is fixed; create a new draft' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger pricing_versions_guard before update or delete on public.pricing_policy_versions
  for each row execute function public.pricing_versions_guard();

-- 출발값. 정책 C 의 [실측 필요] 값(message_cost, point_rate_pct)은 비워 두어 버전 1 은 그대로는 쓸 수 없다
insert into public.pricing_policy_versions (policy, version, params, status, note, approved_at, effective_at) values
  ('A', 1, '{"free_daily_picks":5,"paid_daily_picks":15,"free_daily_translations":30}',
   'scheduled', '기존 요금제 (plans.ts · 20261203000100_monetization.sql)', now(), '2026-12-03T00:00:00+09'),
  ('B', 1, '{"turn_cost":5,"daily_cap":60,"lifetime_cap":1000,"free_window_hours":24,"hold_release_hours":48,
             "opener_cost":50,"opener_refund_hours":72,"signup_bonus":300,"daily_reward":20,
             "daily_picks":5,"daily_translations":500}',
   'scheduled', '요금·운영 정책안 출발값 (docs/pricing-policy-plan.html)', now(), now()),
  ('C', 1, '{"message_cost":null,"point_rate_pct":null,"payer_genders":["male"],"earner_genders":["female"],
             "signup_bonus":0,"daily_picks":5,"daily_translations":30}',
   'draft', '데이톡 동일형. message_cost·point_rate_pct 는 실측 후 새 버전으로 입력', null, null);

-- 정책 값 검사. 잘못되면 22023
create or replace function public.validate_pricing_params(p_policy char, p jsonb)
returns void language plpgsql immutable set search_path = '' as $$
declare
  k text;
  v jsonb;
  keys text[];
  nullable text[] := '{}';
begin
  if jsonb_typeof(p) <> 'object' then
    raise exception 'params must be an object' using errcode = '22023';
  end if;
  keys := case p_policy
    when 'A' then array['free_daily_picks', 'paid_daily_picks', 'free_daily_translations']
    when 'B' then array['turn_cost', 'daily_cap', 'lifetime_cap', 'free_window_hours', 'hold_release_hours',
                        'opener_cost', 'opener_refund_hours', 'signup_bonus', 'daily_reward', 'daily_picks', 'daily_translations']
    when 'C' then array['message_cost', 'point_rate_pct', 'signup_bonus', 'daily_picks', 'daily_translations']
  end;
  if keys is null then
    raise exception 'unknown policy %', p_policy using errcode = '22023';
  end if;
  if p_policy = 'B' then nullable := array['daily_translations']; end if;
  if p_policy = 'C' then nullable := array['daily_translations']; end if;

  foreach k in array keys loop
    v := p -> k;
    if v is null or jsonb_typeof(v) = 'null' then
      if k = any (nullable) then continue; end if;
      raise exception '% is required', k using errcode = '22023', hint = 'missing:' || k;
    end if;
    if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric < 0 or (v #>> '{}')::numeric <> trunc((v #>> '{}')::numeric) then
      raise exception '% must be a whole number >= 0', k using errcode = '22023', hint = 'invalid:' || k;
    end if;
  end loop;

  if p_policy = 'A' and ((p->>'free_daily_picks')::int > (p->>'paid_daily_picks')::int) then
    raise exception 'free picks cannot exceed paid picks' using errcode = '22023', hint = 'invalid:free_daily_picks';
  end if;
  if p_policy = 'B' then
    if (p->>'turn_cost')::int < 1 then
      raise exception 'turn_cost must be at least 1' using errcode = '22023', hint = 'invalid:turn_cost';
    end if;
    if (p->>'daily_cap')::int < (p->>'turn_cost')::int or (p->>'lifetime_cap')::int < (p->>'daily_cap')::int then
      raise exception 'caps must satisfy turn_cost <= daily_cap <= lifetime_cap' using errcode = '22023', hint = 'invalid:daily_cap';
    end if;
    if (p->>'hold_release_hours')::int < 1 or (p->>'opener_refund_hours')::int < 1 then
      raise exception 'refund windows must be at least 1 hour' using errcode = '22023', hint = 'invalid:hold_release_hours';
    end if;
  end if;
  if p_policy = 'C' then
    if (p->>'message_cost')::int < 1 then
      raise exception 'message_cost must be at least 1' using errcode = '22023', hint = 'invalid:message_cost';
    end if;
    if (p->>'point_rate_pct')::int > 100 then
      raise exception 'point_rate_pct must be 0..100' using errcode = '22023', hint = 'invalid:point_rate_pct';
    end if;
    if jsonb_typeof(p->'payer_genders') <> 'array' or jsonb_typeof(p->'earner_genders') <> 'array' then
      raise exception 'payer_genders and earner_genders are required' using errcode = '22023', hint = 'missing:payer_genders';
    end if;
  end if;
end $$;

-- 사용자에게 불리한 변경인가 (가격·상한 인상, 무료·적립 축소) → 7일 사전 고지 대상
create or replace function public.pricing_change_is_unfavorable(p_policy char, p_old jsonb, p_new jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  up_bad   text[];
  down_bad text[];
  k text;
begin
  if p_old is null then return false; end if;
  up_bad := case p_policy
    when 'B' then array['turn_cost', 'daily_cap', 'lifetime_cap', 'opener_cost', 'hold_release_hours', 'opener_refund_hours']
    when 'C' then array['message_cost']
    else array[]::text[] end;
  down_bad := case p_policy
    when 'A' then array['free_daily_picks', 'paid_daily_picks', 'free_daily_translations']
    when 'B' then array['free_window_hours', 'signup_bonus', 'daily_reward', 'daily_picks', 'daily_translations']
    when 'C' then array['point_rate_pct', 'signup_bonus', 'daily_picks', 'daily_translations']
    else array[]::text[] end;
  foreach k in array up_bad loop
    if coalesce((p_new->>k)::numeric, 0) > coalesce((p_old->>k)::numeric, 0) then return true; end if;
  end loop;
  foreach k in array down_bad loop
    -- null(무제한) → 숫자 는 축소
    if (p_old->>k) is null and (p_new->>k) is not null then return true; end if;
    if (p_new->>k) is not null and (p_new->>k)::numeric < (p_old->>k)::numeric then return true; end if;
  end loop;
  if p_policy = 'C' and (p_new->'payer_genders' is distinct from p_old->'payer_genders'
                         or p_new->'earner_genders' is distinct from p_old->'earner_genders') then
    return true;
  end if;
  return false;
end $$;

-- 현재 적용 중인 버전
create or replace function public.pricing_active_version(p_policy char)
returns bigint language sql stable security definer set search_path = '' as $$
  select v.id from public.pricing_policy_versions v
  where v.policy = p_policy and v.status = 'scheduled' and v.effective_at <= now()
  order by v.effective_at desc, v.version desc
  limit 1;
$$;

create or replace function public.pricing_params(p_version_id bigint)
returns jsonb language sql stable security definer set search_path = '' as $$
  select v.params from public.pricing_policy_versions v where v.id = p_version_id;
$$;

-- ---------------------------------------------------------------- 정책 C 승인 관문 (법무 · 스토어)
create table public.pricing_policy_gates (
  policy      char(1) not null check (policy = 'C'),
  gate        text not null check (gate in ('legal', 'store')),
  approved_by uuid references public.users (id) on delete set null,
  approved_at timestamptz not null default now(),
  note        text not null check (char_length(note) between 1 and 500),
  primary key (policy, gate)
);

create or replace function public.pricing_gates_open(p_policy char)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_policy <> 'C' or (select count(*) from public.pricing_policy_gates g where g.policy = p_policy) = 2;
$$;

-- ---------------------------------------------------------------- 시장별 배정 비율
create table public.pricing_assignment_rules (
  market            char(2) primary key references public.markets (code),
  b_share           smallint not null default 0 check (b_share between 0 and 100),
  c_share           smallint not null default 0 check (c_share between 0 and 100),
  existing_opt_in_b boolean not null default false,   -- 기존 사용자가 스스로 B 로 옮길 수 있는가
  updated_by        uuid references public.users (id) on delete set null,
  updated_at        timestamptz not null default now(),
  check (b_share + c_share <= 100)
);
insert into public.pricing_assignment_rules (market) select code from public.markets;

create or replace function public.pricing_rules_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.c_share > 0 then
    if not public.pricing_gates_open('C') then
      raise exception 'policy C is locked until legal and store approvals' using errcode = 'P0423', hint = 'gates_closed';
    end if;
    if public.pricing_active_version('C') is null then
      raise exception 'policy C has no active version' using errcode = 'P0423', hint = 'no_active_version';
    end if;
  end if;
  if (new.b_share > 0 or new.existing_opt_in_b) and public.pricing_active_version('B') is null then
    raise exception 'policy B has no active version' using errcode = 'P0423', hint = 'no_active_version';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger pricing_rules_guard before insert or update on public.pricing_assignment_rules
  for each row execute function public.pricing_rules_guard();

-- ---------------------------------------------------------------- 사용자별 정책 (고정)
create table public.user_pricing_policies (
  user_id     uuid primary key references public.users (id) on delete cascade,
  policy      char(1) not null check (policy in ('A', 'B', 'C')),
  source      text not null check (source in ('legacy', 'auto', 'opt_in', 'admin')),
  assigned_at timestamptz not null default now()
);
create index user_pricing_policies_policy_idx on public.user_pricing_policies (policy);
-- 이미 가입한 사용자는 지금까지의 요금(A)에 둔다
insert into public.user_pricing_policies (user_id, policy, source)
select id, 'A', 'legacy' from public.users;

create or replace function public.pricing_policy_of(uid uuid)
returns char language sql stable security definer set search_path = '' as $$
  select coalesce((select p.policy from public.user_pricing_policies p where p.user_id = uid), 'A');
$$;

-- 추천·좋아요·매칭 풀: C 는 C 끼리, A·B 는 함께
create or replace function public.pricing_pool(uid uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case public.pricing_policy_of(uid) when 'C' then 'C' else 'AB' end;
$$;

-- 0..99 고정 구간. 같은 사람은 언제나 같은 구간이라 비율을 올려도 이미 배정된 사람은 바뀌지 않는다
create or replace function public.pricing_bucket(uid uuid)
returns int language sql immutable set search_path = '' as $$
  select ((('x' || substr(md5(uid::text || ':pricing'), 1, 8))::bit(32)::int & 2147483647) % 100)::int;
$$;

-- 본인인증이 끝나는 순간 한 번 배정
create or replace function public.assign_pricing_policy()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r public.pricing_assignment_rules;
  b int;
  v_policy char(1) := 'A';
begin
  if new.adult_verified_at is null
     or (tg_op = 'UPDATE' and old.adult_verified_at is not null)
     or exists (select 1 from public.user_pricing_policies where user_id = new.id) then
    return new;
  end if;
  select * into r from public.pricing_assignment_rules where market = new.country;
  if found then
    b := public.pricing_bucket(new.id);
    if b < r.c_share and public.pricing_gates_open('C') and public.pricing_active_version('C') is not null then
      v_policy := 'C';
    elsif b < r.c_share + r.b_share and public.pricing_active_version('B') is not null then
      v_policy := 'B';
    end if;
  end if;
  insert into public.user_pricing_policies (user_id, policy, source) values (new.id, v_policy, 'auto')
  on conflict (user_id) do nothing;
  return new;
end $$;
create trigger users_assign_pricing after insert or update of adult_verified_at on public.users
  for each row execute function public.assign_pricing_policy();

-- 기존 사용자의 선택: A ↔ B (시장 규칙이 허락할 때만). C 는 운영자 배정·자동 배정으로만
create or replace function public.choose_pricing_policy(p_policy char)
returns char language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  cur char(1);
begin
  if not public.is_verified_active(uid) then
    raise exception 'verified active users only' using errcode = '42501';
  end if;
  cur := public.pricing_policy_of(uid);
  if p_policy not in ('A', 'B') or cur = 'C' then
    raise exception 'only A and B can be chosen' using errcode = '42501';
  end if;
  if p_policy = cur then
    return cur;
  end if;
  if p_policy = 'B' and not exists (
    select 1 from public.pricing_assignment_rules r join public.users u on u.country = r.market
    where u.id = uid and r.existing_opt_in_b
  ) then
    raise exception 'policy B is not open for opt-in in this market' using errcode = '42501';
  end if;
  insert into public.user_pricing_policies (user_id, policy, source) values (uid, p_policy, 'opt_in')
  on conflict (user_id) do update set policy = excluded.policy, source = 'opt_in', assigned_at = now();
  return p_policy;
end $$;

-- ---------------------------------------------------------------- 대화방: 정책·버전·개시자 고정
alter table public.conversations
  add column if not exists policy            char(1) check (policy in ('A', 'B', 'C')),
  add column if not exists policy_version_id bigint references public.pricing_policy_versions (id),
  add column if not exists initiator_id      uuid references public.users (id) on delete set null;

-- 개시자 = 두 사람 사이 먼저 좋아요를 보낸 사람
create or replace function public.pin_conversation_policy()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m public.matches;
begin
  select * into m from public.matches where id = new.match_id;
  select l.from_id into new.initiator_id
  from public.likes l
  where (l.from_id = m.user_a and l.to_id = m.user_b) or (l.from_id = m.user_b and l.to_id = m.user_a)
  order by l.created_at, l.from_id
  limit 1;
  new.initiator_id := coalesce(new.initiator_id, m.user_a);
  new.policy := public.pricing_policy_of(new.initiator_id);
  new.policy_version_id := public.pricing_active_version(new.policy);
  if new.policy_version_id is null then   -- 해당 정책의 적용 버전이 없으면 무과금(A)으로 연다
    new.policy := 'A';
    new.policy_version_id := public.pricing_active_version('A');
  end if;
  return new;
end $$;
create trigger conversations_pin_policy before insert on public.conversations
  for each row execute function public.pin_conversation_policy();

update public.conversations c
   set policy = 'A',
       policy_version_id = public.pricing_active_version('A'),
       initiator_id = coalesce((
         select l.from_id from public.likes l join public.matches m on m.id = c.match_id
         where (l.from_id = m.user_a and l.to_id = m.user_b) or (l.from_id = m.user_b and l.to_id = m.user_a)
         order by l.created_at limit 1),
         (select m.user_a from public.matches m where m.id = c.match_id))
 where c.policy is null;
alter table public.conversations alter column policy set not null;

-- ---------------------------------------------------------------- 정책 B: 예약(hold)
--   개시자가 보낼 때 turn_cost 만큼 원장에서 빼 두고(hold), 상대 답장이 오면 확정(settled),
--   hold_release_hours 동안 답이 없으면 되돌린다(hold_release). 상한 계산에는 확정·대기 예약을 모두 센다
create table public.dam_holds (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id         uuid not null references public.users (id) on delete cascade,
  message_id      uuid,
  amount          integer not null check (amount > 0),
  created_at      timestamptz not null default now(),
  settled_at      timestamptz,
  released_at     timestamptz,
  check (settled_at is null or released_at is null)
);
create index dam_holds_conversation_idx on public.dam_holds (conversation_id, created_at);
create index dam_holds_open_idx on public.dam_holds (created_at) where settled_at is null and released_at is null;

create or replace function public.ledger_balance(uid uuid, p_item text)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(sum(delta), 0)::int from public.ledger_entries where user_id = uid and item = p_item;
$$;

-- 정책 B 메시지 처리 (성별을 참조하지 않는다)
create or replace function public.pricing_charge_b(p_conv uuid, p_sender uuid, p_message uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.conversations;
  p jsonb;
  v_matched timestamptz;
  v_total int;
  v_today int;
  v_amount int;
  v_hold uuid;
begin
  select * into c from public.conversations where id = p_conv;
  p := public.pricing_params(c.policy_version_id);
  perform pg_advisory_xact_lock(hashtext('dam:' || p_conv::text));

  if p_sender is distinct from c.initiator_id then
    -- 받는 쪽은 차감 0. 답장이 오면 개시자의 대기 예약을 확정
    update public.dam_holds set settled_at = now()
     where conversation_id = p_conv and settled_at is null and released_at is null;
    return;
  end if;

  select m.matched_at into v_matched from public.matches m where m.id = c.match_id;
  if now() < v_matched + make_interval(hours => (p->>'free_window_hours')::int) then
    return;                                            -- 매칭 후 무료 구간
  end if;
  if exists (select 1 from public.dam_holds h
             where h.conversation_id = p_conv and h.settled_at is null and h.released_at is null) then
    return;                                            -- 이번 턴은 이미 예약됨
  end if;

  select coalesce(sum(amount), 0),
         coalesce(sum(amount) filter (
           where (h.created_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date), 0)
    into v_total, v_today
  from public.dam_holds h
  where h.conversation_id = p_conv and h.released_at is null;

  v_amount := least((p->>'turn_cost')::int,
                    (p->>'lifetime_cap')::int - v_total,
                    (p->>'daily_cap')::int - v_today);
  if v_amount <= 0 then
    return;                                            -- 하루·누적 상한 도달: 무료
  end if;

  perform pg_advisory_xact_lock(hashtext('ledger:dam:' || p_sender::text));
  if public.ledger_balance(p_sender, 'dam') < v_amount then
    raise exception 'not enough dam' using errcode = 'P0402', hint = 'purchase_dam';
  end if;
  insert into public.dam_holds (conversation_id, user_id, message_id, amount)
  values (p_conv, p_sender, p_message, v_amount) returning id into v_hold;
  insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
  values (p_sender, 'dam', -v_amount, 'hold', v_hold::text);
end $$;

-- ---------------------------------------------------------------- 정책 C: 성별 역할 (성별 참조는 여기 한 곳)
create or replace function public.pricing_c_role(uid uuid, p jsonb)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when pr.gender::text in (select jsonb_array_elements_text(p->'payer_genders')) then 'payer'
    when pr.gender::text in (select jsonb_array_elements_text(p->'earner_genders')) then 'earner'
    else 'free' end
  from public.profiles pr where pr.user_id = uid;
$$;

-- 정책 C 한 건 차감 + 상대 적립. p_ref 는 메시지 또는 좋아요 id
create or replace function public.pricing_charge_c(p_version bigint, p_sender uuid, p_partner uuid, p_ref uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  p jsonb := public.pricing_params(p_version);
  v_cost int;
  v_points int;
begin
  if coalesce(public.pricing_c_role(p_sender, p), 'free') <> 'payer' then
    return;
  end if;
  v_cost := (p->>'message_cost')::int;
  perform pg_advisory_xact_lock(hashtext('ledger:pin:' || p_sender::text));
  if public.ledger_balance(p_sender, 'pin') < v_cost then
    raise exception 'not enough pin' using errcode = 'P0402', hint = 'purchase_pin';
  end if;
  insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
  values (p_sender, 'pin', -v_cost, 'message', p_ref::text);
  v_points := floor(v_cost * coalesce((p->>'point_rate_pct')::int, 0) / 100.0);
  if v_points > 0 and public.pricing_c_role(p_partner, p) = 'earner' then
    insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
    values (p_partner, 'point', v_points, 'earn', p_ref::text);
  end if;
end $$;

-- 메시지 전송 시 과금. 앱(anon·authenticated 역할)이 보낸 메시지만 센다.
--   매칭 때 handle_like 가 옮기는 인사 메시지는 좋아요 때 이미 처리했으므로 sodam.moving_opener 표시로 건너뛴다
--   (security definer 안에서도 SET ROLE 로 정해진 'role' 설정값은 요청 역할 그대로다)
create or replace function public.pricing_charge_message()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('role', true), 'none') not in ('anon', 'authenticated')
     or coalesce(current_setting('sodam.moving_opener', true), '') = '1'
     or new.type = 'system' then
    return new;
  end if;
  perform public.pricing_on_message(new.conversation_id, new.sender_id, new.id);
  return new;
end $$;

-- 상호 수락 → 매치 + 대화방 (init 과 같음). 인사 메시지를 옮기는 동안 과금 트리거가 건너뛰도록 표시
create or replace function public.handle_like()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_match_id uuid;
  v_conv_id  uuid;
  a uuid := least(new.from_id, new.to_id);
  b uuid := greatest(new.from_id, new.to_id);
begin
  if exists (select 1 from public.likes where from_id = new.to_id and to_id = new.from_id) then
    insert into public.matches (user_a, user_b) values (a, b)
      on conflict (user_a, user_b) do nothing
      returning id into v_match_id;

    if v_match_id is not null then
      insert into public.conversations (match_id) values (v_match_id) returning id into v_conv_id;
      perform set_config('sodam.moving_opener', '1', true);
      insert into public.messages (conversation_id, sender_id, type, body, created_at)
        select v_conv_id, l.from_id, 'text', l.opener_text, l.created_at
        from public.likes l
        where l.opener_text is not null
          and ((l.from_id = new.from_id and l.to_id = new.to_id)
            or (l.from_id = new.to_id and l.to_id = new.from_id))
        order by l.created_at;
      perform set_config('sodam.moving_opener', '', true);
    end if;
  end if;
  return new;
end $$;

create or replace function public.pricing_on_message(p_conv uuid, p_sender uuid, p_message uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.conversations;
  v_partner uuid;
begin
  select * into c from public.conversations where id = p_conv;
  if not found or c.policy = 'A' then
    return;                                            -- A: 대화 무과금
  end if;
  if c.policy = 'B' then
    perform public.pricing_charge_b(p_conv, p_sender, p_message);
  else
    select case when m.user_a = p_sender then m.user_b else m.user_a end into v_partner
    from public.matches m where m.id = c.match_id;
    perform public.pricing_charge_c(c.policy_version_id, p_sender, v_partner, p_message);
  end if;
end $$;
create trigger messages_pricing before insert on public.messages
  for each row execute function public.pricing_charge_message();

-- ---------------------------------------------------------------- 좋아요: 풀 분리 + 정책별 인사 메시지
create or replace function public.consume_opener()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_policy  char(1);
  v_version bigint;
  v_balance int;
  v_cost    int;
begin
  if public.pricing_pool(new.from_id) <> public.pricing_pool(new.to_id) then
    raise exception 'pricing pools differ' using errcode = '42501', hint = 'pricing_pool';
  end if;
  if new.opener_text is null or btrim(new.opener_text) = '' then
    new.opener_text := null;
    return new;
  end if;

  v_policy := public.pricing_policy_of(new.from_id);
  v_version := public.pricing_active_version(v_policy);
  if v_version is null then v_policy := 'A'; end if;

  if v_policy = 'A' then
    -- 기존: 인사 메시지권 1개
    perform pg_advisory_xact_lock(hashtext('opener:' || new.from_id::text));
    select coalesce(sum(delta), 0) into v_balance
    from public.ledger_entries where user_id = new.from_id and item = 'opener';
    if v_balance < 1 then
      raise exception 'no opener credits' using errcode = 'P0402', hint = 'purchase_opener';
    end if;
    insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
    values (new.from_id, 'opener', -1, 'consume', new.id::text);
  elsif v_policy = 'B' then
    -- 담 opener_cost. 수락 없이 opener_refund_hours 가 지나면 반환 (release_pricing_holds)
    v_cost := (public.pricing_params(v_version)->>'opener_cost')::int;
    if v_cost > 0 then
      perform pg_advisory_xact_lock(hashtext('ledger:dam:' || new.from_id::text));
      if public.ledger_balance(new.from_id, 'dam') < v_cost then
        raise exception 'not enough dam' using errcode = 'P0402', hint = 'purchase_dam';
      end if;
      insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
      values (new.from_id, 'dam', -v_cost, 'opener_hold', new.id::text);
    end if;
  else
    perform public.pricing_charge_c(v_version, new.from_id, new.to_id, new.id);
  end if;
  return new;
end $$;

-- 추천도 같은 풀끼리만 (generate_daily_picks 에 조건 한 줄 추가, 나머지는 init 과 같음)
create or replace function public.generate_daily_picks(
  p_date date default (now() at time zone 'Asia/Seoul')::date,
  p_exposure_cap int default 40
)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_inserted int;
begin
  with eligible as (
    select p.*,
      public.pricing_pool(p.user_id) as pool,
      (select count(*) from public.reports r
        where r.target_id = p.user_id and r.status in ('open', 'reviewing')) as open_reports,
      coalesce(
        (select avg(case when exists (
                   select 1 from public.likes back
                   where back.from_id = p.user_id and back.to_id = recv.from_id) then 1.0 else 0.0 end)
           from public.likes recv
          where recv.to_id = p.user_id and recv.created_at > now() - interval '30 days'),
        0.5) as response_rate
    from public.profiles p
    join public.users u on u.id = p.user_id
    where u.status = 'active' and u.adult_verified_at is not null
  ),
  quota as (
    select e.user_id, public.daily_pick_quota(e.user_id) as n
    from eligible e
  ),
  candidates as (
    select
      me.user_id as user_id,
      them.user_id as target_id,
      (
        0.35 * (case when me.intents && them.intents then 1 else 0 end)
      + 0.30 * (
          case
            when me.learning_languages && them.languages[1:1] and them.learning_languages && me.languages[1:1] then 1.0
            when me.learning_languages && them.languages or them.learning_languages && me.languages then 0.6
            when me.languages && them.languages then 0.3
            else 0 end)
      + 0.20 * coalesce(1 - (me.bio_embedding operator(extensions.<=>) them.bio_embedding), 0.5)
      + 0.15 * (0.6 * least(1, them.response_rate)
                + 0.4 * greatest(0, 1 - extract(epoch from now() - them.last_active_at) / (14 * 86400)))
      )::real as score
    from eligible me
    join eligible them on them.user_id <> me.user_id
    where them.open_reports < 2
      and them.country <> me.country
      and them.pool = me.pool                               -- 요금 정책 풀 (C 는 C 끼리)
      and public.is_enabled_market(me.country) and public.is_enabled_market(them.country)
      and not public.is_blocked_between(me.user_id, them.user_id)
      and not exists (select 1 from public.likes l where l.from_id = me.user_id and l.to_id = them.user_id)
      and not exists (select 1 from public.matches m
                      where m.user_a = least(me.user_id, them.user_id) and m.user_b = greatest(me.user_id, them.user_id))
      and not exists (select 1 from public.daily_picks d
                      where d.user_id = me.user_id and d.target_id = them.user_id
                        and d.pick_date > p_date - 14)
  ),
  ranked as (
    select c.*,
      row_number() over (partition by c.user_id order by c.score desc, random()) as rn_user,
      row_number() over (partition by c.target_id order by c.score desc, random()) as rn_target
    from candidates c
  )
  insert into public.daily_picks (user_id, target_id, pick_date, score)
  select r.user_id, r.target_id, p_date, r.score
  from ranked r
  join quota q on q.user_id = r.user_id
  where r.rn_target <= p_exposure_cap
    and r.rn_user <= q.n
  on conflict (user_id, target_id, pick_date) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end $$;

-- ---------------------------------------------------------------- 정책별 한도 (성별 무관)
create or replace function public.daily_pick_quota(uid uuid)
returns integer language sql stable security definer set search_path = '' as $$
  with pol as (select public.pricing_policy_of(uid) as policy),
       ver as (select pol.policy, public.pricing_params(public.pricing_active_version(pol.policy)) as p from pol)
  select coalesce(
    case ver.policy
      when 'A' then (case public.current_plan(uid) when 'free' then (ver.p->>'free_daily_picks')::int
                                                     else (ver.p->>'paid_daily_picks')::int end)
      else greatest((ver.p->>'daily_picks')::int,
                    case public.current_plan(uid) when 'free' then 0 else 15 end)
    end,
    case public.current_plan(uid) when 'free' then 5 else 15 end)
  from ver;
$$;

-- null = 무제한
create or replace function public.translation_limit(uid uuid)
returns integer language sql stable security definer set search_path = '' as $$
  with pol as (select public.pricing_policy_of(uid) as policy),
       ver as (select pol.policy, public.pricing_params(public.pricing_active_version(pol.policy)) as p from pol)
  select case
    when public.current_plan(uid) <> 'free' then null
    when ver.p is null then 30
    when ver.policy = 'A' then (ver.p->>'free_daily_translations')::int
    else (ver.p->>'daily_translations')::int
  end
  from ver;
$$;

create or replace function public.consume_translation_quota(uid uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_day   date := (now() at time zone 'Asia/Seoul')::date;
  v_limit int  := public.translation_limit(uid);
  v_count int;
begin
  insert into public.translation_usage (user_id, day, count) values (uid, v_day, 1)
  on conflict (user_id, day) do update
    set count = public.translation_usage.count + 1
    where v_limit is null or public.translation_usage.count < v_limit
  returning count into v_count;
  return v_count is not null and (v_limit is null or v_count <= v_limit);
end $$;

-- ---------------------------------------------------------------- 출석·가입 지급 (B: 담, C: 핀)
create or replace function public.claim_daily_reward()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  v_policy char(1);
  v_version bigint;
  p jsonb;
  v_item text;
  v_granted int := 0;
  n int;
  v_day text := ((now() at time zone 'Asia/Seoul')::date)::text;
begin
  if not public.is_verified_active(uid) then
    raise exception 'verified active users only' using errcode = '42501';
  end if;
  v_policy := public.pricing_policy_of(uid);
  v_version := public.pricing_active_version(v_policy);
  if v_policy = 'A' or v_version is null then
    return jsonb_build_object('policy', v_policy, 'granted', 0);
  end if;
  p := public.pricing_params(v_version);
  v_item := case v_policy when 'B' then 'dam' else 'pin' end;

  if coalesce((p->>'signup_bonus')::int, 0) > 0 then
    insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
    values (uid, v_item, (p->>'signup_bonus')::int, 'signup_bonus', uid::text)
    on conflict (reason, ref_id, item) do nothing;
    get diagnostics n = row_count;
    if n > 0 then v_granted := v_granted + (p->>'signup_bonus')::int; end if;
  end if;
  if coalesce((p->>'daily_reward')::int, 0) > 0 then
    insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
    values (uid, v_item, (p->>'daily_reward')::int, 'daily_reward', uid::text || ':' || v_day)
    on conflict (reason, ref_id, item) do nothing;
    get diagnostics n = row_count;
    if n > 0 then v_granted := v_granted + (p->>'daily_reward')::int; end if;
  end if;
  return jsonb_build_object('policy', v_policy, 'item', v_item, 'granted', v_granted,
                            'balance', public.ledger_balance(uid, v_item));
end $$;

-- ---------------------------------------------------------------- 예약 반환 (10분마다)
--   · B 메시지 예약: 대화방 버전의 hold_release_hours 동안 답이 없으면 반환
--   · B 인사 메시지: opener_refund_hours 안에 매칭되지 않으면 반환
create or replace function public.release_pricing_holds()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  n int := 0;
  k int;
begin
  with due as (
    update public.dam_holds h
       set released_at = now()
      from public.conversations c
     where c.id = h.conversation_id
       and h.settled_at is null and h.released_at is null
       and h.created_at < now() - make_interval(hours => (public.pricing_params(c.policy_version_id)->>'hold_release_hours')::int)
    returning h.id, h.user_id, h.amount
  )
  insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
  select user_id, 'dam', amount, 'hold_release', id::text from due
  on conflict (reason, ref_id, item) do nothing;
  get diagnostics k = row_count;
  n := n + k;

  insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
  select e.user_id, 'dam', -e.delta, 'opener_refund', e.ref_id
  from public.ledger_entries e
  join public.likes l on l.id::text = e.ref_id
  where e.item = 'dam' and e.reason = 'opener_hold'
    and e.created_at < now() - make_interval(hours => coalesce(
          (public.pricing_params(public.pricing_active_version('B'))->>'opener_refund_hours')::int, 72))
    and not exists (select 1 from public.matches m
                    where m.user_a = least(l.from_id, l.to_id) and m.user_b = greatest(l.from_id, l.to_id))
  on conflict (reason, ref_id, item) do nothing;
  get diagnostics k = row_count;
  return n + k;
end $$;

-- ---------------------------------------------------------------- 영구 정지 시 상대가 그 대화에 쓴 재화 반환
create or replace function public.refund_spend_with_banned()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.type <> 'permanent_ban' then
    return new;
  end if;
  -- B: 상대(개시자)가 이 사람과의 대화에서 확정·대기한 예약
  insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
  select h.user_id, 'dam', h.amount, 'sanction_refund', h.id::text
  from public.dam_holds h
  join public.conversations c on c.id = h.conversation_id
  join public.matches m on m.id = c.match_id
  where new.user_id in (m.user_a, m.user_b) and h.user_id <> new.user_id and h.released_at is null
  on conflict (reason, ref_id, item) do nothing;
  update public.dam_holds h set released_at = now()
    from public.conversations c join public.matches m on m.id = c.match_id
   where c.id = h.conversation_id and new.user_id in (m.user_a, m.user_b)
     and h.user_id <> new.user_id and h.settled_at is null and h.released_at is null;
  -- C: 상대가 이 사람에게 보낸 메시지·인사로 쓴 핀
  insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
  select e.user_id, 'pin', -e.delta, 'sanction_refund', e.ref_id
  from public.ledger_entries e
  where e.item = 'pin' and e.reason = 'message' and e.user_id <> new.user_id
    and (
      exists (select 1 from public.messages msg join public.conversations c on c.id = msg.conversation_id
              join public.matches m on m.id = c.match_id
              where msg.id::text = e.ref_id and new.user_id in (m.user_a, m.user_b))
      or exists (select 1 from public.likes l where l.id::text = e.ref_id and l.to_id = new.user_id)
    )
  on conflict (reason, ref_id, item) do nothing;
  return new;
end $$;
create trigger sanctions_refund_spend after insert on public.sanctions
  for each row execute function public.refund_spend_with_banned();

-- ---------------------------------------------------------------- 앱 권한 (my_entitlements 확장, 기존 키 유지)
create or replace function public.my_entitlements()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  v_plan text := public.current_plan(uid);
  v_policy char(1) := public.pricing_policy_of(uid);
  v_version bigint := public.pricing_active_version(v_policy);
  p jsonb := public.pricing_params(v_version);
  v_limit int := public.translation_limit(uid);
  rules jsonb := null;
begin
  if v_policy = 'B' and p is not null then
    rules := jsonb_build_object(
      'turn_cost', p->'turn_cost', 'daily_cap', p->'daily_cap', 'lifetime_cap', p->'lifetime_cap',
      'free_window_hours', p->'free_window_hours', 'hold_release_hours', p->'hold_release_hours',
      'opener_cost', p->'opener_cost', 'daily_reward', p->'daily_reward');
  elsif v_policy = 'C' and p is not null then
    rules := jsonb_build_object('message_cost', p->'message_cost', 'role', public.pricing_c_role(uid, p));
  end if;
  return jsonb_build_object(
    'plan', v_plan,
    'pricing_policy', v_policy,
    'pricing_version', (select v.version from public.pricing_policy_versions v where v.id = v_version),
    'pricing_rules', rules,
    'daily_picks', public.daily_pick_quota(uid),
    'daily_translations', v_limit,
    'see_who_liked_you', v_plan <> 'free',
    'read_receipts', v_plan <> 'free',
    'advanced_filters', v_plan = 'premium',
    'ai_coach', v_plan = 'premium',
    'weekly_boost', v_plan = 'premium',
    'translations_used_today', coalesce((
      select t.count from public.translation_usage t
      where t.user_id = uid and t.day = (now() at time zone 'Asia/Seoul')::date), 0),
    'openers', public.ledger_balance(uid, 'opener'),
    'boosts', public.ledger_balance(uid, 'boost'),
    'dam', public.ledger_balance(uid, 'dam'),
    'dam_held', coalesce((select sum(amount)::int from public.dam_holds
                          where user_id = uid and settled_at is null and released_at is null), 0),
    'pin', public.ledger_balance(uid, 'pin'),
    'point', public.ledger_balance(uid, 'point')
  );
end $$;

-- ---------------------------------------------------------------- 감사 로그 (추가 전용)
create table public.pricing_audit_log (
  id         bigint generated always as identity primary key,
  actor      uuid references public.users (id) on delete set null,   -- null = 시스템(가드레일 자동 중지)
  action     text not null,
  detail     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create trigger pricing_audit_append_only before update or delete on public.pricing_audit_log
  for each row execute function public.forbid_mutation();

create or replace function public.pricing_audit(p_action text, p_detail jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.pricing_audit_log (actor, action, detail) values ((select auth.uid()), p_action, p_detail);
$$;

-- ---------------------------------------------------------------- 운영자 RPC
create or replace function public.admin_pricing_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  with users_pol as (
    select u.id, public.pricing_policy_of(u.id) as policy
    from public.users u where u.adult_verified_at is not null and u.status = 'active'
  ),
  pay as (
    select distinct user_id from public.purchases where purchased_at > now() - interval '28 days'
    union
    select user_id from public.subscriptions where status in ('active', 'grace') and updated_at > now() - interval '28 days'
  ),
  stats as (
    select up.policy,
           count(*)::int as users,
           count(*) filter (where up.id in (select user_id from pay))::int as payers,
           (select count(*)::int from public.purchases pu join users_pol x on x.id = pu.user_id
             where x.policy = up.policy and pu.purchased_at > now() - interval '28 days') as purchases,
           (select count(*)::int from public.purchases pu join users_pol x on x.id = pu.user_id
             where x.policy = up.policy and pu.refunded_at > now() - interval '28 days') as refunds
    from users_pol up group by up.policy
  )
  select jsonb_build_object(
    'policies', (
      select jsonb_agg(jsonb_build_object(
        'policy', pol.p,
        'active', (select to_jsonb(v)
                   from public.pricing_policy_versions v where v.id = public.pricing_active_version(pol.p)),
        'versions', coalesce((select jsonb_agg(to_jsonb(v) order by v.version desc)
                              from (select * from public.pricing_policy_versions v2
                                    where v2.policy = pol.p order by v2.version desc limit 10) v), '[]'::jsonb),
        'users', coalesce(s.users, 0),
        'payers_28d', coalesce(s.payers, 0),
        'purchases_28d', coalesce(s.purchases, 0),
        'refunds_28d', coalesce(s.refunds, 0),
        'gates_open', public.pricing_gates_open(pol.p)
      ) order by pol.p)
      from (values ('A'), ('B'), ('C')) as pol(p)
      left join stats s on s.policy = pol.p
    ),
    'rules', (select coalesce(jsonb_agg(to_jsonb(r) order by r.market), '[]'::jsonb)
              from public.pricing_assignment_rules r join public.markets mk on mk.code = r.market where mk.enabled),
    'gates', (select coalesce(jsonb_agg(to_jsonb(g) order by g.gate), '[]'::jsonb) from public.pricing_policy_gates g),
    'audit', (select coalesce(jsonb_agg(to_jsonb(a) order by a.id desc), '[]'::jsonb)
              from (select * from public.pricing_audit_log order by id desc limit 30) a),
    'me', (select auth.uid())
  ) into result;
  return result;
end $$;

create or replace function public.admin_create_pricing_draft(p_policy char, p_params jsonb, p_note text default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
  v_version int;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if p_policy = 'C' then   -- 성별 역할은 버전마다 유지 (화면에서 바꾸지 않음)
    p_params := jsonb_build_object('payer_genders', '["male"]'::jsonb, 'earner_genders', '["female"]'::jsonb) || p_params;
  end if;
  perform public.validate_pricing_params(p_policy, p_params);
  perform pg_advisory_xact_lock(hashtext('pricing_version:' || p_policy));
  select coalesce(max(version), 0) + 1 into v_version from public.pricing_policy_versions where policy = p_policy;
  insert into public.pricing_policy_versions (policy, version, params, note, created_by)
  values (p_policy, v_version, p_params, nullif(btrim(p_note), ''), (select auth.uid()))
  returning id into v_id;
  perform public.pricing_audit('draft_created', jsonb_build_object('policy', p_policy, 'version', v_version, 'params', p_params));
  return v_id;
end $$;

-- 승인 = 적용 예약. 만든 사람은 승인할 수 없다. 불리한 변경은 7일 뒤부터
create or replace function public.admin_approve_pricing_version(p_version_id bigint, p_effective_at timestamptz default null)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  v public.pricing_policy_versions;
  v_current jsonb;
  v_at timestamptz := coalesce(p_effective_at, now());
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  select * into v from public.pricing_policy_versions where id = p_version_id for update;
  if not found or v.status <> 'draft' then
    raise exception 'draft not found' using errcode = 'P0002';
  end if;
  if v.created_by is not distinct from (select auth.uid()) then
    raise exception 'another admin must approve' using errcode = '42501', hint = 'four_eyes';
  end if;
  perform public.validate_pricing_params(v.policy, v.params);
  if v_at < now() then v_at := now(); end if;
  v_current := public.pricing_params(public.pricing_active_version(v.policy));
  if public.pricing_change_is_unfavorable(v.policy, v_current, v.params) and v_at < now() + interval '7 days' then
    raise exception 'unfavorable change needs 7 days notice' using errcode = '22023', hint = 'notice_7d';
  end if;
  update public.pricing_policy_versions
     set status = 'scheduled', approved_by = (select auth.uid()), approved_at = now(), effective_at = v_at
   where id = p_version_id;
  perform public.pricing_audit('version_approved', jsonb_build_object(
    'policy', v.policy, 'version', v.version, 'effective_at', v_at,
    'unfavorable', public.pricing_change_is_unfavorable(v.policy, v_current, v.params)));
  return v_at;
end $$;

create or replace function public.admin_reject_pricing_version(p_version_id bigint, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v public.pricing_policy_versions;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  select * into v from public.pricing_policy_versions where id = p_version_id for update;
  if not found or v.status <> 'draft' then
    raise exception 'draft not found' using errcode = 'P0002';
  end if;
  update public.pricing_policy_versions set status = 'rejected' where id = p_version_id;
  perform public.pricing_audit('version_rejected', jsonb_build_object('policy', v.policy, 'version', v.version, 'note', p_note));
end $$;

create or replace function public.admin_set_pricing_rule(p_market char, p_b_share int, p_c_share int, p_existing_opt_in_b boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  old_r public.pricing_assignment_rules;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  select * into old_r from public.pricing_assignment_rules where market = upper(p_market) for update;
  if not found then
    raise exception 'unknown market' using errcode = 'P0002';
  end if;
  update public.pricing_assignment_rules
     set b_share = p_b_share, c_share = p_c_share, existing_opt_in_b = p_existing_opt_in_b, updated_by = (select auth.uid())
   where market = upper(p_market);
  perform public.pricing_audit('rule_changed', jsonb_build_object(
    'market', upper(p_market),
    'from', jsonb_build_object('b', old_r.b_share, 'c', old_r.c_share, 'opt_in_b', old_r.existing_opt_in_b),
    'to', jsonb_build_object('b', p_b_share, 'c', p_c_share, 'opt_in_b', p_existing_opt_in_b)));
end $$;

-- 정책 C 관문 승인·취소. 취소하면 모든 시장의 C 비율을 0 으로 (이미 배정된 사람은 유지)
create or replace function public.admin_set_pricing_gate(p_gate text, p_approved boolean, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if p_note is null or btrim(p_note) = '' then
    raise exception 'note required' using errcode = '22023', hint = 'note_required';
  end if;
  if p_approved then
    insert into public.pricing_policy_gates (policy, gate, approved_by, note)
    values ('C', p_gate, (select auth.uid()), btrim(p_note))
    on conflict (policy, gate) do update set approved_by = excluded.approved_by, approved_at = now(), note = excluded.note;
  else
    delete from public.pricing_policy_gates where policy = 'C' and gate = p_gate;
    update public.pricing_assignment_rules set c_share = 0, updated_by = (select auth.uid()) where c_share > 0;
  end if;
  perform public.pricing_audit(case when p_approved then 'gate_approved' else 'gate_revoked' end,
                               jsonb_build_object('policy', 'C', 'gate', p_gate, 'note', btrim(p_note)));
end $$;

-- ---------------------------------------------------------------- 가드레일: 환불률 2% 이상이면 신규 배정 자동 중지 (매일)
create or replace function public.pricing_guardrail_check(p_min_purchases int default 20, p_max_refund_rate numeric default 0.02)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pol char(1);
  v_purchases int;
  v_refunds int;
  stopped jsonb := '[]'::jsonb;
begin
  foreach pol in array array['B', 'C'] loop
    select count(*) filter (where pu.purchased_at > now() - interval '14 days'),
           count(*) filter (where pu.refunded_at > now() - interval '14 days')
      into v_purchases, v_refunds
    from public.purchases pu
    join public.user_pricing_policies up on up.user_id = pu.user_id and up.policy = pol;
    if v_purchases >= p_min_purchases and v_refunds::numeric / v_purchases >= p_max_refund_rate
       and exists (select 1 from public.pricing_assignment_rules
                   where (pol = 'B' and b_share > 0) or (pol = 'C' and c_share > 0)) then
      if pol = 'B' then
        update public.pricing_assignment_rules set b_share = 0, updated_by = null where b_share > 0;
      else
        update public.pricing_assignment_rules set c_share = 0, updated_by = null where c_share > 0;
      end if;
      insert into public.pricing_audit_log (actor, action, detail)
      values (null, 'guardrail_stop', jsonb_build_object('policy', pol, 'purchases', v_purchases, 'refunds', v_refunds));
      perform public.send_ops_alert(format('[소담 요금] 정책 %s 환불률 %s%% (14일 %s건 중 %s건) → 신규 배정 자동 중지',
                                           pol, round(100.0 * v_refunds / v_purchases, 1), v_purchases, v_refunds));
      stopped := stopped || to_jsonb(pol::text);
    end if;
  end loop;
  return stopped;
end $$;

-- ---------------------------------------------------------------- RLS · 권한
alter table public.pricing_policy_versions enable row level security;
alter table public.pricing_policy_gates enable row level security;
alter table public.pricing_assignment_rules enable row level security;
alter table public.user_pricing_policies enable row level security;
alter table public.dam_holds enable row level security;
alter table public.pricing_audit_log enable row level security;

create policy user_pricing_policies_select_self on public.user_pricing_policies for select to authenticated
  using (user_id = (select auth.uid()));
create policy dam_holds_select_self on public.dam_holds for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.pricing_policy_versions, public.pricing_policy_gates, public.pricing_assignment_rules,
              public.user_pricing_policies, public.dam_holds, public.pricing_audit_log from anon, authenticated;
grant select on public.user_pricing_policies, public.dam_holds to authenticated;
grant select, insert, update, delete on public.pricing_policy_versions, public.pricing_policy_gates,
  public.pricing_assignment_rules, public.user_pricing_policies, public.dam_holds, public.pricing_audit_log to service_role;
grant usage on sequence public.pricing_policy_versions_id_seq, public.pricing_audit_log_id_seq to service_role;

-- 트리거·내부 함수: 클라이언트 호출 금지
revoke execute on function public.pricing_versions_guard() from public, anon, authenticated;
revoke execute on function public.pricing_rules_guard() from public, anon, authenticated;
revoke execute on function public.assign_pricing_policy() from public, anon, authenticated;
revoke execute on function public.pin_conversation_policy() from public, anon, authenticated;
revoke execute on function public.pricing_charge_message() from public, anon, authenticated;
revoke execute on function public.handle_like() from public, anon, authenticated;
revoke execute on function public.pricing_on_message(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.pricing_charge_b(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.pricing_charge_c(bigint, uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.pricing_c_role(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.consume_opener() from public, anon, authenticated;
revoke execute on function public.release_pricing_holds() from public, anon, authenticated;
revoke execute on function public.refund_spend_with_banned() from public, anon, authenticated;
revoke execute on function public.pricing_audit(text, jsonb) from public, anon, authenticated;
revoke execute on function public.pricing_guardrail_check(int, numeric) from public, anon, authenticated;
revoke execute on function public.consume_translation_quota(uuid) from public, anon, authenticated;
revoke execute on function public.generate_daily_picks(date, int) from public, anon, authenticated;
revoke execute on function public.ledger_balance(uuid, text) from public, anon, authenticated;
revoke execute on function public.pricing_params(bigint) from public, anon, authenticated;
revoke execute on function public.pricing_active_version(char) from public, anon, authenticated;
revoke execute on function public.pricing_gates_open(char) from public, anon, authenticated;
revoke execute on function public.validate_pricing_params(char, jsonb) from public, anon, authenticated;
revoke execute on function public.pricing_change_is_unfavorable(char, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.pricing_bucket(uuid) from public, anon, authenticated;
revoke execute on function public.translation_limit(uuid) from public, anon, authenticated;

-- RLS·추천에서 쓰는 헬퍼는 로그인 사용자 권한으로도 평가될 수 있어 남긴다
revoke execute on function public.pricing_policy_of(uuid) from public, anon;
revoke execute on function public.pricing_pool(uuid) from public, anon;
grant execute on function public.pricing_policy_of(uuid) to authenticated;
grant execute on function public.pricing_pool(uuid) to authenticated;

-- 앱 RPC
revoke execute on function public.my_entitlements() from public, anon;
revoke execute on function public.claim_daily_reward() from public, anon;
revoke execute on function public.choose_pricing_policy(char) from public, anon;
grant execute on function public.my_entitlements() to authenticated;
grant execute on function public.claim_daily_reward() to authenticated;
grant execute on function public.choose_pricing_policy(char) to authenticated;

-- 운영자 RPC (권한 검사는 함수 안에서)
revoke execute on function public.admin_pricing_overview() from public, anon;
revoke execute on function public.admin_create_pricing_draft(char, jsonb, text) from public, anon;
revoke execute on function public.admin_approve_pricing_version(bigint, timestamptz) from public, anon;
revoke execute on function public.admin_reject_pricing_version(bigint, text) from public, anon;
revoke execute on function public.admin_set_pricing_rule(char, int, int, boolean) from public, anon;
revoke execute on function public.admin_set_pricing_gate(text, boolean, text) from public, anon;
grant execute on function public.admin_pricing_overview() to authenticated;
grant execute on function public.admin_create_pricing_draft(char, jsonb, text) to authenticated;
grant execute on function public.admin_approve_pricing_version(bigint, timestamptz) to authenticated;
grant execute on function public.admin_reject_pricing_version(bigint, text) to authenticated;
grant execute on function public.admin_set_pricing_rule(char, int, int, boolean) to authenticated;
grant execute on function public.admin_set_pricing_gate(text, boolean, text) to authenticated;

grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------- 예약 작업
do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('sodam-pricing-holds', '*/10 * * * *', 'select public.release_pricing_holds();');
    perform cron.schedule('sodam-pricing-guardrail', '15 0 * * *', 'select public.pricing_guardrail_check();');
  end if;
end $$;
