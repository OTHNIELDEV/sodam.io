-- 요금 정책 A·B·C 스모크 테스트 (20261204000800_pricing_policies.sql). 실패 시 예외로 중단된다.
--   로컬: bash supabase/tests/run.sh  — 마이그레이션만 적용한 새 DB 에서 돈다
\set ON_ERROR_STOP on
\o /dev/null

-- 운영자 2명, A 사용자(KR), B 사용자 m1(KR 남)·f1(VN 여)·m2(KR 남)·f2(VN 여), C 사용자 m3(KR 남)·f3(VN 여)
insert into auth.users (id) values
  ('a0000000-0000-0000-0000-00000000000a'), ('a0000000-0000-0000-0000-00000000000b'),
  ('c0000000-0000-0000-0000-000000000000'),
  ('b1000000-0000-0000-0000-000000000001'), ('b2000000-0000-0000-0000-000000000002'),
  ('b3000000-0000-0000-0000-000000000003'), ('b4000000-0000-0000-0000-000000000004'),
  ('c1000000-0000-0000-0000-000000000001'), ('c2000000-0000-0000-0000-000000000002');
insert into public.admins (user_id) values
  ('a0000000-0000-0000-0000-00000000000a'), ('a0000000-0000-0000-0000-00000000000b');

create function pg_temp.verify(uid uuid, c text, g text, nick text) returns void language sql as $$
  update public.users set adult_verified_at = now(), country = c where id = uid;
  insert into public.profiles (user_id, nickname, birth_year, gender, languages, learning_languages, intents, country)
  values (uid, nick, 1994, g::public.gender, case c when 'KR' then '{ko}'::text[] else '{vi}'::text[] end,
          case c when 'KR' then '{vi}'::text[] else '{ko}'::text[] end, '{language_exchange}', c);
$$;

-- ---------------------------------------------------------------- 기본: 모든 비율 0 → 새 사용자는 A, B 는 v1 적용, C 는 적용 버전 없음
select pg_temp.verify('c0000000-0000-0000-0000-000000000000', 'KR', 'male', 'A유저');
do $$ begin
  if public.pricing_policy_of('c0000000-0000-0000-0000-000000000000') <> 'A' then raise exception 'FAIL: default policy is not A'; end if;
  if public.pricing_active_version('A') is null or public.pricing_active_version('B') is null then
    raise exception 'FAIL: A/B v1 should be active';
  end if;
  if public.pricing_active_version('C') is not null then raise exception 'FAIL: C must start without an active version'; end if;
  raise notice 'ok: new users default to A, C has no active version';
end $$;

-- ---------------------------------------------------------------- 운영자만 · 4-eyes · 7일 사전 고지 · 값 검사
do $$ begin
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', 'c0000000-0000-0000-0000-000000000000', true);
    perform public.admin_pricing_overview();
    raise exception 'FAIL: non-admin read pricing overview';
  exception when insufficient_privilege then
    raise notice 'ok: pricing console is admin-only';
  end;
end $$;

do $$
declare v_id bigint;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000a', true);
  begin
    perform public.admin_create_pricing_draft('B', '{"turn_cost":10,"daily_cap":5,"lifetime_cap":1000,"free_window_hours":24,
      "hold_release_hours":48,"opener_cost":50,"opener_refund_hours":72,"signup_bonus":300,"daily_reward":20,"daily_picks":5,"daily_translations":500}');
    raise exception 'FAIL: daily_cap < turn_cost accepted';
  exception when sqlstate '22023' then null;
  end;
  -- 불리한 변경(턴 단가 인상) 초안
  v_id := public.admin_create_pricing_draft('B', '{"turn_cost":6,"daily_cap":60,"lifetime_cap":1000,"free_window_hours":24,
      "hold_release_hours":48,"opener_cost":50,"opener_refund_hours":72,"signup_bonus":300,"daily_reward":20,"daily_picks":5,"daily_translations":500}', '단가 인상');
  begin
    perform public.admin_approve_pricing_version(v_id);
    raise exception 'FAIL: creator approved own draft';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
declare v_id bigint; v_at timestamptz;
begin
  select id into v_id from public.pricing_policy_versions where policy = 'B' and version = 2;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000b', true);
  begin
    perform public.admin_approve_pricing_version(v_id);
    raise exception 'FAIL: price increase applied without notice';
  exception when sqlstate '22023' then null;
  end;
  v_at := public.admin_approve_pricing_version(v_id, now() + interval '8 days');
  if v_at < now() + interval '7 days' then raise exception 'FAIL: effective_at %', v_at; end if;
end $$;

-- 유리한 변경(가입 지급 300 → 400)은 바로 적용. 예약된 v2 는 8일 뒤
do $$
declare v_id bigint;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000a', true);
  v_id := public.admin_create_pricing_draft('B', '{"turn_cost":5,"daily_cap":60,"lifetime_cap":1000,"free_window_hours":24,
      "hold_release_hours":48,"opener_cost":50,"opener_refund_hours":72,"signup_bonus":400,"daily_reward":20,"daily_picks":5,"daily_translations":500}', '가입 지급 확대');
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000b', true);
  perform public.admin_approve_pricing_version(v_id);
end $$;

do $$
declare v int;
begin
  select version into v from public.pricing_policy_versions where id = public.pricing_active_version('B');
  if v <> 3 then raise exception 'FAIL: active B version % (expected 3)', v; end if;
  begin
    update public.pricing_policy_versions set params = '{}' where policy = 'B' and version = 3;
    raise exception 'FAIL: approved version edited';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok: admin-only, another admin approves, increases wait 7 days, approved versions frozen';
end $$;

-- ---------------------------------------------------------------- 정책 C 잠금
do $$ begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000a', true);
  begin
    perform public.admin_set_pricing_rule('KR', 0, 10, false);
    raise exception 'FAIL: C share raised while locked';
  exception when sqlstate 'P0423' then null;
  end;
  begin
    perform public.admin_set_pricing_gate('legal', true, '  ');
    raise exception 'FAIL: gate approved without a note';
  exception when sqlstate '22023' then null;
  end;
  raise notice 'ok: policy C stays at 0%% until legal + store gates';
end $$;

-- ---------------------------------------------------------------- 배정: KR·VN 신규 100% B
do $$ begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000a', true);
  perform public.admin_set_pricing_rule('KR', 100, 0, false);
  perform public.admin_set_pricing_rule('VN', 100, 0, false);
end $$;
select pg_temp.verify('b1000000-0000-0000-0000-000000000001', 'KR', 'male', 'm1');
select pg_temp.verify('b2000000-0000-0000-0000-000000000002', 'VN', 'female', 'f1');
select pg_temp.verify('b3000000-0000-0000-0000-000000000003', 'KR', 'male', 'm2');
select pg_temp.verify('b4000000-0000-0000-0000-000000000004', 'VN', 'female', 'f2');
do $$ begin
  if (select count(*) from public.user_pricing_policies where policy = 'B' and source = 'auto') <> 4 then
    raise exception 'FAIL: B assignment';
  end if;
  if public.pricing_policy_of('c0000000-0000-0000-0000-000000000000') <> 'A' then
    raise exception 'FAIL: already assigned user moved';
  end if;
  raise notice 'ok: share applies to newly verified users only';
end $$;

-- ---------------------------------------------------------------- B: 지급 → 인사 메시지 → 매칭
do $$
declare r jsonb;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'b1000000-0000-0000-0000-000000000001', true);
  r := public.claim_daily_reward();
  if (r->>'granted')::int <> 420 then raise exception 'FAIL: first claim %', r; end if;
  r := public.claim_daily_reward();
  if (r->>'granted')::int <> 0 then raise exception 'FAIL: second claim same day %', r; end if;
  insert into public.likes (from_id, to_id, opener_text)
  values ('b1000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000002', 'Xin chào!');
  reset role;
  if public.ledger_balance('b1000000-0000-0000-0000-000000000001', 'dam') <> 370 then
    raise exception 'FAIL: opener hold';
  end if;
  raise notice 'ok: B signup 400 + daily 20 once, opener holds 50 dam';
end $$;

begin;
set local role authenticated;
set local request.jwt.claim.sub = 'b2000000-0000-0000-0000-000000000002';
insert into public.likes (from_id, to_id) values ('b2000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000001');
commit;

do $$
declare c public.conversations;
begin
  select cv.* into c from public.conversations cv join public.matches m on m.id = cv.match_id
  where 'b1000000-0000-0000-0000-000000000001' in (m.user_a, m.user_b);
  if c.policy <> 'B' or c.initiator_id <> 'b1000000-0000-0000-0000-000000000001'
     or c.policy_version_id <> public.pricing_active_version('B') then
    raise exception 'FAIL: conversation pin %', to_jsonb(c);
  end if;
  if (select count(*) from public.messages where conversation_id = c.id) <> 1 or exists (select 1 from public.dam_holds) then
    raise exception 'FAIL: moved opener charged again';
  end if;
  raise notice 'ok: conversation pinned to B v3 with initiator, moved opener not charged twice';
end $$;

create function pg_temp.send(uid uuid, body text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', uid::text, true);
  insert into public.messages (conversation_id, sender_id, body)
  select cv.id, uid, body from public.conversations cv join public.matches m on m.id = cv.match_id
  where uid in (m.user_a, m.user_b) and cv.policy <> 'A'
  order by cv.created_at desc limit 1;
  perform set_config('role', 'none', true);
end $$;

-- 무료 구간(24시간) 안에서는 차감 없음
select pg_temp.send('b1000000-0000-0000-0000-000000000001', 'free window');
do $$ begin
  if exists (select 1 from public.dam_holds) then raise exception 'FAIL: charged in free window'; end if;
  raise notice 'ok: no charge within free window';
end $$;

-- 무료 구간이 지난 뒤: 보낼 때 예약, 연속 전송은 같은 턴, 받는 쪽 답장으로 확정 (받는 쪽 차감 0)
update public.matches set matched_at = now() - interval '25 hours'
 where 'b1000000-0000-0000-0000-000000000001' in (user_a, user_b);
select pg_temp.send('b1000000-0000-0000-0000-000000000001', 'turn 1');
select pg_temp.send('b1000000-0000-0000-0000-000000000001', 'turn 1 again');
do $$
declare e jsonb;
begin
  if (select count(*) from public.dam_holds) <> 1 then raise exception 'FAIL: one hold per turn'; end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'b1000000-0000-0000-0000-000000000001', true);
  e := public.my_entitlements();
  if (e->>'dam')::int <> 365 or (e->>'dam_held')::int <> 5 or e->>'pricing_policy' <> 'B'
     or (e->'pricing_rules'->>'turn_cost')::int <> 5 then
    raise exception 'FAIL: entitlements %', e;
  end if;
end $$;
select pg_temp.send('b2000000-0000-0000-0000-000000000002', 'reply');
do $$ begin
  if (select count(*) from public.dam_holds where settled_at is not null) <> 1 then raise exception 'FAIL: reply did not settle'; end if;
  if exists (select 1 from public.ledger_entries where user_id = 'b2000000-0000-0000-0000-000000000002') then
    raise exception 'FAIL: receiver was charged';
  end if;
  raise notice 'ok: B holds on send, settles on reply, receiver pays nothing';
end $$;

-- 하루 상한 60담: 12턴 이후 그날은 무료
do $$
declare i int;
begin
  for i in 1..15 loop
    perform pg_temp.send('b1000000-0000-0000-0000-000000000001', 'ping ' || i);
    perform pg_temp.send('b2000000-0000-0000-0000-000000000002', 'pong ' || i);
  end loop;
  if (select sum(amount) from public.dam_holds where released_at is null) <> 60 then
    raise exception 'FAIL: daily cap, spent %', (select sum(amount) from public.dam_holds);
  end if;
  if public.ledger_balance('b1000000-0000-0000-0000-000000000001', 'dam') <> 310 then
    raise exception 'FAIL: balance after daily cap %', public.ledger_balance('b1000000-0000-0000-0000-000000000001', 'dam');
  end if;
  raise notice 'ok: daily cap 60 dam per conversation';
end $$;

-- 누적 상한 1,000담: 997 까지 쓴 방은 3담만, 그다음은 영구 무료
update public.dam_holds set created_at = created_at - interval '2 days';
insert into public.dam_holds (conversation_id, user_id, amount, created_at, settled_at)
select conversation_id, user_id, 937, now() - interval '2 days', now() - interval '2 days' from public.dam_holds limit 1;
select pg_temp.send('b1000000-0000-0000-0000-000000000001', 'near cap');
select pg_temp.send('b2000000-0000-0000-0000-000000000002', 'ok');
select pg_temp.send('b1000000-0000-0000-0000-000000000001', 'after cap');
do $$ begin
  if (select amount from public.dam_holds order by created_at desc limit 1) <> 3 then
    raise exception 'FAIL: last hold should be 3';
  end if;
  if (select sum(amount) from public.dam_holds where released_at is null) <> 1000 then
    raise exception 'FAIL: lifetime cap exceeded';
  end if;
  raise notice 'ok: lifetime cap 1000 dam, then the conversation is free';
end $$;

-- ---------------------------------------------------------------- B: 잔액 부족 · 48시간 무응답 반환 · 인사 메시지 72시간 반환
insert into public.likes (from_id, to_id) values ('b3000000-0000-0000-0000-000000000003', 'b4000000-0000-0000-0000-000000000004');
insert into public.likes (from_id, to_id) values ('b4000000-0000-0000-0000-000000000004', 'b3000000-0000-0000-0000-000000000003');
update public.matches set matched_at = now() - interval '25 hours'
 where 'b3000000-0000-0000-0000-000000000003' in (user_a, user_b);
do $$ begin
  begin
    perform pg_temp.send('b3000000-0000-0000-0000-000000000003', 'no money');
    raise exception 'FAIL: sent without dam';
  exception when sqlstate 'P0402' then
    raise notice 'ok: initiator without dam is asked to recharge';
  end;
end $$;
insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
values ('b3000000-0000-0000-0000-000000000003', 'dam', 100, 'purchase', 'tx-m2-1');
select pg_temp.send('b3000000-0000-0000-0000-000000000003', 'hello?');
update public.dam_holds set created_at = now() - interval '49 hours' where user_id = 'b3000000-0000-0000-0000-000000000003';
-- 받지 못한 인사 메시지 (73시간 전 예약 기록)
insert into public.likes (id, from_id, to_id) values ('d0000000-0000-0000-0000-00000000000d', 'b3000000-0000-0000-0000-000000000003', 'b2000000-0000-0000-0000-000000000002');
insert into public.ledger_entries (user_id, item, delta, reason, ref_id, created_at)
values ('b3000000-0000-0000-0000-000000000003', 'dam', -50, 'opener_hold', 'd0000000-0000-0000-0000-00000000000d', now() - interval '73 hours');
do $$
declare n int;
begin
  n := public.release_pricing_holds();
  if n <> 2 then raise exception 'FAIL: released % (expected hold + opener)', n; end if;
  if public.ledger_balance('b3000000-0000-0000-0000-000000000003', 'dam') <> 100 then
    raise exception 'FAIL: m2 balance %', public.ledger_balance('b3000000-0000-0000-0000-000000000003', 'dam');
  end if;
  if public.release_pricing_holds() <> 0 then raise exception 'FAIL: release not idempotent'; end if;
  raise notice 'ok: unanswered holds return after 48h, unaccepted openers after 72h, once';
end $$;

-- ---------------------------------------------------------------- B: 상대 영구 정지 → 그 대화 지출 반환
do $$
declare before_bal int; after_bal int;
begin
  before_bal := public.ledger_balance('b1000000-0000-0000-0000-000000000001', 'dam');
  insert into public.sanctions (user_id, type, reason) values ('b2000000-0000-0000-0000-000000000002', 'permanent_ban', 'scam');
  after_bal := public.ledger_balance('b1000000-0000-0000-0000-000000000001', 'dam');
  -- 실제 원장에서 빠진 예약(63담)만 돌아온다 (937 은 테스트용 가상 기록)
  if after_bal - before_bal <> 63 + 937 then
    raise exception 'FAIL: refund % ', after_bal - before_bal;
  end if;
  raise notice 'ok: holds with a banned partner are refunded';
end $$;

-- ---------------------------------------------------------------- 공통 규칙: A·B 과금·한도 함수는 성별을 참조하지 않는다
do $$
declare f text;
begin
  foreach f in array array['pricing_charge_b', 'consume_translation_quota', 'daily_pick_quota', 'translation_limit',
                           'my_entitlements', 'claim_daily_reward', 'assign_pricing_policy', 'pin_conversation_policy',
                           'release_pricing_holds', 'consume_opener'] loop
    if pg_get_functiondef(('public.' || f)::regproc) ~* 'gender' then
      raise exception 'FAIL: % references gender', f;
    end if;
  end loop;
  if pg_get_functiondef('public.pricing_c_role'::regproc) !~* 'gender' then
    raise exception 'FAIL: gender check moved out of pricing_c_role';
  end if;
  raise notice 'ok: only pricing_c_role (policy C) reads gender';
end $$;

-- ---------------------------------------------------------------- C: 관문 2개 + 실측 값 버전 → 배정 가능
do $$
declare v_id bigint;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000a', true);
  begin
    perform public.admin_create_pricing_draft('C', '{"message_cost":null,"point_rate_pct":50,"signup_bonus":100,"daily_picks":5,"daily_translations":30}');
    raise exception 'FAIL: C draft without message_cost';
  exception when sqlstate '22023' then null;
  end;
  v_id := public.admin_create_pricing_draft('C', '{"message_cost":10,"point_rate_pct":50,"signup_bonus":100,"daily_picks":5,"daily_translations":30}', '실측값');
  perform public.admin_set_pricing_gate('legal', true, '법무 검토 완료 (테스트)');
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000b', true);
  perform public.admin_approve_pricing_version(v_id);
  begin
    perform public.admin_set_pricing_rule('KR', 0, 100, false);
    raise exception 'FAIL: C opened with one gate';
  exception when sqlstate 'P0423' then null;
  end;
  perform public.admin_set_pricing_gate('store', true, '스토어 사전 문의 회신 (테스트)');
  perform public.admin_set_pricing_rule('KR', 0, 100, false);
  perform public.admin_set_pricing_rule('VN', 0, 100, false);
  raise notice 'ok: C opens only with both gates and a measured version';
end $$;

select pg_temp.verify('c1000000-0000-0000-0000-000000000001', 'KR', 'male', 'm3');
select pg_temp.verify('c2000000-0000-0000-0000-000000000002', 'VN', 'female', 'f3');

-- 풀 분리: C 는 B 사용자에게 좋아요 불가, 추천에도 섞이지 않음
do $$ begin
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', 'c1000000-0000-0000-0000-000000000001', true);
    insert into public.likes (from_id, to_id) values ('c1000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000004');
    raise exception 'FAIL: cross-pool like';
  exception when insufficient_privilege then null;
  end;
end $$;
do $$
declare n int; mixed int;
begin
  n := public.generate_daily_picks();
  select count(*) into mixed from public.daily_picks d
  where public.pricing_pool(d.user_id) <> public.pricing_pool(d.target_id);
  if n = 0 or mixed > 0 then raise exception 'FAIL: picks % mixed %', n, mixed; end if;
  raise notice 'ok: C users meet only C users (likes and daily picks)';
end $$;

-- C: 남성 메시지마다 핀 차감 + 여성 포인트 적립, 여성은 무료, 잔액 부족 시 거절
do $$ begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'c1000000-0000-0000-0000-000000000001', true);
  if (public.claim_daily_reward()->>'granted')::int <> 100 then raise exception 'FAIL: C signup pins'; end if;
  insert into public.likes (from_id, to_id, opener_text)
  values ('c1000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000002', 'hi');
  reset role;
end $$;
insert into public.likes (from_id, to_id) values ('c2000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-000000000001');
select pg_temp.send('c2000000-0000-0000-0000-000000000002', 'female free');
select pg_temp.send('c1000000-0000-0000-0000-000000000001', 'male pays');
do $$
declare e jsonb;
begin
  if public.ledger_balance('c1000000-0000-0000-0000-000000000001', 'pin') <> 80
     or public.ledger_balance('c2000000-0000-0000-0000-000000000002', 'point') <> 10
     or public.ledger_balance('c2000000-0000-0000-0000-000000000002', 'pin') <> 0 then
    raise exception 'FAIL: C balances m3=% f3 point=%',
      public.ledger_balance('c1000000-0000-0000-0000-000000000001', 'pin'),
      public.ledger_balance('c2000000-0000-0000-0000-000000000002', 'point');
  end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'c2000000-0000-0000-0000-000000000002', true);
  e := public.my_entitlements();
  if e->>'pricing_policy' <> 'C' or e->'pricing_rules'->>'role' <> 'earner' or (e->>'point')::int <> 10 then
    raise exception 'FAIL: C entitlements %', e;
  end if;
  raise notice 'ok: C charges payer gender per message, earner gets points, earner sends free';
end $$;
do $$
declare i int;
begin
  for i in 1..8 loop perform pg_temp.send('c1000000-0000-0000-0000-000000000001', 'm ' || i); end loop;
  begin
    perform pg_temp.send('c1000000-0000-0000-0000-000000000001', 'broke');
    raise exception 'FAIL: sent without pins';
  exception when sqlstate 'P0402' then null;
  end;
  if exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname ~* '(cash|withdraw|exchange|payout)') then
    raise exception 'FAIL: a cash-out function exists';
  end if;
  raise notice 'ok: C stops at zero pins, no cash-out path exists';
end $$;

-- 관문 취소 → 모든 시장 C 비율 0, 이미 배정된 사람은 유지
do $$ begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000a', true);
  perform public.admin_set_pricing_gate('store', false, '스토어 정책 재검토');
end $$;
do $$ begin
  if exists (select 1 from public.pricing_assignment_rules where c_share > 0) then raise exception 'FAIL: C share kept after revoke'; end if;
  if public.pricing_policy_of('c1000000-0000-0000-0000-000000000001') <> 'C' then raise exception 'FAIL: assigned C user moved'; end if;
  raise notice 'ok: revoking a gate closes C to new users';
end $$;

-- ---------------------------------------------------------------- 기존 사용자 선택(A ↔ B)은 시장이 열어 둘 때만
do $$ begin
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', 'c0000000-0000-0000-0000-000000000000', true);
    perform public.choose_pricing_policy('B');
    raise exception 'FAIL: opt-in while closed';
  exception when insufficient_privilege then null;
  end;
end $$;
do $$ begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000a', true);
  perform public.admin_set_pricing_rule('KR', 0, 0, true);
  perform set_config('request.jwt.claim.sub', 'c0000000-0000-0000-0000-000000000000', true);
  if public.choose_pricing_policy('B') <> 'B' then raise exception 'FAIL: opt-in'; end if;
  begin
    perform public.choose_pricing_policy('C');
    raise exception 'FAIL: user chose C';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok: existing users opt into B only where allowed, never C';
end $$;

-- ---------------------------------------------------------------- 가드레일: B 환불률 2% 이상 → 신규 배정 자동 중지 + 감사 기록
do $$ begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000a', true);
  perform public.admin_set_pricing_rule('KR', 50, 0, true);
end $$;
insert into public.purchases (user_id, store, product_id, tx_id, purchased_at, refunded_at)
select 'b1000000-0000-0000-0000-000000000001', 'play_store', 'sodam_dam_1100', 'gr-' || i, now() - interval '1 day',
       case when i = 1 then now() else null end
from generate_series(1, 20) i;
do $$
declare stopped jsonb; o jsonb;
begin
  stopped := public.pricing_guardrail_check();
  if stopped <> '["B"]'::jsonb or exists (select 1 from public.pricing_assignment_rules where b_share > 0) then
    raise exception 'FAIL: guardrail %', stopped;
  end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000b', true);
  o := public.admin_pricing_overview();
  if jsonb_array_length(o->'policies') <> 3 or o->'audit'->0->>'action' <> 'guardrail_stop'
     or (o->'policies'->1->>'refunds_28d')::int <> 1 then
    raise exception 'FAIL: overview %', o;
  end if;
  begin
    update public.pricing_audit_log set action = 'x';
    raise exception 'FAIL: audit log editable';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok: refund guardrail stops B assignment, overview + append-only audit';
end $$;

\echo 'ALL PRICING TESTS PASSED'
