-- =============================================================================
-- 로컬 개발용 시드 — `supabase db reset` / 최초 `supabase start` 때만 실행된다.
--   운영 DB 에는 적용하지 않는다 (`supabase db push` 는 시드를 넣지 않음).
--
-- 두 기기 흐름 테스트용 계정 (이메일 OTP 로그인, 코드는 로컬 메일함 http://localhost:54324)
--   민준  minjun@sodam.test  KR · 남 · Free  — 인사 메시지권 3개
--   Linh  linh@sodam.test    VN · 여 · Plus  — 인사 메시지권 3개, 받은 좋아요 목록 열람 가능
--   그 밖의 추천 후보 5명(같은 방식으로 로그인 가능): thao / minhanh / quang / seoyeon / jihoon @sodam.test
--
-- 오늘(KST) 추천: 민준 ↔ Linh 이 서로의 첫 번째 카드. 서로 좋아요 → 매치 → 대화방 → 번역까지 확인.
-- 날짜가 바뀌면 추천이 비므로 `supabase db reset` 으로 다시 넣는다 (supabase/README.md 참고).
-- =============================================================================

-- ---------------------------------------------------------------- 계정 (auth.users → public.users 는 트리거가 생성)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000', s.id, 'authenticated', 'authenticated', s.email, '', now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', '', '', '', '', ''
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'minjun@sodam.test'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'linh@sodam.test'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'thao@sodam.test'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'minhanh@sodam.test'),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'quang@sodam.test'),
  ('a0000000-0000-4000-8000-000000000006'::uuid, 'seoyeon@sodam.test'),
  ('a0000000-0000-4000-8000-000000000007'::uuid, 'jihoon@sodam.test')
) as s (id, email);

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
from auth.users u
where u.email like '%@sodam.test';

-- 본인인증 완료 상태 (실제 앱에서는 verify-identity 함수가 설정)
update public.users u
set adult_verified_at = now(), status = 'active', country = s.country
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'KR'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'VN'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'VN'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'VN'),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'VN'),
  ('a0000000-0000-4000-8000-000000000006'::uuid, 'KR'),
  ('a0000000-0000-4000-8000-000000000007'::uuid, 'KR')
) as s (id, country)
where u.id = s.id;

-- ---------------------------------------------------------------- 프로필
insert into public.profiles (user_id, nickname, birth_year, gender, languages, learning_languages, intents, interests, bio, country, region_code, last_active_at)
values
  ('a0000000-0000-4000-8000-000000000001', '민준', 1995, 'male', '{ko}', '{vi}', '{language_exchange,friendship}',
   '{coffee,hiking,photography,travel}',
   E'서울에서 UX 디자이너로 일해요. 다낭 여행 이후로 베트남어를 배우는 중이에요 ☕\n주말엔 북한산에 가거나 카페에서 사진 정리해요. 천천히 대화해요!',
   'KR', '11', now()),
  ('a0000000-0000-4000-8000-000000000002', 'Linh', 1998, 'female', '{vi,en}', '{ko}', '{language_exchange,friendship}',
   '{coffee,k-drama,cooking,photography}',
   E'Mình là Linh, làm marketing ở TP.HCM. Mê phim Hàn và đang tự học tiếng Hàn được 1 năm 🇰🇷\nMuốn tìm bạn nói chuyện để luyện tiếng, đổi lại mình chỉ bạn tiếng Việt nha!',
   'VN', '79', now()),
  ('a0000000-0000-4000-8000-000000000003', 'Thảo', 1996, 'female', '{vi}', '{ko,en}', '{friendship,dating}',
   '{travel,baking,k-pop}',
   E'Giáo viên tiếng Anh ở Hà Nội. Cuối tuần thích làm bánh và đi phượt. Năm sau muốn đi Seoul mùa thu 🍁',
   'VN', '01', now() - interval '3 hours'),
  ('a0000000-0000-4000-8000-000000000004', 'Minh Anh', 1999, 'female', '{vi}', '{ko}', '{language_exchange}',
   '{k-drama,reading,coffee}',
   E'Sinh viên năm cuối ngành Hàn Quốc học ở Đà Nẵng. Có thể giúp bạn luyện phát âm tiếng Việt!',
   'VN', '48', now() - interval '1 day'),
  ('a0000000-0000-4000-8000-000000000005', 'Quang', 1994, 'male', '{vi}', '{ko}', '{friendship}',
   '{football,gaming,pho}',
   E'Kỹ sư phần mềm, làm việc với đối tác Hàn Quốc. Muốn có thêm bạn bè người Hàn để hiểu văn hoá hơn.',
   'VN', '79', now() - interval '2 days'),
  ('a0000000-0000-4000-8000-000000000006', '서연', 1997, 'female', '{ko}', '{vi}', '{language_exchange,friendship}',
   '{cooking,travel,yoga}',
   E'부산에 살아요. 호이안 여행이 너무 좋아서 베트남어 공부를 시작했어요. 요리 레시피 교환해요 🍜',
   'KR', '26', now() - interval '5 hours'),
  ('a0000000-0000-4000-8000-000000000007', '지훈', 1993, 'male', '{ko}', '{vi,en}', '{dating,friendship}',
   '{running,cooking,coffee}',
   E'판교 개발자예요. 호치민 출장을 자주 가요. 맛집이랑 러닝 코스 추천해 주실 분!',
   'KR', '41', now() - interval '1 day');

-- 소개 번역: 실제로는 translate-bio 함수(Claude Haiku)가 채운다.
-- 시드에는 미리 번역해 두어 ANTHROPIC_API_KEY 없이도 소개 번역 화면을 확인할 수 있게 한다.
insert into public.profile_bio_translations (user_id, target_lang, bio, source_lang, source_hash, model)
select t.user_id, t.target_lang, t.bio, t.source_lang, public.bio_hash(p.bio), 'seed'
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'vi', 'ko',
   E'Mình làm UX designer ở Seoul. Từ sau chuyến đi Đà Nẵng, mình đang học tiếng Việt ☕\nCuối tuần mình hay leo núi Bukhansan hoặc ngồi quán cà phê sắp xếp ảnh. Mình nói chuyện từ từ nhé!'),
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'en', 'ko',
   E'I work as a UX designer in Seoul. I''ve been learning Vietnamese since a trip to Da Nang ☕\nOn weekends I hike Bukhansan or sort through photos at a café. Let''s take our time chatting!'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'ko', 'vi',
   E'린이에요, 호찌민에서 마케팅 일을 해요. 한국 드라마를 정말 좋아해서 한국어를 독학한 지 1년 됐어요 🇰🇷\n연습 삼아 대화할 친구를 찾고 있어요. 대신 저는 베트남어를 알려 줄게요!'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'en', 'vi',
   E'I''m Linh, I work in marketing in Ho Chi Minh City. I love K-dramas and have been teaching myself Korean for a year 🇰🇷\nLooking for someone to chat with for practice — in return I''ll help you with Vietnamese!'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'ko', 'vi',
   E'하노이에서 영어 선생님을 해요. 주말엔 빵 굽기랑 오토바이 여행을 좋아해요. 내년 가을엔 서울에 가 보고 싶어요 🍁'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'ko', 'vi',
   E'다낭에서 한국학을 전공하는 4학년이에요. 베트남어 발음 연습을 도와드릴 수 있어요!'),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'ko', 'vi',
   E'한국 파트너사와 일하는 소프트웨어 엔지니어예요. 문화를 더 이해하고 싶어서 한국 친구를 사귀고 싶어요.'),
  ('a0000000-0000-4000-8000-000000000006'::uuid, 'vi', 'ko',
   E'Mình sống ở Busan. Chuyến đi Hội An vui quá nên mình bắt đầu học tiếng Việt. Mình trao đổi công thức nấu ăn nhé 🍜'),
  ('a0000000-0000-4000-8000-000000000007'::uuid, 'vi', 'ko',
   E'Mình là lập trình viên ở Pangyo, hay đi công tác TP.HCM. Ai giới thiệu giúp mình quán ngon và cung đường chạy bộ với!')
) as t (user_id, target_lang, source_lang, bio)
join public.profiles p on p.user_id = t.user_id;

-- ---------------------------------------------------------------- 프로필 사진
-- 파일은 supabase/seed-media/photo/<user_id>/1.jpg (모두 AI 로 만든 가상 인물. 실제 사람 아님).
-- supabase start 때 config.toml [storage.buckets.media] 가 비공개 버킷 media 에 같은 키로 올린다.
-- 앱은 media-read-url 함수로 서명 URL 을 받아 표시한다. 시드라 검수(moderation)는 통과 상태로 넣는다.
insert into public.photos (user_id, r2_key, position, moderation_status)
select s.id, 'photo/' || s.id || '/1.jpg', 0, 'approved'
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid), ('a0000000-0000-4000-8000-000000000002'::uuid),
  ('a0000000-0000-4000-8000-000000000003'::uuid), ('a0000000-0000-4000-8000-000000000004'::uuid),
  ('a0000000-0000-4000-8000-000000000005'::uuid), ('a0000000-0000-4000-8000-000000000006'::uuid),
  ('a0000000-0000-4000-8000-000000000007'::uuid)
) as s(id);

-- ---------------------------------------------------------------- 요금제·아이템
-- Linh: Plus (받은 좋아요 목록·읽음 표시·번역 무제한). 민준은 Free 로 두어 두 화면 차이를 비교한다.
insert into public.subscriptions (user_id, store, product_id, plan, original_tx_id, status, expires_at)
values ('a0000000-0000-4000-8000-000000000002', 'app_store', 'sodam_plus_monthly', 'plus', 'seed-linh-plus', 'active', now() + interval '30 days');

insert into public.ledger_entries (user_id, item, delta, reason, ref_id)
values
  ('a0000000-0000-4000-8000-000000000001', 'opener', 3, 'grant', 'seed-minjun'),
  ('a0000000-0000-4000-8000-000000000002', 'opener', 3, 'grant', 'seed-linh'),
  ('a0000000-0000-4000-8000-000000000007', 'opener', 1, 'grant', 'seed-jihoon');

-- ---------------------------------------------------------------- 받은 좋아요 (매치 전)
-- 민준(Free): Thảo 의 좋아요 1건 → '받은 좋아요' 탭에 개수만 보임
-- Linh(Plus): 지훈의 인사 메시지 포함 좋아요 → 누가 보냈는지·인사 메시지까지 보임
insert into public.likes (from_id, to_id, opener_text)
values
  ('a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', null),
  ('a0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000002', '안녕하세요! 호치민 출장 갈 때 쌀국수 맛집 추천 받고 싶어요 😊');

-- ---------------------------------------------------------------- 오늘(KST)의 추천 — 국경 간(KR↔VN)만
insert into public.daily_picks (user_id, target_id, pick_date, score)
select s.user_id, s.target_id, (now() at time zone 'Asia/Seoul')::date, s.score
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'a0000000-0000-4000-8000-000000000002'::uuid, 0.95::real),
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'a0000000-0000-4000-8000-000000000003'::uuid, 0.82::real),
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'a0000000-0000-4000-8000-000000000004'::uuid, 0.74::real),
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'a0000000-0000-4000-8000-000000000005'::uuid, 0.61::real),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'a0000000-0000-4000-8000-000000000001'::uuid, 0.95::real),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'a0000000-0000-4000-8000-000000000006'::uuid, 0.80::real),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'a0000000-0000-4000-8000-000000000007'::uuid, 0.66::real)
) as s (user_id, target_id, score);

-- ---------------------------------------------------------------- 운영자 (로컬·테스트 브랜치 전용)
-- 민준 테스트 계정으로 '나' 탭 → 사진 검수 화면을 확인할 수 있게 한다. 운영 DB 의 운영자는 대시보드 SQL 로 따로 넣는다.
insert into public.admins (user_id) values ('a0000000-0000-4000-8000-000000000001');

-- ---------------------------------------------------------------- Edge Function 연결 (로컬)
-- 메시지·소개 번역 트리거가 로컬 Edge Runtime 을 부르도록 Vault 에 주소를 넣는다.
--   DB 컨테이너 → Kong 컨테이너(같은 도커 네트워크): http://supabase_kong_<project_id>:8000
-- 공유 비밀(sodam_db_webhook_secret)은 저장소에 두지 않는다. 각자 supabase/functions/.env 의
-- DB_WEBHOOK_SECRET 과 같은 값을 Studio SQL 로 한 번 등록한다 (README '두 기기 흐름 테스트').
-- 비밀이 없으면 트리거는 아무것도 보내지 않는다(대화·프로필 저장은 정상).
-- 프로필·번역을 넣은 뒤에 설정하므로, 위 시드 데이터는 번역 요청을 보내지 않는다.
do $$
declare
  v_existing text;
begin
  if to_regnamespace('vault') is null then
    return;
  end if;
  select decrypted_secret into v_existing from vault.decrypted_secrets where name = 'sodam_project_url';
  if v_existing is null then
    perform vault.create_secret('http://supabase_kong_sodam:8000', 'sodam_project_url', 'local edge runtime (seed)');
  elsif v_existing like 'https://%' then
    raise notice 'vault already points at % — leaving it unchanged', v_existing;
  end if;
end $$;

select p.nickname, p.country, public.current_plan(p.user_id) as plan,
       (select count(*) from public.daily_picks d where d.user_id = p.user_id) as picks_today
from public.profiles p
where p.user_id in ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002');
