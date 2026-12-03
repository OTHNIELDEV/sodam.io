-- =============================================================================
-- 수익 원칙: '대화 무과금' (2026-12-03 확정)
--   - 매칭 후 메시지는 어떤 경우에도 원장(ledger)을 차감하지 않는다
--   - 성별에 따라 요금·한도를 달리하지 않는다 (gender 를 참조하는 과금 로직 금지)
--   - 과금 지점은 '발견'(추천 수, 인사 메시지권, 부스트)과 '편의'(번역 무제한, 받은 좋아요 확인)뿐
-- 한도 값은 packages/shared/src/plans.ts 와 동기화
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 번역 사용량 (무료 하루 30회). 번역은 수신자가 읽는 쪽 언어로 만들어지므로 '수신자' 기준으로 센다.
-- Edge Function(service_role)만 호출
-- -----------------------------------------------------------------------------
create table public.translation_usage (
  user_id uuid not null references public.users (id) on delete cascade,
  day     date not null,
  count   integer not null default 0,
  primary key (user_id, day)
);
alter table public.translation_usage enable row level security;
create policy translation_usage_select_self on public.translation_usage for select to authenticated
  using (user_id = (select auth.uid()));

-- 한도 안이면 1 증가 후 true, 초과면 false (원자적)
create or replace function public.consume_translation_quota(uid uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_day   date := (now() at time zone 'Asia/Seoul')::date;
  v_limit int  := case public.current_plan(uid) when 'free' then 30 else null end;
  v_count int;
begin
  insert into public.translation_usage (user_id, day, count) values (uid, v_day, 1)
  on conflict (user_id, day) do update
    set count = public.translation_usage.count + 1
    where v_limit is null or public.translation_usage.count < v_limit
  returning count into v_count;
  return v_count is not null;
end $$;
revoke execute on function public.consume_translation_quota(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 인사 메시지권: 수락 전 첫 메시지(opener_text)를 보낼 때만 1개 차감
-- 좋아요 자체와 매칭 후 대화는 무료
-- -----------------------------------------------------------------------------
create or replace function public.consume_opener()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_balance int;
begin
  if new.opener_text is null or btrim(new.opener_text) = '' then
    new.opener_text := null;
    return new;
  end if;

  -- 동시 요청으로 잔액이 음수가 되지 않도록 사용자 단위 잠금
  perform pg_advisory_xact_lock(hashtext('opener:' || new.from_id::text));
  select coalesce(sum(delta), 0) into v_balance
  from public.ledger_entries where user_id = new.from_id and item = 'opener';

  if v_balance < 1 then
    raise exception 'no opener credits' using errcode = 'P0402', hint = 'purchase_opener';
  end if;

  insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
  values (new.from_id, 'opener', -1, 'consume', new.id::text);
  return new;
end $$;
create trigger likes_consume_opener before insert on public.likes
  for each row execute function public.consume_opener();

-- 받은 좋아요 확인은 유료 편의 기능: 무료 회원은 '누가' 좋아했는지 대신 개수만 본다
create or replace function public.received_likes_count()
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.likes l
  where l.to_id = (select auth.uid())
    and not exists (select 1 from public.likes back where back.from_id = l.to_id and back.to_id = l.from_id);
$$;
grant execute on function public.received_likes_count() to authenticated;

drop policy likes_select_involved on public.likes;
create policy likes_select_sent on public.likes for select to authenticated
  using (from_id = (select auth.uid()));
create policy likes_select_received_paid on public.likes for select to authenticated
  using (to_id = (select auth.uid()) and public.current_plan((select auth.uid())) <> 'free');

-- 요금제별 권한(entitlements) — 앱은 이 함수 하나로 기능 노출을 결정한다
create or replace function public.my_entitlements()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'plan', p.plan,
    'daily_picks',        case p.plan when 'free' then 5 else 15 end,
    'daily_translations', case p.plan when 'free' then 30 else null end,   -- null = 무제한
    'see_who_liked_you',  p.plan <> 'free',
    'read_receipts',      p.plan <> 'free',
    'advanced_filters',   p.plan = 'premium',
    'ai_coach',           p.plan = 'premium',
    'weekly_boost',       p.plan = 'premium',
    'translations_used_today', coalesce((
      select t.count from public.translation_usage t
      where t.user_id = (select auth.uid()) and t.day = (now() at time zone 'Asia/Seoul')::date), 0),
    'openers', coalesce((
      select sum(delta)::int from public.ledger_entries
      where user_id = (select auth.uid()) and item = 'opener'), 0),
    'boosts', coalesce((
      select sum(delta)::int from public.ledger_entries
      where user_id = (select auth.uid()) and item = 'boost'), 0)
  )
  from (select public.current_plan((select auth.uid())) as plan) p;
$$;
grant execute on function public.my_entitlements() to authenticated;
