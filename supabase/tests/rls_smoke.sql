-- RLS·트리거 스모크 테스트. 실패 시 예외로 중단된다.
--   로컬: bash supabase/tests/run.sh
\set ON_ERROR_STOP on

-- 사용자: 민준(KR), 린(VN), 미인증 사용자(KR), 제3자(VN), 미국 사용자
insert into auth.users (id) values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333'),
  ('44444444-4444-4444-4444-444444444444'),
  ('55555555-5555-5555-5555-555555555555');

update public.users set adult_verified_at = now(), country = 'KR' where id = '11111111-1111-1111-1111-111111111111';
update public.users set adult_verified_at = now(), country = 'VN' where id = '22222222-2222-2222-2222-222222222222';
update public.users set adult_verified_at = now(), country = 'VN' where id = '44444444-4444-4444-4444-444444444444';
update public.users set adult_verified_at = now(), country = 'US' where id = '55555555-5555-5555-5555-555555555555';

-- ---------------------------------------------------------------- 프로필 생성 (본인 권한)
begin;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.profiles (user_id, nickname, birth_year, gender, languages, learning_languages, intents, country)
values ('11111111-1111-1111-1111-111111111111', '민준', 1995, 'male', '{ko}', '{vi}', '{language_exchange,friendship}', 'KR');
commit;

begin;
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into public.profiles (user_id, nickname, birth_year, gender, languages, learning_languages, intents, country)
values ('22222222-2222-2222-2222-222222222222', 'Linh', 1998, 'female', '{vi,en}', '{ko}', '{language_exchange}', 'VN');
commit;

begin;
set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
insert into public.profiles (user_id, nickname, birth_year, gender, languages, intents, country)
values ('33333333-3333-3333-3333-333333333333', '미인증', 1990, 'male', '{ko}', '{dating}', 'KR');
commit;

begin;
set local role authenticated;
set local request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
insert into public.profiles (user_id, nickname, birth_year, gender, languages, learning_languages, intents, country)
values ('44444444-4444-4444-4444-444444444444', 'Third', 1992, 'female', '{vi}', '{ko}', '{friendship}', 'VN');
commit;

-- 1차 시장(KR·VN) 밖 국가는 프로필 생성 불가
do $$ begin
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '55555555-5555-5555-5555-555555555555', true);
    insert into public.profiles (user_id, nickname, birth_year, gender, languages, intents, country)
    values ('55555555-5555-5555-5555-555555555555', 'US', 1990, 'male', '{en}', '{friendship}', 'US');
    raise exception 'FAIL: non-launch market profile was allowed';
  exception when insufficient_privilege then
    raise notice 'ok: US profile blocked (launch markets = KR, VN)';
  end;
end $$;

-- 만 19세 미만 차단
do $$ begin
  begin
    insert into public.profiles (user_id, nickname, birth_year, gender, languages, country)
    values ('55555555-5555-5555-5555-555555555555', 'kid', extract(year from now())::int - 15, 'male', '{ko}', 'KR');
    raise exception 'FAIL: minor profile allowed';
  exception when check_violation then
    raise notice 'ok: minor blocked';
  end;
end $$;

-- ---------------------------------------------------------------- 미인증 사용자는 타인 프로필 열람 불가
do $$
declare n int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'FAIL: unverified user sees % profiles', n; end if;
  raise notice 'ok: unverified sees only own profile';
end $$;

-- 인증 사용자는 인증된 프로필만 (미인증 3번 제외 → 1,2,4 = 3건)
do $$
declare n int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  select count(*) into n from public.profiles;
  if n <> 3 then raise exception 'FAIL: verified user sees % profiles (expected 3)', n; end if;
  raise notice 'ok: verified sees verified profiles only';
end $$;

-- ---------------------------------------------------------------- 오늘의 추천 배치
do $$
declare n int; kr_vn int;
begin
  n := public.generate_daily_picks();
  select count(*) into kr_vn from public.daily_picks d
    join public.profiles a on a.user_id = d.user_id
    join public.profiles b on b.user_id = d.target_id
   where a.country = b.country;
  if n = 0 then raise exception 'FAIL: no daily picks generated'; end if;
  if kr_vn > 0 then raise exception 'FAIL: same-country pick generated'; end if;
  raise notice 'ok: % daily picks, all cross-border', n;
end $$;

-- ---------------------------------------------------------------- 인사 메시지권: 잔액 없으면 opener 불가, 좋아요 자체는 무료
do $$ begin
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
    insert into public.likes (from_id, to_id, opener_text)
    values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'hi');
    raise exception 'FAIL: opener without credit';
  exception when sqlstate 'P0402' then
    raise notice 'ok: opener requires credit';
  end;
end $$;
insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
values ('11111111-1111-1111-1111-111111111111', 'opener', 1, 'grant', 'welcome');

-- ---------------------------------------------------------------- 좋아요 → 상호 수락 → 매치 + 대화방 + 인사 메시지 이관
begin;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.likes (from_id, to_id, opener_text)
values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '안녕하세요! 베트남어 배우고 있어요');
commit;

begin;
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into public.likes (from_id, to_id)
values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111');
commit;

do $$
declare m int; c int; msg int;
begin
  select count(*) into m from public.matches;
  select count(*) into c from public.conversations;
  select count(*) into msg from public.messages;
  if m <> 1 or c <> 1 or msg <> 1 then
    raise exception 'FAIL: match=% conv=% msg=%', m, c, msg;
  end if;
  raise notice 'ok: mutual like created match, conversation and moved opener';
end $$;

do $$ begin
  if (select coalesce(sum(delta),0) from public.ledger_entries where item='opener') <> 0 then
    raise exception 'FAIL: opener not consumed';
  end if;
  raise notice 'ok: opener consumed exactly once';
end $$;

-- 미인증 사용자는 좋아요 불가
do $$ begin
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
    insert into public.likes (from_id, to_id) values ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222');
    raise exception 'FAIL: unverified like allowed';
  exception when insufficient_privilege then
    raise notice 'ok: unverified like blocked';
  end;
end $$;

-- ---------------------------------------------------------------- 메시지: 참여자만 송수신
begin;
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into public.messages (conversation_id, sender_id, body, safety_flags)
select id, '22222222-2222-2222-2222-222222222222', 'Xin chào! Rất vui được gặp bạn', '{money_request}' from public.conversations;
commit;

do $$
declare flags public.safety_flag[];
begin
  select safety_flags into flags from public.messages where sender_id = '22222222-2222-2222-2222-222222222222';
  if cardinality(flags) <> 0 then raise exception 'FAIL: client could set safety_flags'; end if;
  raise notice 'ok: client cannot forge safety_flags';
end $$;

do $$
declare n int; cid uuid;
begin
  select id into cid from public.conversations;  -- 슈퍼유저로 실제 id 확보
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', true);
  select count(*) into n from public.messages;
  if n <> 0 then raise exception 'FAIL: outsider reads % messages', n; end if;
  begin
    insert into public.messages (conversation_id, sender_id, body)
    values (cid, '44444444-4444-4444-4444-444444444444', 'intrude');
    raise exception 'FAIL: outsider could send';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok: outsider cannot read or send';
end $$;

-- 메시지 본문 수정 불가 (read_at 만 허용)
do $$ begin
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
    update public.messages set body = 'edited';
    raise exception 'FAIL: message body editable';
  exception when insufficient_privilege then
    raise notice 'ok: message body immutable';
  end;
end $$;

begin;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update public.messages set read_at = now() where sender_id = '22222222-2222-2222-2222-222222222222';
commit;

-- 대화 무과금: 메시지를 보내도 원장 변화 없음
do $$ begin
  if exists (select 1 from public.ledger_entries where reason = 'consume' and ref_id in (select id::text from public.messages)) then
    raise exception 'FAIL: messaging touched the ledger';
  end if;
  raise notice 'ok: messaging is free (no ledger entries)';
end $$;

-- 받은 좋아요: 무료 회원은 목록 대신 개수만 (4번이 2번에게 좋아요)
insert into public.likes (from_id, to_id) values ('44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222');
do $$
declare n int; c int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  select count(*) into n from public.likes where to_id = '22222222-2222-2222-2222-222222222222';
  c := public.received_likes_count();
  if n <> 0 or c <> 1 then raise exception 'FAIL: free user received likes rows=% count=%', n, c; end if;
  raise notice 'ok: free user sees received-like count only';
end $$;
insert into public.subscriptions (user_id, store, product_id, plan, original_tx_id, status, expires_at)
values ('22222222-2222-2222-2222-222222222222', 'play_store', 'sodam_plus_monthly', 'plus', 'gpa-1', 'active', now() + interval '30 days');
do $$
declare n int; e jsonb;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  select count(*) into n from public.likes where to_id = '22222222-2222-2222-2222-222222222222';
  e := public.my_entitlements();
  if n < 1 or e->>'plan' <> 'plus' or (e->>'daily_picks')::int <> 15 or e->'daily_translations' <> 'null'::jsonb then
    raise exception 'FAIL: plus entitlements rows=% %', n, e;
  end if;
  raise notice 'ok: plus sees who liked them, entitlements=%', e;
end $$;

-- 번역 한도: 무료 30회 후 거절, 플러스 무제한
do $$
declare i int; ok boolean;
begin
  for i in 1..30 loop
    if not public.consume_translation_quota('11111111-1111-1111-1111-111111111111') then
      raise exception 'FAIL: quota exhausted early at %', i;
    end if;
  end loop;
  if public.consume_translation_quota('11111111-1111-1111-1111-111111111111') then
    raise exception 'FAIL: 31st free translation allowed';
  end if;
  for i in 1..40 loop
    ok := public.consume_translation_quota('22222222-2222-2222-2222-222222222222');
    if not ok then raise exception 'FAIL: plus limited at %', i; end if;
  end loop;
  raise notice 'ok: free 30/day, plus unlimited';
end $$;

-- ---------------------------------------------------------------- 신고: 증거 스냅샷은 DB 원본에서, 다른 대화방 메시지는 불가
begin;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.reports (reporter_id, target_id, conversation_id, message_ids, reason, snapshot)
select '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', c.id,
       array(select id from public.messages where sender_id = '22222222-2222-2222-2222-222222222222'),
       'scam', '{"forged": true}'::jsonb
from public.conversations c;
commit;

do $$
declare snap jsonb; q int;
begin
  select snapshot into snap from public.reports limit 1;
  if snap ? 'forged' or jsonb_array_length(snap -> 'messages') <> 1 then
    raise exception 'FAIL: snapshot not captured from DB: %', snap;
  end if;
  select count(*) into q from public.moderation_queue where source = 'report' and priority = 1;
  if q <> 1 then raise exception 'FAIL: report not enqueued with priority 1'; end if;
  begin
    update public.reports set snapshot = '{}'::jsonb;
    raise exception 'FAIL: snapshot mutable';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok: report snapshot captured, immutable, enqueued';
end $$;

-- ---------------------------------------------------------------- 차단 → 매치 종료 → 송신 불가
begin;
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into public.blocks (blocker_id, blocked_id) values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111');
commit;

do $$
declare cid uuid;
begin
  if (select closed_at from public.matches) is null then raise exception 'FAIL: block did not close match'; end if;
  select id into cid from public.conversations;
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
    insert into public.messages (conversation_id, sender_id, body)
    values (cid, '11111111-1111-1111-1111-111111111111', 'still there?');
    raise exception 'FAIL: blocked user could send';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok: block closes match and stops messaging';
end $$;

-- ---------------------------------------------------------------- 원장: 추가 전용 + 멱등 + 잔액 뷰
insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
values ('11111111-1111-1111-1111-111111111111', 'opener', 5, 'purchase', 'tx-1');
insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
values ('11111111-1111-1111-1111-111111111111', 'opener', -1, 'consume', 'like-1');
do $$ begin
  begin
    insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
    values ('11111111-1111-1111-1111-111111111111', 'opener', 5, 'purchase', 'tx-1');
    raise exception 'FAIL: duplicate webhook not idempotent';
  exception when unique_violation then null;
  end;
  begin
    delete from public.ledger_entries;
    raise exception 'FAIL: ledger deletable';
  exception when insufficient_privilege then null;
  end;
  if (select balance from public.item_balances where item = 'opener') <> 4 then
    raise exception 'FAIL: balance wrong';
  end if;
  raise notice 'ok: ledger append-only, idempotent, balance=4 (grant 1 - opener 1 + purchase 5 - consume 1)';
end $$;

-- ---------------------------------------------------------------- 대기자 명단: 익명 등록만, 조회 불가
begin;
set local role anon;
insert into public.waitlist (email, locale, country, intent) values ('test@example.com', 'vi', 'VN', 'language_exchange');
commit;
do $$ begin
  begin
    set local role anon;
    perform count(*) from public.waitlist;
    raise exception 'FAIL: anon can read waitlist';
  exception when insufficient_privilege then
    raise notice 'ok: waitlist insert-only for anon';
  end;
end $$;

-- ---------------------------------------------------------------- 사진: 본인 R2 경로만, 검수 상태는 강제로 pending
begin;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.photos (user_id, r2_key, moderation_status)
values ('11111111-1111-1111-1111-111111111111', 'photo/11111111-1111-1111-1111-111111111111/a.jpg', 'approved');
commit;
do $$ begin
  if (select moderation_status from public.photos) <> 'pending' then raise exception 'FAIL: client self-approved photo'; end if;
  begin
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
    insert into public.photos (user_id, r2_key, position)
    values ('11111111-1111-1111-1111-111111111111', 'photo/22222222-2222-2222-2222-222222222222/x.jpg', 1);
    raise exception 'FAIL: foreign r2 path accepted';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok: photos forced pending, own R2 path only';
end $$;

-- ---------------------------------------------------------------- 소개 번역: 프로필과 같은 열람 권한, 쓰기는 서버만
update public.profiles set bio = 'Chào bạn!' where user_id in ('22222222-2222-2222-2222-222222222222', '44444444-4444-4444-4444-444444444444');
insert into public.profile_bio_translations (user_id, target_lang, bio, source_lang, source_hash, model)
select user_id, 'ko', '안녕하세요!', 'vi', public.bio_hash(bio), 'test' from public.profiles
where user_id in ('22222222-2222-2222-2222-222222222222', '44444444-4444-4444-4444-444444444444');
do $$
declare n int;
begin
  set local role authenticated;
  -- 민준: 4번은 보이고, 자신을 차단한 2번(Linh)의 번역은 안 보임
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  select count(*) into n from public.profile_bio_translations;
  if n <> 1 then raise exception 'FAIL: verified user sees % bio translations (expected 1)', n; end if;
  begin
    insert into public.profile_bio_translations (user_id, target_lang, bio, source_hash, model)
    values ('11111111-1111-1111-1111-111111111111', 'vi', 'fake', 'x', 'client');
    raise exception 'FAIL: client wrote a bio translation';
  exception when insufficient_privilege then null;
  end;
  -- 미인증 사용자는 아무 번역도 못 봄
  perform set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  select count(*) into n from public.profile_bio_translations;
  if n <> 0 then raise exception 'FAIL: unverified user sees % bio translations', n; end if;
  raise notice 'ok: bio translations follow profile visibility, server-only writes';
end $$;

-- ---------------------------------------------------------------- 소개 수정 상한: 본인 하루 10번, 같은 내용·다른 칸·서버 수정은 제외
do $$
declare i int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', true);
  for i in 1..10 loop
    update public.profiles set bio = 'bio v' || i where user_id = '44444444-4444-4444-4444-444444444444';
  end loop;
  update public.profiles set bio = 'bio v10' where user_id = '44444444-4444-4444-4444-444444444444';   -- 같은 내용
  update public.profiles set nickname = 'Third2' where user_id = '44444444-4444-4444-4444-444444444444'; -- 다른 칸
  begin
    update public.profiles set bio = 'bio v11' where user_id = '44444444-4444-4444-4444-444444444444';
    raise exception 'FAIL: 11th bio edit allowed';
  exception when sqlstate 'P0429' then null;
  end;
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  update public.profiles set bio = null where user_id = '44444444-4444-4444-4444-444444444444';  -- 운영자 수정은 허용
  if (select count from public.bio_edit_usage where user_id = '44444444-4444-4444-4444-444444444444') <> 10 then
    raise exception 'FAIL: bio edit usage miscounted';
  end if;
  raise notice 'ok: bio edits capped at 10/day for the owner, server edits exempt';
end $$;

-- ---------------------------------------------------------------- 미디어 정리: 참조 판정은 서버 전용, 사진·신고 증거는 남긴다
insert into public.reports (reporter_id, target_id, reason, snapshot)
values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'scam',
        '{"messages": [{"media_key": "chat_image/22222222-2222-2222-2222-222222222222/evidence.jpg"}]}');
do $$
declare refs text[];
begin
  select array_agg(k order by k) into refs from public.referenced_media_keys(array[
    'photo/11111111-1111-1111-1111-111111111111/a.jpg',                 -- 사진 행 있음
    'chat_image/22222222-2222-2222-2222-222222222222/evidence.jpg',     -- 신고 증거로만 남음
    'photo/11111111-1111-1111-1111-111111111111/orphan.jpg'             -- 행 없음 → 정리 대상
  ]) as k;
  if refs is distinct from array['chat_image/22222222-2222-2222-2222-222222222222/evidence.jpg',
                                 'photo/11111111-1111-1111-1111-111111111111/a.jpg'] then
    raise exception 'FAIL: referenced keys %', refs;
  end if;
  begin
    set local role authenticated;
    perform public.referenced_media_keys(array['x']);
    raise exception 'FAIL: client can probe media keys';
  exception when insufficient_privilege then null;
  end;
  reset role;
  raise notice 'ok: cleanup keeps photo rows and report evidence, check is server-only';
end $$;

-- ---------------------------------------------------------------- 사진 AI 검수: 재시도 대상은 판정 안 받은 오래된 대기 사진만
do $$
declare
  p_old uuid; p_new uuid; p_queued uuid; ids uuid[];
begin
  insert into public.photos (user_id, r2_key, position, created_at) values
    ('22222222-2222-2222-2222-222222222222', 'photo/22222222-2222-2222-2222-222222222222/old.jpg', 1, now() - interval '1 hour')
    returning id into p_old;
  insert into public.photos (user_id, r2_key, position) values
    ('22222222-2222-2222-2222-222222222222', 'photo/22222222-2222-2222-2222-222222222222/new.jpg', 2)
    returning id into p_new;
  insert into public.photos (user_id, r2_key, position, created_at) values
    ('22222222-2222-2222-2222-222222222222', 'photo/22222222-2222-2222-2222-222222222222/q.jpg', 3, now() - interval '1 hour')
    returning id into p_queued;
  insert into public.moderation_queue (source, photo_id, labels, ai_summary) values ('auto_photo', p_queued, '{possible_minor}', 't');
  select array_agg(x) into ids from public.photos_awaiting_ai_review(20) as x;
  if ids is distinct from array[p_old] then raise exception 'FAIL: awaiting review %', ids; end if;
  begin
    insert into public.moderation_queue (source, photo_id) values ('auto_photo', p_queued);
    raise exception 'FAIL: photo queued twice';
  exception when unique_violation then null;
  end;
  begin
    set local role authenticated;
    perform public.photos_awaiting_ai_review(1);
    raise exception 'FAIL: client can list photos awaiting review';
  exception when insufficient_privilege then null;
  end;
  reset role;
  delete from public.photos where id in (p_old, p_new, p_queued);
  raise notice 'ok: sweep picks only stale unreviewed photos, queue holds a photo once, server-only';
end $$;

-- ---------------------------------------------------------------- 운영자 사진 검수: 운영자만, 반려는 사유 필수, 사용자는 자기 사유만
do $$
declare
  u_admin constant uuid := '11111111-1111-1111-1111-111111111111';
  u_user  constant uuid := '22222222-2222-2222-2222-222222222222';
  p1 uuid; p2 uuid; q1 uuid; q2 uuid; n int; r record;
begin
  insert into public.photos (user_id, r2_key, position) values (u_user, 'photo/' || u_user || '/rev1.jpg', 4) returning id into p1;
  insert into public.photos (user_id, r2_key, position) values (u_user, 'photo/' || u_user || '/rev2.jpg', 5) returning id into p2;
  insert into public.moderation_queue (source, photo_id, labels, ai_summary, priority)
    values ('auto_photo', p1, '{possible_minor}', '미성년 의심', 1) returning id into q1;
  insert into public.moderation_queue (source, photo_id, labels, ai_summary, priority)
    values ('auto_photo', p2, '{face_not_visible}', '얼굴 안 보임', 4) returning id into q2;

  -- 운영자 아님: 목록·결정 모두 거부, 운영자 표도 못 읽음
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u_user::text, true);
  if public.is_admin() then raise exception 'FAIL: non-admin is admin'; end if;
  begin perform public.admin_photo_queue(); raise exception 'FAIL: non-admin listed queue';
  exception when insufficient_privilege then null; end;
  begin perform public.admin_decide_photo(q1, true); raise exception 'FAIL: non-admin decided';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.admins; raise exception 'FAIL: client read admins';
  exception when insufficient_privilege then null; end;
  -- 사용자가 사유를 직접 적어 올려도 지워진다
  insert into public.photos (user_id, r2_key, position, rejection_reason)
    values (u_user, 'photo/' || u_user || '/forged.jpg', 3, 'policy');
  if (select rejection_reason from public.photos where r2_key like '%/forged.jpg') is not null then
    raise exception 'FAIL: client set rejection_reason';
  end if;
  reset role;

  insert into public.admins (user_id) values (u_admin);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u_admin::text, true);
  if not public.is_admin() then raise exception 'FAIL: admin not recognised'; end if;
  select count(*) into n from public.admin_photo_queue();
  if n <> 2 then raise exception 'FAIL: admin queue size %', n; end if;
  select * into r from public.admin_photo_queue() limit 1;
  if r.queue_id <> q1 or r.priority <> 1 or r.r2_key not like '%/rev1.jpg' then raise exception 'FAIL: queue order %', r; end if;

  begin perform public.admin_decide_photo(q1, false); raise exception 'FAIL: reject without reason';
  exception when invalid_parameter_value then null; end;
  begin perform public.admin_decide_photo(q1, false, 'made_up'); raise exception 'FAIL: unknown reason accepted';
  exception when check_violation then null; end;
  perform public.admin_decide_photo(q1, false, 'policy');
  perform public.admin_decide_photo(q2, true);
  begin perform public.admin_decide_photo(q1, true); raise exception 'FAIL: decided twice';
  exception when no_data_found then null; end;
  select count(*) into n from public.admin_photo_queue();
  if n <> 0 then raise exception 'FAIL: resolved items still listed'; end if;
  reset role;

  if (select moderation_status::text || '/' || rejection_reason from public.photos where id = p1) <> 'rejected/policy'
     or (select moderation_status::text || '/' || coalesce(rejection_reason, '-') from public.photos where id = p2) <> 'approved/-'
     or (select count(*) from public.moderation_queue where id in (q1, q2) and status = 'resolved' and resolved_by = u_admin) <> 2 then
    raise exception 'FAIL: decisions not recorded';
  end if;
  begin
    update public.photos set rejection_reason = 'policy' where id = p2;
    raise exception 'FAIL: reason on approved photo';
  exception when check_violation then null;
  end;

  -- 사용자는 자기 사진의 사유를 본다
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u_user::text, true);
  if (select rejection_reason from public.photos where id = p1) <> 'policy' then raise exception 'FAIL: owner cannot see reason'; end if;
  reset role;

  delete from public.photos where user_id = u_user and r2_key ~ '/(rev1|rev2|forged)\.jpg$';
  delete from public.admins where user_id = u_admin;
  raise notice 'ok: photo review is admin-only, rejection needs a valid reason, owner sees it';
end $$;

-- ---------------------------------------------------------------- 미성년 확인: 반려 + 계정 정지 + 제재 이력
do $$
declare
  u_admin constant uuid := '11111111-1111-1111-1111-111111111111';
  u_user  constant uuid := '22222222-2222-2222-2222-222222222222';
  p1 uuid; q1 uuid;
begin
  insert into public.photos (user_id, r2_key, position) values (u_user, 'photo/' || u_user || '/minor.jpg', 4) returning id into p1;
  insert into public.moderation_queue (source, photo_id, labels, priority) values ('auto_photo', p1, '{possible_minor}', 1) returning id into q1;
  insert into public.admins (user_id) values (u_admin);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u_admin::text, true);
  begin perform public.admin_decide_photo(q1, true, null, true); raise exception 'FAIL: approve + suspend accepted';
  exception when invalid_parameter_value then null; end;
  perform public.admin_decide_photo(q1, false, 'face_not_visible', true);
  reset role;
  if (select status from public.users where id = u_user) <> 'suspended' then raise exception 'FAIL: user not suspended'; end if;
  if (select rejection_reason from public.photos where id = p1) <> 'policy' then raise exception 'FAIL: suspend should hide specific reason'; end if;
  if not exists (select 1 from public.sanctions where user_id = u_user and type = 'suspend_pending_review' and issued_by = u_admin) then
    raise exception 'FAIL: sanction not recorded';
  end if;
  -- 정지된 사용자는 다른 사람 화면·대화에서 빠진다
  if public.is_verified_active(u_user) then raise exception 'FAIL: suspended user still active'; end if;
  -- 뒷정리 (제재 이력은 추가 전용이라 남긴다)
  update public.users set status = 'active' where id = u_user;
  delete from public.photos where id = p1;
  delete from public.admins where user_id = u_admin;
  raise notice 'ok: underage confirmation rejects with policy, suspends account, records sanction';
end $$;

-- ---------------------------------------------------------------- 대화 상대 이용 제한: 안내·송신 차단, 해제/확정, 30일 뒤 삭제
do $$
declare
  u1 constant uuid := '11111111-1111-1111-1111-111111111111';
  u2 constant uuid := '22222222-2222-2222-2222-222222222222';
  u4 constant uuid := '44444444-4444-4444-4444-444444444444';
  mid uuid; cid uuid; n int; r record;
begin
  insert into public.matches (user_a, user_b) values (u1, u4) returning id into mid;
  insert into public.conversations (match_id) values (mid) returning id into cid;
  insert into public.verifications (user_id, method, dedupe_hash, result, provider_ref, verified_at)
    values (u4, 'passport_ekyc', 'hash-third', 'passed', 'prov-123', now());
  insert into public.photos (user_id, r2_key, position, moderation_status) values (u4, 'photo/' || u4 || '/a.jpg', 0, 'approved');

  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u1::text, true);
  if not public.can_send_in_conversation(cid) then raise exception 'FAIL: cannot send to active partner'; end if;
  if exists (select 1 from public.restricted_partners()) then raise exception 'FAIL: restricted list not empty'; end if;
  reset role;

  update public.users set status = 'suspended' where id = u4;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u1::text, true);
  if public.can_send_in_conversation(cid) then raise exception 'FAIL: can still send to suspended partner'; end if;
  select * into r from public.restricted_partners();
  if r.user_id is distinct from u4 or r.nickname not like 'Third%' then raise exception 'FAIL: restricted partner %', r; end if;
  begin
    insert into public.messages (conversation_id, sender_id, body) values (cid, u1, 'hello?');
    raise exception 'FAIL: message to suspended partner accepted';
  exception when insufficient_privilege then null; end;
  -- 매치가 없는 사람은 제한 여부를 알 수 없다
  perform set_config('request.jwt.claim.sub', u2::text, true);
  if exists (select 1 from public.restricted_partners() where user_id = u4) then raise exception 'FAIL: non-partner sees restriction'; end if;
  -- 운영자 아님 → 정지 목록·처리 불가
  begin perform * from public.admin_suspended_accounts(); raise exception 'FAIL: non-admin listed suspensions';
  exception when insufficient_privilege then null; end;
  begin perform public.admin_resolve_suspension(u4, true); raise exception 'FAIL: non-admin resolved';
  exception when insufficient_privilege then null; end;
  reset role;

  insert into public.admins (user_id) values (u1);
  insert into public.sanctions (user_id, type, reason) values (u4, 'suspend_pending_review', 'underage_suspected_photo');
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u1::text, true);
  select * into r from public.admin_suspended_accounts() where user_id = u4;
  if r.nickname not like 'Third%' or r.verification_method is distinct from 'passport_ekyc' or r.birth_year is distinct from 1992::smallint then
    raise exception 'FAIL: suspended account row %', r;
  end if;
  -- 성인 확인 → 해제: 대화 다시 열림
  perform public.admin_resolve_suspension(u4, false, '여권 재확인');
  if not public.can_send_in_conversation(cid) then raise exception 'FAIL: reinstated partner still blocked'; end if;
  begin perform public.admin_resolve_suspension(u4, false); raise exception 'FAIL: resolved a non-suspended user';
  exception when no_data_found then null; end;
  reset role;
  if not exists (select 1 from public.sanctions where user_id = u4 and type = 'reinstated' and reason = 'identity_rechecked: 여권 재확인' and issued_by = u1) then
    raise exception 'FAIL: reinstatement not recorded';
  end if;

  -- 다시 정지 → 미성년 확정: 영구정지 + 30일 뒤 삭제 예약
  update public.users set status = 'suspended' where id = u4;
  insert into public.messages (conversation_id, sender_id, body) values (cid, u4, 'xin chào');
  insert into public.messages (conversation_id, sender_id, body) values (cid, u1, 'hi');
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u1::text, true);
  perform public.admin_resolve_suspension(u4, true);
  reset role;
  if (select status from public.users where id = u4) <> 'banned' then raise exception 'FAIL: not banned'; end if;
  if not exists (select 1 from public.sanctions where user_id = u4 and type = 'permanent_ban' and reason = 'underage_confirmed') then
    raise exception 'FAIL: ban not recorded';
  end if;
  if (select purge_after from public.account_purges where user_id = u4) not between now() + interval '29 days' and now() + interval '31 days' then
    raise exception 'FAIL: purge not scheduled in 30 days';
  end if;

  -- 삭제: 기한 전·보존 요청 중에는 안 지움, 끝나면 한 번만
  if public.purge_restricted_accounts() <> 0 then raise exception 'FAIL: purged before 30 days'; end if;
  update public.account_purges set purge_after = now() - interval '1 minute', legal_hold_until = now() + interval '1 day' where user_id = u4;
  if public.purge_restricted_accounts() <> 0 then raise exception 'FAIL: purged under legal hold'; end if;
  update public.account_purges set legal_hold_until = null where user_id = u4;
  if public.purge_restricted_accounts() <> 1 then raise exception 'FAIL: purge did not run'; end if;
  if exists (select 1 from public.photos where user_id = u4) or exists (select 1 from public.messages where sender_id = u4)
     or exists (select 1 from public.profiles where user_id = u4) then
    raise exception 'FAIL: personal data left after purge';
  end if;
  if not exists (select 1 from public.messages where sender_id = u1 and conversation_id = cid) then raise exception 'FAIL: partner messages deleted'; end if;
  if (select provider_ref from public.verifications where user_id = u4) is not null
     or not exists (select 1 from public.verifications where user_id = u4 and dedupe_hash = 'hash-third') then
    raise exception 'FAIL: verification should keep only the dedupe hash';
  end if;
  if (select count(*) from public.sanctions where user_id = u4) < 3 then raise exception 'FAIL: sanction history lost'; end if;
  if public.purge_restricted_accounts() <> 0 then raise exception 'FAIL: purged twice'; end if;
  -- 프로필이 지워져도 대화 상대 안내는 남는다(닉네임 없이)
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u1::text, true);
  select * into r from public.restricted_partners();
  if r.user_id is distinct from u4 or r.nickname is not null then raise exception 'FAIL: restricted after purge %', r; end if;
  reset role;
  if to_regclass('public.account_purges') is null or (select relrowsecurity from pg_class where oid = 'public.account_purges'::regclass) is not true then
    raise exception 'FAIL: account_purges must have RLS';
  end if;
  delete from public.admins where user_id = u1;
  raise notice 'ok: restricted partner notice + send block, reinstate/confirm by admin, 30-day purge with legal hold';
end $$;

\echo 'ALL RLS SMOKE TESTS PASSED'
