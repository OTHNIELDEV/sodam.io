-- =============================================================================
-- 소개 수정 상한: 본인이 하루(KST) 10번까지
--   소개를 저장할 때마다 translate-bio(Claude Haiku) 호출이 1회 나간다.
--   1건 비용은 작지만 반복 수정으로 호출을 무한히 늘릴 수 없게 DB 에서 막는다.
--   - 실제로 내용이 바뀐 저장만 센다 (같은 내용 재저장·닉네임 등 다른 칸 수정은 제외)
--   - 본인 요청만 센다: 운영자·service_role 의 수정(예: 검수로 소개 삭제)은 막지 않는다
--   - 초과 시 저장 자체를 거절 (errcode P0429, hint 'bio_edit_limit') → 앱은 내일 다시 시도 안내
-- =============================================================================

create table public.bio_edit_usage (
  user_id uuid not null references public.users (id) on delete cascade,
  day     date not null,
  count   integer not null default 0,
  primary key (user_id, day)
);
alter table public.bio_edit_usage enable row level security;
create policy bio_edit_usage_select_self on public.bio_edit_usage for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.bio_edit_usage from anon;
revoke insert, update, delete, truncate on public.bio_edit_usage from authenticated;

create or replace function public.limit_bio_edits()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_limit constant int := 10;
  v_day   date := (now() at time zone 'Asia/Seoul')::date;
  v_count int;
begin
  if tg_op = 'UPDATE' and new.bio is not distinct from old.bio then
    return new;
  end if;
  if new.bio is null or btrim(new.bio) = '' then
    return new;  -- 소개를 비우는 것은 번역 호출이 없으므로 세지 않는다
  end if;
  if (select auth.uid()) is distinct from new.user_id then
    return new;  -- 본인 요청이 아님 (운영자·서버)
  end if;

  insert into public.bio_edit_usage (user_id, day, count) values (new.user_id, v_day, 1)
  on conflict (user_id, day) do update
    set count = public.bio_edit_usage.count + 1
    where public.bio_edit_usage.count < v_limit
  returning count into v_count;

  if v_count is null then
    raise exception 'bio edit limit reached (% per day)', v_limit
      using errcode = 'P0429', hint = 'bio_edit_limit';
  end if;
  return new;
end $$;
revoke execute on function public.limit_bio_edits() from public, anon, authenticated;

create trigger profiles_limit_bio_edits before insert or update of bio on public.profiles
  for each row execute function public.limit_bio_edits();
