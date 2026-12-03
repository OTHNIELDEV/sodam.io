-- =============================================================================
-- 소담(SODAM) 초기 스키마
-- 근거: 제안서 7장 '데이터 모델과 핵심 플로우', 8장 '신뢰·안전'
-- 원칙
--   1) 앱/웹은 Supabase 에만 직접 연결, 권한은 전부 RLS 로 강제
--   2) 돈(원장)과 신고 증거는 추가 전용(append-only) — UPDATE/DELETE 트리거로 차단
--   3) 신분증·셀카 원본은 저장하지 않음 (dedupe_hash 만 보관)
--   4) 위치는 동 단위 region_code 까지만, 연락처는 수집하지 않음
-- =============================================================================

create extension if not exists vector with schema extensions;

-- -----------------------------------------------------------------------------
-- Enums (packages/shared/src/domain.ts 와 동기화)
-- -----------------------------------------------------------------------------
create type public.user_status        as enum ('active', 'suspended', 'banned', 'deleted');
create type public.verification_method as enum ('kr_phone', 'passport_ekyc');
create type public.verification_result as enum ('pending', 'passed', 'failed');
create type public.gender             as enum ('male', 'female', 'nonbinary');
create type public.intent             as enum ('language_exchange', 'friendship', 'dating');
create type public.message_type       as enum ('text', 'image', 'voice', 'system');
create type public.safety_flag        as enum ('money_request', 'external_messenger', 'sexual_coercion');
create type public.moderation_status  as enum ('pending', 'approved', 'rejected');
create type public.report_reason      as enum ('spam', 'scam', 'sexual', 'harassment', 'underage', 'fake_profile', 'other');
create type public.report_status      as enum ('open', 'reviewing', 'actioned', 'dismissed');
create type public.sanction_type      as enum ('warning', 'suspend_7d', 'permanent_ban');
create type public.store              as enum ('app_store', 'play_store', 'web');
create type public.subscription_status as enum ('active', 'grace', 'cancelled', 'expired', 'refunded');

-- -----------------------------------------------------------------------------
-- 공통 유틸
-- -----------------------------------------------------------------------------
create or replace function public.forbid_mutation()
returns trigger language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end $$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- -----------------------------------------------------------------------------
-- 0. markets — 서비스 국가. 1차 시장은 한국(KR)·베트남(VN) 한 쌍으로 시작
--    2차 확장(JP, 영어권)은 행 추가 + enabled 전환만으로 가능 (스키마 변경 불필요)
-- -----------------------------------------------------------------------------
create table public.markets (
  code        char(2) primary key,
  name        text not null,
  ui_locale   text not null,
  enabled     boolean not null default false,
  launched_at timestamptz
);
insert into public.markets (code, name, ui_locale, enabled) values
  ('KR', 'South Korea', 'ko', true),
  ('VN', 'Vietnam',     'vi', true),
  ('JP', 'Japan',       'ja', false);

create or replace function public.is_enabled_market(c text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.markets where code = upper(c) and enabled);
$$;

-- -----------------------------------------------------------------------------
-- 1. users — auth.users 와 1:1. 클라이언트는 읽기만 가능(상태 변경은 서버 전용)
-- -----------------------------------------------------------------------------
create table public.users (
  id                uuid primary key references auth.users (id) on delete cascade,
  phone_hash        text unique,
  country           char(2),
  adult_verified_at timestamptz,
  status            public.user_status not null default 'active',
  created_at        timestamptz not null default now()
);
comment on column public.users.phone_hash is '정규화된 전화번호의 HMAC. 원문 미보관';

-- 가입 시 users 행 자동 생성
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 2. verifications — 본인확인 결과. 원본 서류는 보관하지 않음
-- -----------------------------------------------------------------------------
create table public.verifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  method      public.verification_method not null,
  dedupe_hash text not null,               -- 중복가입·재가입 차단용 (이름+생년월일+CI 등의 HMAC)
  result      public.verification_result not null default 'pending',
  provider_ref text,
  verified_at timestamptz,
  created_at  timestamptz not null default now()
);
-- 같은 사람이 두 계정으로 통과할 수 없음
create unique index verifications_dedupe_passed_uq
  on public.verifications (dedupe_hash) where result = 'passed';
create index verifications_user_idx on public.verifications (user_id);

-- -----------------------------------------------------------------------------
-- 3. profiles
-- -----------------------------------------------------------------------------
create table public.profiles (
  user_id            uuid primary key references public.users (id) on delete cascade,
  nickname           text not null check (char_length(nickname) between 1 and 20),
  birth_year         smallint not null check (birth_year between 1920 and 2100),  -- 만 19세 검사는 트리거
  gender             public.gender not null,
  languages          text[] not null default '{}',   -- 사용 언어 (ISO 639-1), 첫 번째가 모국어
  learning_languages text[] not null default '{}',   -- 학습 중인 언어
  intents            public.intent[] not null default '{}',
  interests          text[] not null default '{}',
  bio                text check (char_length(bio) <= 500),
  bio_embedding      extensions.vector(1024),        -- 임베딩 모델 확정 시 차원 조정
  country            char(2) not null,
  region_code        text,                            -- 동 단위 행정코드까지만
  voice_intro_key    text,                            -- R2 object key
  translation_enabled boolean not null default true,
  ai_assist_enabled  boolean not null default true,
  last_active_at     timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint profiles_languages_nonempty check (cardinality(languages) >= 1)
);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- 성인 전용: 만 19세 미만 프로필 생성 차단 (최종 판단은 본인확인 결과 adult_verified_at)
create or replace function public.profiles_adult_only()
returns trigger language plpgsql as $$
begin
  if extract(year from now())::int - new.birth_year < 19 then
    raise exception 'SODAM is for adults (19+) only' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger profiles_adult_only before insert or update of birth_year on public.profiles
  for each row execute function public.profiles_adult_only();
create index profiles_country_idx on public.profiles (country);
create index profiles_intents_gin on public.profiles using gin (intents);
create index profiles_languages_gin on public.profiles using gin (languages);

-- -----------------------------------------------------------------------------
-- 4. photos — AI 사전 검수 통과 전에는 비노출
-- -----------------------------------------------------------------------------
create table public.photos (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.users (id) on delete cascade,
  r2_key            text not null unique,
  position          smallint not null default 0 check (position between 0 and 5),
  moderation_status public.moderation_status not null default 'pending',
  is_private        boolean not null default false,
  created_at        timestamptz not null default now(),
  unique (user_id, position)
);

-- -----------------------------------------------------------------------------
-- 5. blocks
-- -----------------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.users (id) on delete cascade,
  blocked_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

-- -----------------------------------------------------------------------------
-- 6. daily_picks — 새벽 배치(generate_daily_picks)가 생성
-- -----------------------------------------------------------------------------
create table public.daily_picks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  target_id  uuid not null references public.users (id) on delete cascade,
  pick_date  date not null,
  score      real not null,
  seen_at    timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, target_id, pick_date),
  check (user_id <> target_id)
);
create index daily_picks_user_date_idx on public.daily_picks (user_id, pick_date);
create index daily_picks_target_date_idx on public.daily_picks (target_id, pick_date);

-- -----------------------------------------------------------------------------
-- 7. likes — 수락 전 1회 인사 메시지(opener_text) 포함 가능
-- -----------------------------------------------------------------------------
create table public.likes (
  id          uuid primary key default gen_random_uuid(),
  from_id     uuid not null references public.users (id) on delete cascade,
  to_id       uuid not null references public.users (id) on delete cascade,
  opener_text text check (char_length(opener_text) <= 300),
  created_at  timestamptz not null default now(),
  unique (from_id, to_id),
  check (from_id <> to_id)
);
create index likes_to_idx on public.likes (to_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 8. matches / 9. conversations — 상호 수락 시에만 생성 (랜덤 대화 없음: 애플 1.2 대응)
-- -----------------------------------------------------------------------------
create table public.matches (
  id         uuid primary key default gen_random_uuid(),
  user_a     uuid not null references public.users (id) on delete cascade,
  user_b     uuid not null references public.users (id) on delete cascade,
  matched_at timestamptz not null default now(),
  closed_at  timestamptz,
  closed_by  uuid references public.users (id),
  unique (user_a, user_b),
  check (user_a < user_b)
);
create index matches_user_b_idx on public.matches (user_b);

create table public.conversations (
  id              uuid primary key default gen_random_uuid(),
  match_id        uuid not null unique references public.matches (id) on delete cascade,
  last_message_at timestamptz,
  created_at      timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 10. messages
--   제안서는 월별 파티셔닝을 명시했으나, Realtime(postgres_changes) 호환성과 FK 단순성을 위해
--   MVP 는 단일 테이블 + (conversation_id, created_at) 인덱스로 시작한다.
--   월 메시지 수천만 건 도달 시 pg_partman 으로 전환 (docs/ARCHITECTURE.md 참고)
-- -----------------------------------------------------------------------------
create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references public.users (id) on delete cascade,
  type            public.message_type not null default 'text',
  body            text check (char_length(body) <= 2000),
  media_key       text,
  source_lang     text,
  safety_flags    public.safety_flag[] not null default '{}',
  read_at         timestamptz,
  created_at      timestamptz not null default now(),
  check (
    (type = 'text' and body is not null) or
    (type in ('image', 'voice') and media_key is not null) or
    (type = 'system')
  )
);
create index messages_conversation_created_idx on public.messages (conversation_id, created_at desc);

-- 11. 번역 캐시 — 말풍선 × 대상 언어
create table public.message_translations (
  message_id   uuid not null references public.messages (id) on delete cascade,
  target_lang  text not null,
  text         text not null,
  cultural_note text,
  model        text not null,
  created_at   timestamptz not null default now(),
  primary key (message_id, target_lang)
);

-- -----------------------------------------------------------------------------
-- 12. reports — snapshot 은 추가 전용. 상태 변경만 서버(service_role)에서 허용
-- -----------------------------------------------------------------------------
create table public.reports (
  id              uuid primary key default gen_random_uuid(),
  reporter_id     uuid not null references public.users (id) on delete cascade,
  target_id       uuid not null references public.users (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete set null,
  message_ids     uuid[] not null default '{}',
  reason          public.report_reason not null,
  detail          text check (char_length(detail) <= 1000),
  snapshot        jsonb not null default '{}'::jsonb,
  status          public.report_status not null default 'open',
  created_at      timestamptz not null default now(),
  check (reporter_id <> target_id)
);
create index reports_status_idx on public.reports (status, created_at);

create or replace function public.reports_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'reports are append-only' using errcode = '42501';
  end if;
  if new.snapshot is distinct from old.snapshot
     or new.message_ids is distinct from old.message_ids
     or new.reporter_id is distinct from old.reporter_id
     or new.target_id is distinct from old.target_id then
    raise exception 'report evidence is immutable' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger reports_guard before update or delete on public.reports
  for each row execute function public.reports_guard();

-- 신고 시 해당 대화 구간을 증거로 보존 (클라이언트가 보낸 내용이 아니라 DB 원본을 복사)
create or replace function public.reports_capture_snapshot()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if cardinality(new.message_ids) > 0 then
    new.snapshot := jsonb_build_object(
      'captured_at', now(),
      'messages', coalesce((
        select jsonb_agg(to_jsonb(m) order by m.created_at)
        from public.messages m
        where m.id = any (new.message_ids)
          and m.conversation_id = new.conversation_id  -- 다른 대화방 메시지는 증거로 끌어올 수 없음
      ), '[]'::jsonb)
    );
  end if;
  return new;
end $$;
create trigger reports_capture_snapshot before insert on public.reports
  for each row execute function public.reports_capture_snapshot();

-- 검수 대기열: 신고 + AI 자동 탐지 (3단 검수: AI 분류 → 운영자 판단 → 제재)
create table public.moderation_queue (
  id          uuid primary key default gen_random_uuid(),
  source      text not null check (source in ('report', 'auto_message', 'auto_photo')),
  report_id   uuid references public.reports (id) on delete cascade,
  message_id  uuid references public.messages (id) on delete cascade,
  photo_id    uuid references public.photos (id) on delete cascade,
  flags       public.safety_flag[] not null default '{}',
  ai_summary  text,
  priority    smallint not null default 3 check (priority between 1 and 5),
  status      text not null default 'pending' check (status in ('pending', 'in_review', 'resolved')),
  resolved_by uuid references public.users (id),
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create index moderation_queue_pending_idx on public.moderation_queue (status, priority, created_at);

create or replace function public.enqueue_report()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.moderation_queue (source, report_id, priority)
  values ('report', new.id, case when new.reason in ('underage', 'scam', 'sexual') then 1 else 3 end);
  return new;
end $$;
create trigger reports_enqueue after insert on public.reports
  for each row execute function public.enqueue_report();

-- 13. sanctions — 제재 이력 (추가 전용)
create table public.sanctions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  type       public.sanction_type not null,
  reason     text not null,
  report_id  uuid references public.reports (id),
  issued_by  uuid references public.users (id),
  starts_at  timestamptz not null default now(),
  ends_at    timestamptz,
  created_at timestamptz not null default now()
);
create index sanctions_user_idx on public.sanctions (user_id, created_at desc);
create trigger sanctions_append_only before update or delete on public.sanctions
  for each row execute function public.forbid_mutation();

-- -----------------------------------------------------------------------------
-- 14. 결제 — subscriptions / purchases / ledger_entries (RevenueCat 웹훅이 갱신)
-- -----------------------------------------------------------------------------
create table public.subscriptions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  store          public.store not null,
  product_id     text not null,
  plan           text not null check (plan in ('plus', 'premium')),
  original_tx_id text not null unique,
  status         public.subscription_status not null,
  expires_at     timestamptz,
  updated_at     timestamptz not null default now()
);
create index subscriptions_user_idx on public.subscriptions (user_id, expires_at desc);

create table public.purchases (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  store          public.store not null,
  product_id     text not null,
  tx_id          text not null unique,
  original_tx_id text,
  purchased_at   timestamptz not null,
  refunded_at    timestamptz,
  raw_event      jsonb not null default '{}'::jsonb
);

create table public.ledger_entries (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.users (id) on delete cascade,
  item       text not null check (item in ('opener', 'boost')),
  delta      integer not null check (delta <> 0),
  reason     text not null,             -- purchase | refund | consume | grant | referral
  ref_id     text,
  created_at timestamptz not null default now(),
  unique (reason, ref_id, item)          -- 웹훅 재전송 시 멱등
);
create index ledger_user_item_idx on public.ledger_entries (user_id, item);
create trigger ledger_append_only before update or delete on public.ledger_entries
  for each row execute function public.forbid_mutation();

-- 잔액은 합계로 계산
create view public.item_balances with (security_invoker = true) as
  select user_id, item, sum(delta)::int as balance
  from public.ledger_entries
  group by user_id, item;

-- 동의 이력 (개인정보 처리방침, 국외 이전·번역 API 전송 고지, 위치정보, 마케팅)
create table public.consents (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.users (id) on delete cascade,
  kind       text not null check (kind in ('terms', 'privacy', 'cross_border_ai', 'location', 'marketing')),
  version    text not null,
  granted    boolean not null,
  created_at timestamptz not null default now()
);
create index consents_user_kind_idx on public.consents (user_id, kind, created_at desc);
create trigger consents_append_only before update or delete on public.consents
  for each row execute function public.forbid_mutation();

-- 랜딩페이지 사전 대기자 명단 (국가·성별 비율을 맞춰 순차 초대)
create table public.waitlist (
  id         uuid primary key default gen_random_uuid(),
  email      text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  locale     text not null default 'ko' check (locale in ('ko', 'vi', 'en')),
  country    char(2),
  gender     public.gender,
  intent     public.intent,
  referrer   text check (char_length(referrer) <= 200),
  invited_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index waitlist_email_uq on public.waitlist (lower(email));

-- =============================================================================
-- 권한 헬퍼 (security definer — RLS 재귀 방지)
-- =============================================================================
create or replace function public.is_verified_active(uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.users u
    where u.id = uid and u.adult_verified_at is not null and u.status = 'active'
  );
$$;

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function public.is_match_member(mid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.matches m
    where m.id = mid and (select auth.uid()) in (m.user_a, m.user_b)
  );
$$;

create or replace function public.is_conversation_member(cid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversations c
    join public.matches m on m.id = c.match_id
    where c.id = cid and (select auth.uid()) in (m.user_a, m.user_b)
  );
$$;

-- 대화 가능 여부: 참여자 + 매치 유지 중 + 상호 차단 없음 + 본인 계정 활성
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
  );
$$;

-- =============================================================================
-- 상호 수락 → 매치 + 대화방 생성
-- =============================================================================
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
      -- 수락 전 인사 메시지를 대화방 첫 메시지로 이관
      insert into public.messages (conversation_id, sender_id, type, body, created_at)
        select v_conv_id, l.from_id, 'text', l.opener_text, l.created_at
        from public.likes l
        where l.opener_text is not null
          and ((l.from_id = new.from_id and l.to_id = new.to_id)
            or (l.from_id = new.to_id and l.to_id = new.from_id))
        order by l.created_at;
    end if;
  end if;
  return new;
end $$;
create trigger likes_after_insert after insert on public.likes
  for each row execute function public.handle_like();

create or replace function public.bump_conversation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end $$;
create trigger messages_bump_conversation after insert on public.messages
  for each row execute function public.bump_conversation();

-- 차단 시 매치 종료
create or replace function public.handle_block()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.matches
     set closed_at = coalesce(closed_at, now()), closed_by = coalesce(closed_by, new.blocker_id)
   where user_a = least(new.blocker_id, new.blocked_id)
     and user_b = greatest(new.blocker_id, new.blocked_id);
  return new;
end $$;
create trigger blocks_after_insert after insert on public.blocks
  for each row execute function public.handle_block();

-- 클라이언트가 바꿀 수 없는 컬럼 보호 (service_role 은 통과)
create or replace function public.guard_client_columns()
returns trigger language plpgsql as $$
begin
  -- 이 트리거 함수는 security invoker 이므로 current_user 는 요청 역할이다.
  -- service_role(Edge Function)과 security definer 함수(소유자 postgres)는 통과.
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_table_name = 'photos' then
    if tg_op = 'INSERT' then
      new.moderation_status := 'pending';
    elsif new.moderation_status is distinct from old.moderation_status or new.r2_key is distinct from old.r2_key then
      raise exception 'photos.moderation_status/r2_key are server-managed' using errcode = '42501';
    end if;
  elsif tg_table_name = 'messages' then
    if tg_op = 'INSERT' then
      new.safety_flags := '{}';
      new.read_at := null;
      new.created_at := now();
    elsif new.body is distinct from old.body or new.safety_flags is distinct from old.safety_flags
       or new.sender_id is distinct from old.sender_id or new.conversation_id is distinct from old.conversation_id
       or new.media_key is distinct from old.media_key then
      raise exception 'messages are immutable except read_at' using errcode = '42501';
    end if;
  elsif tg_table_name = 'matches' then
    if new.user_a is distinct from old.user_a or new.user_b is distinct from old.user_b
       or new.matched_at is distinct from old.matched_at
       or (old.closed_at is not null and new.closed_at is distinct from old.closed_at) then
      raise exception 'only closing a match is allowed' using errcode = '42501';
    end if;
    new.closed_by := (select auth.uid());
  elsif tg_table_name = 'daily_picks' then
    if new.score is distinct from old.score or new.target_id is distinct from old.target_id
       or new.pick_date is distinct from old.pick_date then
      raise exception 'only seen_at is client-writable' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger photos_guard before insert or update on public.photos
  for each row execute function public.guard_client_columns();
create trigger messages_guard before insert or update on public.messages
  for each row execute function public.guard_client_columns();
create trigger matches_guard before update on public.matches
  for each row execute function public.guard_client_columns();
create trigger daily_picks_guard before update on public.daily_picks
  for each row execute function public.guard_client_columns();

-- =============================================================================
-- RLS
-- =============================================================================
alter table public.markets              enable row level security;
alter table public.users                enable row level security;
alter table public.verifications        enable row level security;
alter table public.profiles             enable row level security;
alter table public.photos               enable row level security;
alter table public.blocks               enable row level security;
alter table public.daily_picks          enable row level security;
alter table public.likes                enable row level security;
alter table public.matches              enable row level security;
alter table public.conversations        enable row level security;
alter table public.messages             enable row level security;
alter table public.message_translations enable row level security;
alter table public.reports              enable row level security;
alter table public.moderation_queue     enable row level security;
alter table public.sanctions            enable row level security;
alter table public.subscriptions        enable row level security;
alter table public.purchases            enable row level security;
alter table public.ledger_entries       enable row level security;
alter table public.consents             enable row level security;
alter table public.waitlist             enable row level security;

-- markets: 누구나 읽기 (가입 화면의 국가 선택지)
create policy markets_select_all on public.markets for select to anon, authenticated using (true);

-- users: 본인만 읽기
create policy users_select_self on public.users for select to authenticated
  using (id = (select auth.uid()));

-- verifications: 본인 결과만 읽기 (생성·갱신은 Edge Function)
create policy verifications_select_self on public.verifications for select to authenticated
  using (user_id = (select auth.uid()));

-- profiles: 인증 전에는 타인 프로필 열람 불가
create policy profiles_select on public.profiles for select to authenticated
  using (
    user_id = (select auth.uid())
    or (
      public.is_verified_active((select auth.uid()))
      and public.is_verified_active(user_id)
      and not public.is_blocked_between((select auth.uid()), user_id)
    )
  );
create policy profiles_insert_self on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_enabled_market(country));
create policy profiles_update_self on public.profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_enabled_market(country));

-- photos: 본인 전체 / 타인은 검수 통과 + 공개 사진만 (비밀 앨범은 2차)
create policy photos_select on public.photos for select to authenticated
  using (
    user_id = (select auth.uid())
    or (
      moderation_status = 'approved' and not is_private
      and public.is_verified_active((select auth.uid()))
      and not public.is_blocked_between((select auth.uid()), user_id)
    )
  );
create policy photos_insert_self on public.photos for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and r2_key like 'photo/' || (select auth.uid())::text || '/%'   -- media-upload-url 이 발급한 본인 경로만
  );
create policy photos_update_self on public.photos for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy photos_delete_self on public.photos for delete to authenticated
  using (user_id = (select auth.uid()));

-- blocks
create policy blocks_select_self on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy blocks_insert_self on public.blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy blocks_delete_self on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- daily_picks: 본인 것만, seen_at 갱신만
create policy daily_picks_select_self on public.daily_picks for select to authenticated
  using (user_id = (select auth.uid()));
create policy daily_picks_update_self on public.daily_picks for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- likes: 인증 회원만, 차단 관계 제외
create policy likes_select_involved on public.likes for select to authenticated
  using ((select auth.uid()) in (from_id, to_id));
create policy likes_insert_self on public.likes for insert to authenticated
  with check (
    from_id = (select auth.uid())
    and public.is_verified_active(from_id)
    and public.is_verified_active(to_id)
    and not public.is_blocked_between(from_id, to_id)
  );

-- matches / conversations
create policy matches_select_member on public.matches for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));
create policy matches_close_member on public.matches for update to authenticated
  using ((select auth.uid()) in (user_a, user_b)) with check ((select auth.uid()) in (user_a, user_b));
create policy conversations_select_member on public.conversations for select to authenticated
  using (public.is_match_member(match_id));

-- messages
create policy messages_select_member on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id));
create policy messages_insert_member on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and type <> 'system'
    and public.can_send_in_conversation(conversation_id)
  );
-- 읽음 표시: 상대가 보낸 메시지의 read_at 만
create policy messages_mark_read on public.messages for update to authenticated
  using (public.is_conversation_member(conversation_id) and sender_id <> (select auth.uid()))
  with check (public.is_conversation_member(conversation_id) and sender_id <> (select auth.uid()));

create policy translations_select_member on public.message_translations for select to authenticated
  using (exists (
    select 1 from public.messages m
    where m.id = message_id and public.is_conversation_member(m.conversation_id)
  ));

-- reports: 신고만 가능, 본인이 낸 신고만 조회
create policy reports_insert_self on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (conversation_id is null or public.is_conversation_member(conversation_id))
  );
create policy reports_select_self on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()));

-- 본인 제재·결제·원장·동의 이력 조회
create policy sanctions_select_self on public.sanctions for select to authenticated
  using (user_id = (select auth.uid()));
create policy subscriptions_select_self on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
create policy purchases_select_self on public.purchases for select to authenticated
  using (user_id = (select auth.uid()));
create policy ledger_select_self on public.ledger_entries for select to authenticated
  using (user_id = (select auth.uid()));
create policy consents_select_self on public.consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy consents_insert_self on public.consents for insert to authenticated
  with check (user_id = (select auth.uid()));

-- waitlist: 익명 등록만 (조회 불가)
create policy waitlist_insert_anon on public.waitlist for insert to anon, authenticated
  with check (invited_at is null);

-- moderation_queue: 클라이언트 접근 없음 (관리자 콘솔은 service_role 로 서버에서 조회)

-- =============================================================================
-- 컬럼 단위 권한: 클라이언트 UPDATE 가능 컬럼 최소화
-- =============================================================================
revoke update on public.messages from anon, authenticated;
grant  update (read_at) on public.messages to authenticated;
revoke update on public.matches from anon, authenticated;
grant  update (closed_at) on public.matches to authenticated;
revoke update on public.daily_picks from anon, authenticated;
grant  update (seen_at) on public.daily_picks to authenticated;
revoke update on public.photos from anon, authenticated;
grant  update (position, is_private) on public.photos to authenticated;
revoke all on public.moderation_queue from anon, authenticated;
revoke select on public.waitlist from anon, authenticated;

-- =============================================================================
-- 요금제 판단 (수익 원칙은 20261203000100_monetization.sql 참고)
-- =============================================================================
-- 현재 요금제: active/grace 구독 중 가장 높은 등급
create or replace function public.current_plan(uid uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((
    select s.plan from public.subscriptions s
    where s.user_id = uid and s.status in ('active', 'grace')
      and (s.expires_at is null or s.expires_at > now())
    order by case s.plan when 'premium' then 2 when 'plus' then 1 else 0 end desc
    limit 1
  ), 'free');
$$;

-- 하루 추천 수: free 5명 / plus·premium 15명 (성별 무관)
create or replace function public.daily_pick_quota(uid uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select case public.current_plan(uid) when 'free' then 5 else 15 end;
$$;

-- =============================================================================
-- 오늘의 추천 생성 (새벽 배치) — 제안서 7장 '추천 점수'
--   의도 일치 0.35 + 언어 맞물림 0.30 + 관심사 유사도 0.20 + 응답률·최근접속 0.15
--   노출 상한: 한 사람이 하루에 받는 노출 수 제한 / 안전: 미처리 신고 2건 이상 제외
--   가중치는 베타 데이터로 조정
-- =============================================================================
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
      (select count(*) from public.reports r
        where r.target_id = p.user_id and r.status in ('open', 'reviewing')) as open_reports,
      -- 응답률: 최근 30일 받은 좋아요 중 맞좋아요로 응답한 비율 (받은 게 없으면 중립값 0.5)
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
      and them.country <> me.country                       -- 국경 간 연결(KR↔VN)이 핵심 가치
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
revoke execute on function public.generate_daily_picks(date, int) from public, anon, authenticated;

-- 안전 함수는 클라이언트에서 직접 호출 불필요
revoke execute on function public.handle_like() from public, anon, authenticated;

-- =============================================================================
-- Realtime: 대화·번역·매치 변경을 클라이언트로 푸시 (RLS 가 그대로 적용됨)
-- =============================================================================
alter publication supabase_realtime add table public.messages, public.message_translations, public.matches;
