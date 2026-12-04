# 소담 (SODAM)

> 말이 통하는 사람, 매일 한 명씩 — 전원 본인인증 · 실시간 번역 채팅 (1차 시장: 한국 ↔ 베트남)

근거 문서: [데이톡 정밀분석 및 차세대 채팅앱 제안서](https://claude.ai/artifact/K3uf98S6fGTtybfCQAWWZU)

## 확정된 원칙 (2026-12-03)

| 결정 | 내용 | 코드에 반영된 위치 |
| --- | --- | --- |
| 1차 시장 | 한국(KR)·베트남(VN). 일본 등은 `markets` 행 활성화만으로 확장 | `markets` 테이블, 프로필 RLS, 추천 배치, 랜딩 국가 선택 |
| 수익 원칙 | **대화 무과금**. 과금은 추천 수·번역 한도·인사 메시지권·부스트에만. 성별 무관 동일 요금 | `20261203000100_monetization.sql`, `packages/shared/src/plans.ts` |
| 운영 정책 3종 | A 소담 기본형(기본값) · B 데이톡 개선형(담, 개시자 부담·상한) · C 데이톡 동일형(핀, 법무·스토어 관문 전 잠금). 버전 4-eyes 승인·불리한 변경 7일 고지·시장별 배정 비율 | `20261204000800_pricing_policies.sql`, `apps/mobile/src/app/admin/pricing.tsx`, `docs/ARCHITECTURE.md` |
| 신뢰 | 전원 본인인증, 상호 수락 후 대화, 신고 증거 보존, 원본 신분증 미보관 | RLS·트리거, `verify-identity` 함수 |

## 구조

```
apps/
  web/        Next.js 16 랜딩페이지 (ko·vi·en) + 사전 신청 → 이후 관리자 콘솔
  mobile/     Expo SDK 58 (React Native) 앱 — 탭 5개 + 대화방
packages/
  shared/     브랜드 토큰, 도메인 상수, 요금제, DB 타입(자동 생성)
supabase/
  migrations/ 스키마 · RLS · 추천 배치 · 수익 원칙
  functions/  Edge Functions (Deno): 번역·안전, 본인확인, R2 업로드, RevenueCat 웹훅
  seed.sql    로컬 테스트 계정 7명 (민준 KR·Free / Linh VN·Plus 외) + 오늘의 추천 + 번역된 소개
  tests/      로컬 Postgres 로 돌리는 RLS 스모크 테스트 (23개) + 시드 검사 (3개)
docs/ARCHITECTURE.md  설계 결정과 보류 항목
```

## 시작하기

사전 준비: Node 22, pnpm 10, Docker(Supabase 로컬), Deno 2(함수 검사)

```bash
pnpm install
```

```bash
pnpm db:start            # supabase start — 로컬 Postgres·Auth·Realtime·Studio
```

```bash
pnpm db:types            # 스키마 → packages/shared/src/database.types.ts
```

```bash
cp apps/web/.env.example apps/web/.env.local && pnpm dev:web          # http://localhost:3000
```

```bash
cp apps/mobile/.env.example apps/mobile/.env && pnpm dev:mobile       # Expo Dev Server
```

Edge Functions 로컬 실행:

```bash
cp supabase/functions/.env.example supabase/functions/.env && supabase functions serve --env-file supabase/functions/.env
```

## 두 기기 흐름 테스트 (로컬 Supabase)

`supabase/seed.sql` 이 본인인증을 마친 테스트 계정과 오늘(KST)의 추천을 넣는다. 한국 남성·베트남 여성 두 계정으로 좋아요 → 매치 → 대화 → 번역을 실제 기기 두 대에서 확인한다.

| 계정 | 나라·요금제 | 확인할 것 |
| --- | --- | --- |
| `minjun@sodam.test` | KR · Free · 인사 메시지권 3 | 첫 추천 카드가 Linh, 소개가 한국어로 번역됨, 받은 좋아요는 개수(1)만 |
| `linh@sodam.test` | VN · Plus · 인사 메시지권 3 | 첫 추천 카드가 민준, 받은 좋아요 목록에 지훈의 인사 메시지, 읽음 표시 |

그 밖에 `thao`·`minhanh`·`quang`(VN), `seoyeon`·`jihoon`(KR) `@sodam.test` 도 같은 방식으로 로그인된다.

1. `pnpm db:start` (이미 켜져 있으면 `supabase db reset`). 추천은 KST 날짜 기준이라 **다음 날에는 `supabase db reset` 으로 다시 넣는다.**
2. `supabase/functions/.env` 에 임의로 정한 `DB_WEBHOOK_SECRET` 과 `ANTHROPIC_API_KEY` 를 넣고, 같은 비밀을 로컬 Studio(http://localhost:54323) SQL 에서 한 번 등록한 뒤 `supabase functions serve --env-file supabase/functions/.env` (비밀은 저장소에 두지 않는다. `db reset` 후에는 다시 등록)

   ```sql
   select vault.create_secret('<.env 의 DB_WEBHOOK_SECRET 값>', 'sodam_db_webhook_secret');
   ```

3. 앱 `.env` 의 `EXPO_PUBLIC_SUPABASE_URL` 은 실기기에서 `127.0.0.1` 대신 **PC 의 LAN IP** (`http://192.168.x.x:54321`), 키는 `supabase status` 의 publishable key
4. 기기 A 는 민준, 기기 B 는 Linh 로 로그인. 6자리 코드는 PC 의 로컬 메일함 http://localhost:54324 에서 확인
5. 서로 좋아요 → 매치 화면 → 대화방에서 메시지를 보내면 상대 기기에 원문이 먼저, 1~3초 뒤 번역이 붙는다

키 없이도 소개 번역 화면은 보인다(시드에 번역을 미리 넣어 둠). 메시지 번역과 새로 저장한 소개의 번역만 `ANTHROPIC_API_KEY` 가 필요하다. 함수를 나중에 켰다면 Studio SQL 에서 `select public.backfill_bio_translations();` 로 빠진 소개 번역을 다시 요청한다.

**프로필 사진**: 시드 7명은 `supabase/seed-media/photo/<user_id>/1.jpg` (AI 생성 가상 인물)를 쓴다. `supabase start` 가 비공개 버킷 `media` 에 올리고, 앱은 `media-read-url` 함수가 RLS 로 거른 서명 URL(1시간)만 받는다. 운영은 `R2_*` 비밀이 있으면 같은 키로 R2 에 서명한다. 운영 DB 에는 테스트 계정·사진을 넣지 않는다.

**사진 올리기·정리**: 앱 '나' 탭의 사진 칸(최대 6장, 맨 앞이 대표)에서 고르면 가로 1080px JPEG 로 다시 인코딩(촬영 위치 등 EXIF 제거)한 뒤 `media-upload-url` 의 서명 URL 로 올리고 `photos` 행을 검수 대기(`pending`)로 만든다. 검수 통과 전에는 본인에게만 보인다. 행을 만들지 못했거나 지운 사진·탈퇴 계정의 파일은 `media-cleanup` 이 매일 04:00 KST 에 지운다(24시간 유예, 신고 증거로 남은 파일은 보존). 수동 점검: 같은 비밀 헤더로 `{"dryRun": true}` 를 보내면 지우지 않고 대상 수만 돌려준다.

**사진 AI 1차 검수**: `photos` 에 검수 대기 행이 생기면 트리거가 `photo-moderate` 를 부르고, Claude 가 사진(+ 이미 승인된 본인 사진 최대 2장, 신고 나이·성별)을 보고 라벨을 붙인다. 최종 상태는 코드 규칙(`_shared/photo-policy.ts`)이 정한다.
- 문제없음 → `approved` (바로 노출) · 노출/성적/폭력/혐오/연락처·QR → `rejected` (대기열에 `resolved` 로 감사 기록)
- 미성년 의심(우선순위 1) · 타인/연예인/스톡 의심 · 스크린샷/AI 생성 · 대표 사진인데 얼굴이 안 보임 · AI 판정 실패 → `pending` 유지 + `moderation_queue(source='auto_photo')` 로 운영자 판단
- 트리거 호출이 실패해 판정 없이 10분 넘게 남은 사진은 15분마다 다시 보낸다. 비밀(`DB_WEBHOOK_SECRET`·`ANTHROPIC_API_KEY`)이 없으면 함수는 503 이고 사진은 계속 검수 대기로 남는다.

**운영자 사진 검수**: 운영자 계정에는 '나' 탭에 '사진 검수 (운영자)' 버튼이 보이고, AI 가 넘긴 사진을 우선순위·오래된 순으로 처리한다(사진 · 이미 승인된 본인 사진 · AI 라벨과 요약 → 승인 또는 사유를 골라 반려).
- 처리 기준: 우선순위 1(미성년 의심) **1시간**, 2 24시간, 나머지 72시간. 넘긴 건은 빨간 '기준 초과'로 표시된다.
- 반려 사유는 사용자 화면에 사유별 문구로 보인다. 미성년 의심·타인 사진은 '운영 정책' 공통 문구로 반려한다(구체 사유를 알리면 악용됨). AI 자동 반려도 같은 사유 코드(노출·폭력/혐오·연락처)를 남긴다.
- 운영자 지정은 대시보드 SQL 로만: `insert into public.admins (user_id) select id from auth.users where email = '<운영자 이메일>';` (로컬·테스트 브랜치 시드에서는 민준 테스트 계정이 운영자)
- 권한 검사는 DB 함수(`admin_photo_queue`·`admin_decide_photo`)가 하고, `admin-photo-queue` 함수는 그 결과에 든 사진만 서명 URL 로 내준다.

**긴급 알림 (Slack)**: 우선순위 1 검수 건(미성년 의심 사진 · 미성년/성적/사기 신고)이 대기열에 들어오는 순간 Slack 채널로 한 줄 알림이 간다. 밤·주말에도 1시간 기준을 지키기 위함.
- 보내는 내용: 종류 · AI 라벨 · AI 요약(200자) · 대기열 ID 앞 8자리. 사진·닉네임·이메일은 보내지 않는다(검수 화면에서 확인).
- 1시간 안에 처리되지 않으면 10분마다 확인해 '처리 기준 초과' 알림을 한 번 더 보낸다(같은 건은 한 번만).
- 설정: Slack 앱 → Incoming Webhooks → 운영 채널용 URL 발급 → Supabase Dashboard → Integrations → Vault 에 이름 `sodam_ops_alert_webhook_url` 로 저장. 없으면 알림만 건너뛰고 대기열은 정상 동작한다.

**운영 정책 · 요금 (운영자)**: '나' 탭 → '운영 정책 · 요금 (운영자)'에서
- 정책 A·B·C 카드: 배정 사용자 · 28일 결제자 · 28일 환불률, 적용 중 버전 값, 승인 대기·예약 버전(바뀐 값은 `이전 → 새 값`으로 강조)
- **새 버전 초안** → 다른 운영자가 **승인**(본인 초안은 승인 불가, 철회만). 사용자에게 불리한 변경은 승인 시 7일 뒤 적용 예약을 묻는다
- **시장별 신규 배정 비율**(B%·C%, 나머지 A)과 기존 사용자 A↔B 선택 허용. 새로 본인인증한 사람에게만 적용
- **정책 C 관문**(법무·스토어): 근거 메모와 함께 승인/취소. 둘 다 승인 전에는 C 비율 입력이 잠긴다
- **변경 기록**: 초안·승인·반려·비율·관문·가드레일 자동 중지 최근 30건
- B·C 를 실제로 열기 전 남은 일: 스토어에 담·핀 상품 등록(`DAM_PACKS`·`PIN_PACKS`), 사용자 화면(담 미터·충전·포인트), C 는 실측 단가 버전 승인

**미성년 확인 시 계정 처리**: 검수 화면의 반려 패널에서 '반려 + 계정 정지'를 누르면(확인 한 번 더)
- 사진은 '운영 정책' 공통 사유로 반려, 계정은 `suspended`, 제재 이력 `sanctions` 에 `suspend_pending_review`(사유 `underage_suspected_photo`, 처리한 운영자)로 남는다.
- 정지는 기간 없이 운영자가 본인인증 결과를 다시 확인할 때까지 유지. 정지된 사용자는 '계정 이용이 제한됐어요' 화면만 보며(사유는 표시하지 않음), 다른 사람의 목록·대화에서 빠진다.
- 이후 처리는 '나' 탭 → '정지 계정 확인 (운영자)'에서: 생년·성별·국가·본인인증 방식과 일시·반려 사진 수를 보고 판단 근거 메모와 함께
  - **성인 확인 · 정지 해제** → `active` + 제재 이력 `reinstated`
  - **미성년 확정 · 영구 정지** → `banned` + 제재 이력 `permanent_ban`(`underage_confirmed`) + 30일 뒤 삭제 예약(`account_purges`)

**대화 상대가 이용 제한됐을 때**: 상대 대화 목록에는 '이용 제한된 계정이에요', 대화방에는 입력창 대신 안내(약속 취소 · 돈·사진·연락처 요구 시 신고)가 보인다. 정지 사유(미성년 등)는 알리지 않는다. 제한된 사람에게는 메시지를 보낼 수 없고(RLS), 해제되면 안내가 사라지고 대화가 다시 열린다.

**개인정보 보관 기간 (미성년 확정 계정)**: 영구 정지 후 **30일** 보관(수사 협조 요청 대비) → 매일 03:30 KST `purge_restricted_accounts()` 가 사진·보낸 메시지·프로필을 지우고, 파일은 이어지는 미디어 정리(04:00 KST)가 지운다.
- 남기는 것: `users` 행(`banned`) · 본인인증 중복 차단 해시(재가입 차단, 인증사 참조값은 삭제) · 제재 이력 · 신고 증거(`reports.snapshot`, 신고 처리 기준을 따름)
- 수사기관 보존 요청이 오면 삭제를 미룬다: `update public.account_purges set legal_hold_until = '<보존 기한>' where user_id = '<user_id>';`
- 30일 안에 해제된 계정은 지우지 않는다.

## iOS 시뮬레이터 (Mac)

Apple 개발자 계정 없이 볼 수 있다. EAS 프로젝트 `@sangsoolee/sodam`, 빌드 설정은 `apps/mobile/eas.json`.

- **클라우드 빌드(권장)**: `cd apps/mobile && npx eas-cli@latest build -p ios --profile simulator` → 끝나면 나오는 링크에서 `.tar.gz` 를 받아 풀고, `.app` 을 시뮬레이터 창에 끌어다 놓는다.
  - 값은 EAS 환경 변수 `preview` 에서 가져온다: `EXPO_PUBLIC_SUPABASE_URL`·`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`(테스트 브랜치, 등록됨), `EXPO_PUBLIC_TEST_PASSWORD`(테스트 로그인 버튼용 — expo.dev → 프로젝트 → Environment variables 에서 Sensitive 로 직접 입력)
  - `production` 환경에는 테스트 비밀번호를 넣지 않는다.
- **Mac 에서 직접**: `apps/mobile/.env` 에 위 세 값을 넣고 `npx expo start --ios`(Expo Go) 또는 `npx expo run:ios`(Xcode 빌드, CocoaPods 필요).

## 웹 테스트 빌드 (Supabase 브랜치)

운영 DB 와 분리된 Supabase 브랜치(`web-test`)에 시드를 넣고, Expo 웹 빌드를 별도 Vercel 프로젝트로 띄운다. 빌드 설정은 `apps/mobile/vercel.json`.

| Vercel 환경변수 | 값 |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` · `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 브랜치의 API URL · publishable key |
| `EXPO_PUBLIC_TEST_PASSWORD` | 브랜치 테스트 계정 비밀번호. **있을 때만** 로그인 화면에 테스트 계정 버튼이 생긴다. 운영 빌드에는 넣지 않는다 (번들에 그대로 들어감) |

- 브랜치는 시간당 과금되므로 테스트가 끝나면 Supabase 대시보드 → Branches 에서 삭제한다
- 브랜치에는 번역 비밀(Vault·`ANTHROPIC_API_KEY`)이 없어 새 메시지는 번역되지 않는다. 시드 대화(민준 ↔ Minh Anh)에는 번역을 미리 넣어 두었다
- 새로 만든 DB(브랜치·재구축)는 기본 권한이 없으므로 테이블 권한은 `20261204000200_explicit_grants.sql` 이 명시적으로 준다

## 검증 명령

| 명령 | 내용 |
| --- | --- |
| `pnpm typecheck` | shared · web · mobile 타입 검사 (Turborepo) |
| `pnpm lint` | ESLint (web: next, mobile: expo) |
| `pnpm test:db` | 마이그레이션 적용 → RLS·트리거·과금 원칙 시나리오 + 요금 정책 A·B·C 시나리오(`pricing_smoke.sql`, 별도 DB) + 시드 적용 후 두 계정 화면 조건·번역 트리거 검사 (PG 환경변수 사용) |
| `pnpm check:functions` | Edge Functions `deno check` + `deno lint` |

CI(`.github/workflows/ci.yml`)가 위 네 가지와 웹 빌드, Expo iOS·Android 번들을 PR마다 실행합니다.

## 배포 현황 (2026-12-03 연결)

| 구성 | 값 | 상태 |
| --- | --- | --- |
| 랜딩 (Vercel `othnieldevs/sodam`) | https://sodam-pink.vercel.app — 루트 `apps/web`, Node 22, 함수 리전 `icn1`(서울) | 배포·사전 신청 실제 저장 확인 |
| 배포 브랜치 | `claude/quirky-rubin-qbtkpi` (현재 저장소 유일 브랜치 → 프로덕션) | push 시 자동 배포 |
| Supabase (`sodam`, ap-northeast-2) | `https://bnovbebyttlfaorstyfz.supabase.co` | 마이그레이션 7개 적용(소개 번역·소개 수정 상한 포함). Security Advisor: anon 노출 0건, RLS 평가용 헬퍼 10건만 로그인 사용자에게 의도적 허용 |
| Edge Functions | `translate-message`·`translate-bio`·`revenuecat-webhook`(JWT 검증 끔, 자체 비밀 검증) / `verify-identity`·`media-upload-url`(JWT 검증) | 배포됨, **시크릿 입력 대기** |
| 메시지 → 번역 | `messages` INSERT 트리거 → `pg_net` → `translate-message` (URL·비밀은 Vault) | 연결됨 |
| 소개 → 번역 | `profiles.bio` 저장 트리거 → `pg_net` → `translate-bio` → `profile_bio_translations` (ko·vi·en) | 연결됨 (2026-12-03 적용·배포, 백필 대상 0건). 시크릿 입력 후 동작 |
| 오늘의 추천 | `pg_cron` `sodam-daily-picks` 매일 20:00 UTC = 05:00 KST | 등록됨 |
| 요금 정책 | `sodam-pricing-holds` 10분마다(무응답 담 예약·미수락 인사 반환) · `sodam-pricing-guardrail` 매일 00:15 UTC(환불률 가드레일) | 마이그레이션 `20261204000800` 적용 시 등록 |

공개 키(publishable)는 RLS 로 권한이 제한되므로 클라이언트에 넣어도 된다. 앱 `.env`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://bnovbebyttlfaorstyfz.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_DRkDqSKdhrxuVE9h6BOdPQ_S0iFt_M9
```

### 남은 수동 단계 (값은 대시보드에서 직접 입력 — 저장소·대화에 남기지 않음)

Supabase Dashboard → Edge Functions → Secrets:

| 시크릿 | 값 | 없으면 |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Claude API 키 | 번역·안전 판정·사진 검수 실패 (원문 대화는 정상, 새 사진은 검수 대기로 남음) |
| `DB_WEBHOOK_SECRET` | Vault `sodam_db_webhook_secret` 값 복사 (Dashboard → Integrations → Vault) | 번역 호출이 401, 미디어 정리·사진 검수가 503 |
| `IDENTITY_HASH_KEY` | 32바이트 이상 임의값. **한 번 정하면 교체 금지** | 본인인증 불가 |
| `REVENUECAT_WEBHOOK_SECRET` | RevenueCat 웹훅 Authorization 값과 동일 | 결제 반영 불가 |
| `R2_ACCOUNT_ID`·`R2_ACCESS_KEY_ID`·`R2_SECRET_ACCESS_KEY`·`R2_BUCKET` | Cloudflare R2 (버킷 비공개, 토큰은 그 버킷만 Object Read & Write) | Supabase Storage `media` 버킷을 찾다가 사진 업로드·열람 실패 |
| `IDENTITY_PROVIDER` | 사업자 계약 후 `kr_pass`·`vn_ekyc` (원격에서 `mock` 은 거부됨) | 본인인증 불가 |

Vault(Dashboard → Integrations → Vault): `sodam_ops_alert_webhook_url` = Slack Incoming Webhook URL — 없으면 긴급 검수 알림이 가지 않는다.

Auth 이메일 (운영·테스트 브랜치 각각, 대시보드에서): 앱은 메일의 **6자리 코드**를 입력받는다. 원격 프로젝트는 `config.toml` 의 템플릿을 쓰지 않으므로
- Authentication → Emails → **Magic Link** 와 **Confirm signup** 본문을 `supabase/templates/otp.html` 내용(`{{ .Token }}` 포함)으로 바꾼다 — 기본 템플릿은 링크만 보내서 앱에서 로그인할 수 없다
- 같은 화면에서 OTP 길이 6자리 확인(앱 입력칸이 6자리)
- Authentication → URL Configuration → Site URL 을 `localhost:3000` 대신 실제 주소로 (테스트: `https://sodam-app-test.vercel.app`)

그 밖: Auth → URL Configuration 에 앱 딥링크 `sodam://` 추가, 이메일 OTP 발송용 SMTP 설정, 커스텀 도메인 연결 후 Vercel `NEXT_PUBLIC_SITE_URL` 교체.

### 새 환경을 처음부터 만들 때

1. Supabase 프로젝트 생성 → `supabase link` → `supabase db push`
2. Vault 에 `sodam_project_url`(프로젝트 URL)·`sodam_db_webhook_secret`(임의값) 등록 — 없으면 번역 트리거는 아무것도 보내지 않는다
3. `supabase functions deploy` (verify_jwt 는 `supabase/config.toml` 기준) → 위 시크릿 입력
4. Vercel: 루트 `apps/web`, Node 22, `SUPABASE_URL`·`SUPABASE_PUBLISHABLE_KEY`·`NEXT_PUBLIC_SITE_URL`
5. EAS: 프로필은 `apps/mobile/eas.json`(simulator·development·preview·production), 환경 변수는 EAS 환경별로 등록 → `npx eas-cli@latest build --profile development`
