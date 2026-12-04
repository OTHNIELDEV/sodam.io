-- seed.sql 검증: 두 테스트 계정의 화면 조건과 번역 트리거 연결
\set ON_ERROR_STOP on
do $$
declare
  minjun constant uuid := 'a0000000-0000-4000-8000-000000000001';
  linh   constant uuid := 'a0000000-0000-4000-8000-000000000002';
  n int; e jsonb; first_pick uuid; tr text;
begin
  -- 시드 자체는 번역 요청을 보내지 않는다 (공유 비밀은 시드가 넣지 않음)
  if exists (select 1 from vault.secrets where name = 'sodam_db_webhook_secret') then raise exception 'FAIL: seed stored a webhook secret'; end if;
  select count(*) into n from net._requests;
  if n <> 0 then raise exception 'FAIL: seed dispatched % requests', n; end if;

  -- 민준: Free, 첫 추천 = Linh, 받은 좋아요는 개수(1)만
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', minjun::text, true);
  e := public.my_entitlements();
  if e->>'plan' <> 'free' or (e->>'openers')::int <> 3 then raise exception 'FAIL: minjun entitlements %', e; end if;
  select target_id into first_pick from public.daily_picks
   where user_id = minjun and pick_date = (now() at time zone 'Asia/Seoul')::date order by score desc limit 1;
  if first_pick <> linh then raise exception 'FAIL: minjun first pick is %', first_pick; end if;
  if public.received_likes_count() <> 1 then raise exception 'FAIL: minjun received count'; end if;
  select count(*) into n from public.likes where to_id = minjun;
  if n <> 0 then raise exception 'FAIL: free user sees who liked them'; end if;
  select bio into tr from public.profile_bio_translations where user_id = linh and target_lang = 'ko';
  if tr is null then raise exception 'FAIL: minjun cannot read Linh bio in Korean'; end if;
  select count(*) into n from public.profiles where country = 'VN';
  if n <> 4 then raise exception 'FAIL: minjun sees % VN profiles', n; end if;

  -- Linh: Plus, 받은 좋아요(지훈 + 인사 메시지) 열람
  perform set_config('request.jwt.claim.sub', linh::text, true);
  e := public.my_entitlements();
  if e->>'plan' <> 'plus' or (e->'see_who_liked_you')::boolean is not true then raise exception 'FAIL: linh entitlements %', e; end if;
  select count(*) into n from public.likes where to_id = linh and opener_text is not null;
  if n <> 1 then raise exception 'FAIL: linh cannot see opener like'; end if;
  reset role;
  raise notice 'ok: seed accounts — minjun Free/4 picks, Linh Plus, bios pre-translated';
end $$;

-- 서로 좋아요 → 매치·대화방 → 메시지 번역 요청이 Vault 주소로 나간다
-- (개발자가 README 대로 공유 비밀을 등록한 상태를 가정)
select vault.create_secret('test-only-webhook-value', 'sodam_db_webhook_secret');
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-000000000001';
insert into public.likes (from_id, to_id) values ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002');
commit;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-000000000002';
insert into public.likes (from_id, to_id) values ('a0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001');
insert into public.messages (conversation_id, sender_id, body)
select c.id, 'a0000000-0000-4000-8000-000000000002', 'Chào Minjun! Cuối tuần này bạn có rảnh không?' from public.conversations c;
commit;

do $$
declare r record;
begin
  select * into r from net._requests where url like '%/translate-message' order by id desc limit 1;
  if r is null then raise exception 'FAIL: message translation not dispatched'; end if;
  if r.url <> 'http://supabase_kong_sodam:8000/functions/v1/translate-message'
     or r.headers->>'x-webhook-secret' <> 'test-only-webhook-value' then
    raise exception 'FAIL: dispatch target % %', r.url, r.headers;
  end if;
  raise notice 'ok: mutual like → match → message translation request to local edge runtime';
end $$;

-- 소개 수정 → 옛 번역 삭제 + translate-bio 요청, 늦게 온 옛 번역은 버려짐
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-000000000002';
update public.profiles set bio = 'Mình mới chuyển ra Hà Nội!' where user_id = 'a0000000-0000-4000-8000-000000000002';
commit;
do $$
declare r record; n int;
begin
  select count(*) into n from public.profile_bio_translations where user_id = 'a0000000-0000-4000-8000-000000000002';
  if n <> 0 then raise exception 'FAIL: stale bio translations kept'; end if;
  select * into r from net._requests where url like '%/translate-bio' order by id desc limit 1;
  if r is null or r.body->>'source_hash' <> public.bio_hash('Mình mới chuyển ra Hà Nội!') then
    raise exception 'FAIL: translate-bio not dispatched with current hash (%)', r.body;
  end if;
  -- 옛 해시로 늦게 도착한 번역은 저장되지 않음, 현재 해시는 저장
  insert into public.profile_bio_translations (user_id, target_lang, bio, source_hash, model)
  values ('a0000000-0000-4000-8000-000000000002', 'ko', '옛 번역', public.bio_hash('old'), 'test');
  insert into public.profile_bio_translations (user_id, target_lang, bio, source_lang, source_hash, model)
  values ('a0000000-0000-4000-8000-000000000002', 'ko', '하노이로 막 이사 왔어요!', 'vi', r.body->>'source_hash', 'test');
  select count(*) into n from public.profile_bio_translations where user_id = 'a0000000-0000-4000-8000-000000000002';
  if n <> 1 then raise exception 'FAIL: expected only current translation, got %', n; end if;
  -- 같은 소개로 다시 저장하면 요청·삭제 없음
  select count(*) into n from net._requests;
  update public.profiles set nickname = 'Linh' where user_id = 'a0000000-0000-4000-8000-000000000002';
  if (select count(*) from net._requests) <> n then raise exception 'FAIL: dispatched without bio change'; end if;
  -- 백필: 번역 없는 소개만 다시 요청 (현재 시드 7명 모두 번역 보유 → 0)
  if public.backfill_bio_translations() <> 0 then raise exception 'FAIL: backfill re-requested translated bios'; end if;
  raise notice 'ok: bio edit clears + re-requests translation, stale results dropped, backfill idempotent';
end $$;

-- 4) 시드 사진: 7명 모두 검수 통과 사진 1장, 상대(인증·미차단)에게 보임, 차단하면 안 보임
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-000000000001';
do $$
declare n int;
begin
  select count(*) into n from public.photos where r2_key like 'photo/a0000000-%/1.jpg';
  if n <> 7 then raise exception 'FAIL: 민준 should see 7 seed photos (own + 6), got %', n; end if;
  insert into public.blocks (blocker_id, blocked_id) values ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003');
  select count(*) into n from public.photos where user_id = 'a0000000-0000-4000-8000-000000000003';
  if n <> 0 then raise exception 'FAIL: blocked user photo still visible'; end if;
  raise notice 'ok: seed photos visible to verified viewers, hidden after block';
end $$;
rollback;

-- 5) 사진 AI 검수: 사용자가 올린 사진(검수 대기)만 photo-moderate 로 보낸다
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-000000000001';
insert into public.photos (user_id, r2_key, position, moderation_status)
values ('a0000000-0000-4000-8000-000000000001', 'photo/a0000000-0000-4000-8000-000000000001/new.jpg', 1, 'approved');
do $$
declare r record;
begin
  reset role;
  select * into r from net._requests where url like '%/photo-moderate' order by id desc limit 1;
  if r is null or r.url <> 'http://supabase_kong_sodam:8000/functions/v1/photo-moderate'
     or r.headers->>'x-webhook-secret' <> 'test-only-webhook-value'
     or r.body->>'photo_id' <> (select id::text from public.photos where r2_key like '%/new.jpg') then
    raise exception 'FAIL: photo moderation not dispatched (%)', r;
  end if;
  if (select moderation_status from public.photos where r2_key like '%/new.jpg') <> 'pending' then
    raise exception 'FAIL: client set its own photo status';
  end if;
  raise notice 'ok: new user photo stays pending and is sent to photo-moderate';
end $$;
rollback;

-- 6) 운영자: 민준만 (Linh 은 아님)
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-000000000001';
do $$ begin if not public.is_admin() then raise exception 'FAIL: minjun should be admin'; end if; end $$;
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-000000000002';
do $$ begin
  if public.is_admin() then raise exception 'FAIL: linh should not be admin'; end if;
  raise notice 'ok: seed admin is minjun only';
end $$;
rollback;

-- 7) 운영 알림: P1 만 바로 Slack, 기준 초과는 한 번 더 (웹훅 주소 없으면 조용히 건너뜀)
begin;
do $$
declare n int; r record; q uuid;
begin
  select count(*) into n from net._requests;
  insert into public.moderation_queue (source, priority, ai_summary) values ('auto_photo', 1, 'no hook yet') returning id into q;
  if (select count(*) from net._requests) <> n or (select alerted_at from public.moderation_queue where id = q) is not null then
    raise exception 'FAIL: alert sent without webhook url';
  end if;
  perform vault.create_secret('https://hooks.example.test/T000/B000/x', 'sodam_ops_alert_webhook_url');
  insert into public.moderation_queue (source, priority, labels, ai_summary, created_at)
    values ('auto_photo', 1, '{possible_minor}', '앳된 얼굴', now() - interval '2 hours') returning id into q;
  select * into r from net._requests order by id desc limit 1;
  if r.url <> 'https://hooks.example.test/T000/B000/x' or r.body->>'text' not like '%P1%possible_minor%앳된 얼굴%' then
    raise exception 'FAIL: urgent alert %', r;
  end if;
  if (select alerted_at from public.moderation_queue where id = q) is null then raise exception 'FAIL: alerted_at not set'; end if;
  select count(*) into n from net._requests;
  insert into public.moderation_queue (source, priority) values ('auto_photo', 3);
  if (select count(*) from net._requests) <> n then raise exception 'FAIL: alerted non-urgent item'; end if;
  -- 신고(미성년)도 P1 → 알림
  insert into public.reports (reporter_id, target_id, reason)
    values ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'underage');
  select * into r from net._requests order by id desc limit 1;
  if r.body->>'text' not like '%신고(underage)%' then raise exception 'FAIL: report alert %', r.body; end if;
  -- 기준 초과: 1시간 넘은 P1(2시간 전 것) 1건만, 한 번만
  if public.escalate_overdue_moderation() <> 1 then raise exception 'FAIL: escalation count'; end if;
  select * into r from net._requests order by id desc limit 1;
  if r.body->>'text' not like '%기준 초과%1건%' then raise exception 'FAIL: escalation text %', r.body; end if;
  if public.escalate_overdue_moderation() <> 0 then raise exception 'FAIL: escalated twice'; end if;
  raise notice 'ok: P1 items alert Slack at once, overdue ones once more, nothing without a webhook';
end $$;
rollback;

\echo 'SEED CHECK PASSED'
