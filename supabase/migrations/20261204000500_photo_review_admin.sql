-- =============================================================================
-- 운영자 사진 검수 + 사용자에게 보여 줄 반려 사유
--   · admins: 운영자 계정 목록 (클라이언트 접근 없음, 대시보드 SQL 로만 추가)
--   · photos.rejection_reason: 사용자가 이해할 수 있는 사유 코드. 'policy' 는 공통 안내
--     (미성년 의심·타인 사진 같은 사유는 그대로 알려 주면 악용되므로 'policy' 로만 표시)
--   · admin_photo_queue() / admin_decide_photo(): 운영자만 호출 가능, 권한 검사는 함수 안에서
--   처리 기준(SLA): 우선순위 1(미성년 의심) 1시간 · 2 24시간 · 나머지 72시간 — 앱 검수 화면이 초과 건을 표시
-- =============================================================================

create table if not exists public.admins (
  user_id    uuid primary key references public.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;  -- 정책 없음 = 클라이언트 접근 불가
revoke all on public.admins from anon, authenticated;
grant select, insert, update, delete on public.admins to service_role;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- 반려 사유
alter table public.photos
  add column if not exists rejection_reason text;
alter table public.photos drop constraint if exists photos_rejection_reason_check;
alter table public.photos add constraint photos_rejection_reason_check check (
  rejection_reason is null
  or (moderation_status = 'rejected' and rejection_reason in (
    'explicit', 'violent_or_hateful', 'contact_info', 'face_not_visible',
    'multiple_people', 'screenshot_or_generated', 'policy'))
);

-- 클라이언트가 사유를 적어 넣지 못하게 (수정은 열 권한상 원래 불가, 등록 때만 막으면 됨)
create or replace function public.photos_clear_review_fields()
returns trigger language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.rejection_reason := null;
  end if;
  return new;
end $$;
drop trigger if exists photos_clear_review_fields on public.photos;
create trigger photos_clear_review_fields before insert on public.photos
  for each row execute function public.photos_clear_review_fields();

-- 운영자 검수 목록: 아직 처리하지 않은 AI 사진 대기열, 우선순위·오래된 순
create or replace function public.admin_photo_queue()
returns table (
  queue_id       uuid,
  photo_id       uuid,
  user_id        uuid,
  r2_key         text,
  photo_position smallint,
  labels         text[],
  ai_summary     text,
  priority       smallint,
  queued_at      timestamptz,
  nickname       text,
  age            int,
  gender         text,
  country        text,
  reference_keys text[]
) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query
    select q.id, p.id, p.user_id, p.r2_key, p.position, q.labels, q.ai_summary, q.priority, q.created_at,
           pr.nickname,
           (extract(year from now() at time zone 'Asia/Seoul')::int - pr.birth_year),
           pr.gender::text, pr.country::text,
           coalesce((select array_agg(o.r2_key order by o.position)
                     from public.photos o
                     where o.user_id = p.user_id and o.id <> p.id and o.moderation_status = 'approved'), '{}')
    from public.moderation_queue q
    join public.photos p on p.id = q.photo_id
    left join public.profiles pr on pr.user_id = p.user_id
    where q.source = 'auto_photo' and q.status <> 'resolved'
    order by q.priority, q.created_at
    limit 100;
end $$;
revoke execute on function public.admin_photo_queue() from public, anon;
grant execute on function public.admin_photo_queue() to authenticated;

-- 운영자 결정: 승인 또는 사유와 함께 반려. 대기열은 처리 완료로 닫는다
create or replace function public.admin_decide_photo(p_queue_id uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_photo uuid;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  select q.photo_id into v_photo
  from public.moderation_queue q
  where q.id = p_queue_id and q.source = 'auto_photo' and q.status <> 'resolved'
  for update;
  if v_photo is null then
    raise exception 'queue item not found or already resolved' using errcode = 'P0002';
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
end $$;
revoke execute on function public.admin_decide_photo(uuid, boolean, text) from public, anon;
grant execute on function public.admin_decide_photo(uuid, boolean, text) to authenticated;
