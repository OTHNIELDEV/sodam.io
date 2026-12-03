-- =============================================================================
-- 프로필 소개 자동 번역
--   처음 보는 KR↔VN 상대의 소개를 읽을 수 있어야 좋아요가 나온다 (1차 시장 전환율 지표).
--   - 소개(bio)가 저장되면 pg_net 으로 translate-bio Edge Function 을 부른다 → 활성 시장 언어 + 영어로 번역
--   - 작성자당 1회 번역해 모든 열람자가 공유한다: 열람자의 번역 한도(무료 30회)에는 포함하지 않음
--   - 소개가 바뀌면 이전 번역은 즉시 지우고, 늦게 도착한 옛 번역은 해시 불일치로 버린다
--   - 열람 권한은 프로필과 같다 (본인 / 서로 인증 + 차단 아님)
-- =============================================================================

create table public.profile_bio_translations (
  user_id     uuid not null references public.profiles (user_id) on delete cascade,
  target_lang text not null check (target_lang ~ '^[a-z]{2}$'),
  bio         text not null check (char_length(bio) <= 2000),
  source_lang text,
  source_hash text not null,
  model       text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, target_lang)
);
comment on column public.profile_bio_translations.source_hash is '번역 당시 원문의 bio_hash(). 현재 소개와 다르면 저장되지 않는다';

-- 원문 식별용 해시 (Edge Function 은 같은 값을 SHA-256(UTF-8) 로 계산)
create or replace function public.bio_hash(b text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(b, 'UTF8')), 'hex');
$$;

-- 늦게 도착한 옛 번역 차단: 저장 시점의 소개와 해시가 다르면 조용히 버린다
create or replace function public.bio_translation_is_current()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.user_id = new.user_id and p.bio is not null and public.bio_hash(p.bio) = new.source_hash
  ) then
    return null;
  end if;
  return new;
end $$;
create trigger profile_bio_translations_current before insert or update on public.profile_bio_translations
  for each row execute function public.bio_translation_is_current();

-- Edge Function 비동기 호출 (Vault 의 URL·공유 비밀 사용, 없으면 아무것도 하지 않음 — 로컬 순수 Postgres 테스트 포함)
create or replace function public.call_edge_function(fn text, body jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_url    text;
  v_secret text;
begin
  if to_regclass('vault.decrypted_secrets') is null or to_regnamespace('net') is null then
    return false;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'sodam_project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'sodam_db_webhook_secret';
  if v_url is null or v_secret is null then
    return false;
  end if;
  perform net.http_post(
    url     := v_url || '/functions/v1/' || fn,
    body    := body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    timeout_milliseconds := 20000
  );
  return true;
end $$;

-- 소개 저장 → 옛 번역 삭제 → 새 번역 요청
create or replace function public.handle_bio_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.bio is not distinct from old.bio then
      return new;
    end if;
    delete from public.profile_bio_translations where user_id = new.user_id;
  end if;
  if new.bio is not null and btrim(new.bio) <> '' then
    perform public.call_edge_function(
      'translate-bio',
      jsonb_build_object('user_id', new.user_id, 'source_hash', public.bio_hash(new.bio))
    );
  end if;
  return new;
end $$;
create trigger profiles_bio_translate after insert or update of bio on public.profiles
  for each row execute function public.handle_bio_change();

-- 번역이 없는 소개를 다시 요청 (기존 회원 일괄 처리, 로컬 시드 후, Edge Function 장애 복구용)
create or replace function public.backfill_bio_translations(p_limit int default 500)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select p.user_id, p.bio from public.profiles p
    where p.bio is not null and btrim(p.bio) <> ''
      and not exists (
        select 1 from public.profile_bio_translations t
        where t.user_id = p.user_id and t.source_hash = public.bio_hash(p.bio)
      )
    order by p.updated_at desc
    limit p_limit
  loop
    if public.call_edge_function('translate-bio', jsonb_build_object('user_id', r.user_id, 'source_hash', public.bio_hash(r.bio))) then
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- -----------------------------------------------------------------------------
-- 권한: 읽기는 프로필을 볼 수 있는 사람만, 쓰기는 Edge Function(service_role)만
-- -----------------------------------------------------------------------------
alter table public.profile_bio_translations enable row level security;

create policy bio_translations_select on public.profile_bio_translations for select to authenticated
  using (exists (select 1 from public.profiles p where p.user_id = profile_bio_translations.user_id));

revoke all on public.profile_bio_translations from anon;
revoke insert, update, delete, truncate on public.profile_bio_translations from authenticated;

revoke execute on function public.bio_hash(text)                     from public, anon, authenticated;
revoke execute on function public.bio_translation_is_current()       from public, anon, authenticated;
revoke execute on function public.call_edge_function(text, jsonb)    from public, anon, authenticated;
revoke execute on function public.handle_bio_change()                from public, anon, authenticated;
revoke execute on function public.backfill_bio_translations(int)     from public, anon, authenticated;
