# 소담 (SODAM)

> 말이 통하는 사람, 매일 한 명씩 — 전원 본인인증 · 실시간 번역 채팅 (1차 시장: 한국 ↔ 베트남)

근거 문서: [데이톡 정밀분석 및 차세대 채팅앱 제안서](https://claude.ai/artifact/K3uf98S6fGTtybfCQAWWZU)

## 확정된 원칙 (2026-12-03)

| 결정 | 내용 | 코드에 반영된 위치 |
| --- | --- | --- |
| 1차 시장 | 한국(KR)·베트남(VN). 일본 등은 `markets` 행 활성화만으로 확장 | `markets` 테이블, 프로필 RLS, 추천 배치, 랜딩 국가 선택 |
| 수익 원칙 | **대화 무과금**. 과금은 추천 수·번역 한도·인사 메시지권·부스트에만. 성별 무관 동일 요금 | `20261203000100_monetization.sql`, `packages/shared/src/plans.ts` |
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
  tests/      로컬 Postgres 로 돌리는 RLS 스모크 테스트 (22개) + 시드 검사 (3개)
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

## 검증 명령

| 명령 | 내용 |
| --- | --- |
| `pnpm typecheck` | shared · web · mobile 타입 검사 (Turborepo) |
| `pnpm lint` | ESLint (web: next, mobile: expo) |
| `pnpm test:db` | 마이그레이션 적용 → RLS·트리거·과금 원칙 22개 시나리오 + 시드 적용 후 두 계정 화면 조건·번역 트리거 3개 검사 (PG 환경변수 사용) |
| `pnpm check:functions` | Edge Functions `deno check` + `deno lint` |

CI(`.github/workflows/ci.yml`)가 위 네 가지와 웹 빌드, Expo iOS·Android 번들을 PR마다 실행합니다.

## 배포 현황 (2026-12-03 연결)

| 구성 | 값 | 상태 |
| --- | --- | --- |
| 랜딩 (Vercel `othnieldevs/sodam`) | https://sodam-pink.vercel.app — 루트 `apps/web`, Node 22, 함수 리전 `icn1`(서울) | 배포·사전 신청 실제 저장 확인 |
| 배포 브랜치 | `claude/quirky-rubin-qbtkpi` (현재 저장소 유일 브랜치 → 프로덕션) | push 시 자동 배포 |
| Supabase (`sodam`, ap-northeast-2) | `https://bnovbebyttlfaorstyfz.supabase.co` | 마이그레이션 4개 적용. Security Advisor: anon 노출 0건, RLS 평가용 헬퍼 10건만 로그인 사용자에게 의도적 허용 |
| Edge Functions | `translate-message`·`revenuecat-webhook`(JWT 검증 끔, 자체 비밀 검증) / `verify-identity`·`media-upload-url`(JWT 검증) | 배포됨, **시크릿 입력 대기** |
| 메시지 → 번역 | `messages` INSERT 트리거 → `pg_net` → `translate-message` (URL·비밀은 Vault) | 연결됨 |
| 소개 → 번역 | `profiles.bio` 저장 트리거 → `pg_net` → `translate-bio` → `profile_bio_translations` (ko·vi·en) | **원격 미적용** — 마이그레이션 `20261204000000` 적용·함수 배포 후 `backfill_bio_translations()` 1회 |
| 오늘의 추천 | `pg_cron` `sodam-daily-picks` 매일 20:00 UTC = 05:00 KST | 등록됨 |

공개 키(publishable)는 RLS 로 권한이 제한되므로 클라이언트에 넣어도 된다. 앱 `.env`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://bnovbebyttlfaorstyfz.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_DRkDqSKdhrxuVE9h6BOdPQ_S0iFt_M9
```

### 남은 수동 단계 (값은 대시보드에서 직접 입력 — 저장소·대화에 남기지 않음)

Supabase Dashboard → Edge Functions → Secrets:

| 시크릿 | 값 | 없으면 |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Claude API 키 | 번역·안전 판정 실패 (원문 대화는 정상) |
| `DB_WEBHOOK_SECRET` | Vault `sodam_db_webhook_secret` 값 복사 (Dashboard → Integrations → Vault) | 번역 호출이 401 |
| `IDENTITY_HASH_KEY` | 32바이트 이상 임의값. **한 번 정하면 교체 금지** | 본인인증 불가 |
| `REVENUECAT_WEBHOOK_SECRET` | RevenueCat 웹훅 Authorization 값과 동일 | 결제 반영 불가 |
| `R2_ACCOUNT_ID`·`R2_ACCESS_KEY_ID`·`R2_SECRET_ACCESS_KEY`·`R2_BUCKET` | Cloudflare R2 | 사진 업로드 불가 |
| `IDENTITY_PROVIDER` | 사업자 계약 후 `kr_pass`·`vn_ekyc` (원격에서 `mock` 은 거부됨) | 본인인증 불가 |

그 밖: Auth → URL Configuration 에 앱 딥링크 `sodam://` 추가, 이메일 OTP 발송용 SMTP 설정, 커스텀 도메인 연결 후 Vercel `NEXT_PUBLIC_SITE_URL` 교체.

### 새 환경을 처음부터 만들 때

1. Supabase 프로젝트 생성 → `supabase link` → `supabase db push`
2. Vault 에 `sodam_project_url`(프로젝트 URL)·`sodam_db_webhook_secret`(임의값) 등록 — 없으면 번역 트리거는 아무것도 보내지 않는다
3. `supabase functions deploy` (verify_jwt 는 `supabase/config.toml` 기준) → 위 시크릿 입력
4. Vercel: 루트 `apps/web`, Node 22, `SUPABASE_URL`·`SUPABASE_PUBLISHABLE_KEY`·`NEXT_PUBLIC_SITE_URL`
5. EAS: `npx eas-cli@latest build --profile development`
