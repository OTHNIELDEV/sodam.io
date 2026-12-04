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

## 웹 테스트 빌드 (Supabase 브랜치)

운영 DB 와 분리된 Supabase 브랜치(`web-test`)에 시드를 넣고, Expo 웹 빌드를 별도 Vercel 프로젝트로 띄운다. 빌드 설정은 `apps/mobile/vercel.json`.

| Vercel 환경변수 | 값 |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` · `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 브랜치의 API URL · publishable key |
| `EXPO_PUBLIC_TEST_PASSWORD` | 브랜치 테스트 계정 비밀번호. **있을 때만** 로그인 화면에 테스트 계정 버튼이 생긴다. 운영 빌드에는 넣지 않는다 (번들에 그대로 들어감) |

- 브랜치는 시간당 과금되므로 테스트가 끝나면 Supabase 대시보드 → Branches 에서 삭제한다
- 브랜치에는 번역 비밀(Vault·`ANTHROPIC_API_KEY`)이 없어 새 메시지는 번역되지 않는다. 시드 대화(민준 ↔ Minh Anh)에는 번역을 미리 넣어 두었다
- 새로 만든 DB(브랜치·재구축)는 기본 권한이 없으므로 테이블 권한은 `20261204000200_explicit_grants.sql` 이 명시적으로 준다

## 앱 빌드 (EAS · iOS·Android 동시)

설정은 `apps/mobile/eas.json`. Expo 프로젝트 `@sangsoolee/sodam` 에 연결되어 있다 (`app.json` 의 `extra.eas.projectId`). 명령은 모두 `apps/mobile` 에서 실행한다.

| 프로필 | 용도 | 명령 |
| --- | --- | --- |
| `development` | 개발 빌드 (dev client). JS 는 PC 의 `pnpm dev:mobile` 에서 받고, Supabase 주소는 로컬 `.env` 를 쓴다 | `npx eas-cli@latest build --profile development --platform all` |
| `development-simulator` | iOS 시뮬레이터용 개발 빌드 | `npx eas-cli@latest build --profile development-simulator --platform ios` |
| `preview` | 실기기 테스트용 (Android .apk, iOS 애드혹 — 기기 UDID 등록 필요) · 운영 Supabase | `npx eas-cli@latest build --profile preview --platform all` |
| `production` | 스토어 제출용 (.aab / App Store). 빌드 번호는 EAS 가 자동 증가 | `npx eas-cli@latest build --profile production --platform all` |

- `preview`·`production` 은 `eas.json` 의 `env` 로 운영 Supabase URL·publishable key(공개값)를 넣는다. `EXPO_PUBLIC_TEST_PASSWORD` 는 넣지 않는다.
- 네이티브 라이브러리(`react-native-keyboard-controller`·`@shopify/flash-list`·`expo-crypto` 등)를 더하거나 바꾸면 Expo Go 로는 열리지 않으니 `development` 빌드를 다시 만든다.

### OTA 업데이트 (EAS Update · 심사 없이 JS 배포)

`expo-updates` 설치됨, `runtimeVersion` 정책은 `fingerprint` (네이티브 의존성·설정이 바뀌면 런타임 버전이 자동으로 바뀜).

1. 연결 완료: `app.json` 의 `updates.url` 이 설정되어 있어, 지금부터 만드는 `preview`·`production` 빌드는 업데이트를 받는다
2. 배포: `pnpm ota --channel preview --message "대화방 키보드 수정"` (`apps/mobile` 에서, 운영은 `--channel production`). 업데이트는 빌드와 같은 프로필의 `channel` 로만 간다
3. 적용 시점은 채널마다 다르다 (`src/lib/updates.ts`)

| 채널 | 확인 | 적용 |
| --- | --- | --- |
| `preview` | 실행할 때 + 앱이 다시 앞으로 올 때 (10분 간격) | **내려받는 즉시 재시작** — 테스터가 바로 확인 |
| `production` | 같음 | **다음 실행 때** — 대화 중 갑작스러운 재시작 방지 |
| `production` + `--critical` | 같음 | **앱을 막 열거나 1분 넘게 나갔다 돌아온 뒤 15초 안**에, 대화방·로그인·가입 화면이 아니면 즉시 재시작. 그 순간을 놓치면 다음 기회 또는 다음 실행 |

**긴급 업데이트** (`pnpm ota --channel production --message "…" --critical`): 스크립트가 `app.json` 의 `extra.criticalIndex` 를 1 올려 배포한다. 앱은 받은 업데이트의 값이 실행 중인 버전보다 크면 긴급으로 본다. 긴급 다음에 일반 업데이트가 나와도 둘 다 못 받은 기기는 긴급으로 처리된다. **배포 후 `app.json` 을 커밋한다** (다음 빌드·업데이트의 기준값). `extra` 는 `fingerprint.config.js` 에서 런타임 버전 계산에서 빼 두었다 — 빼지 않으면 이 값을 올릴 때마다 런타임 버전이 바뀌어 기존 빌드에 업데이트가 가지 않는다.

- 업데이트는 **같은 fingerprint 로 만든 빌드에만** 간다. 네이티브 라이브러리를 더하거나 `app.json` 의 네이티브 설정(권한·플러그인·아이콘 등)을 바꿨다면 `eas update` 가 아니라 새 빌드가 필요하다
- 개발 빌드(`development`)는 PC 의 Metro 에서 JS 를 받으므로 OTA 와 무관하다
- 되돌리기: `npx eas-cli@latest update:rollback`


## 검증 명령

| 명령 | 내용 |
| --- | --- |
| `pnpm typecheck` | shared · web · mobile 타입 검사 (Turborepo) |
| `pnpm lint` | ESLint (web: next, mobile: expo) |
| `pnpm test:db` | 마이그레이션 적용 → RLS·트리거·과금 원칙 23개 시나리오 + 시드 적용 후 두 계정 화면 조건·번역 트리거 3개 검사 (PG 환경변수 사용) |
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

그 밖: Auth → URL Configuration 에 앱 딥링크 `sodam://` 추가, 이메일 OTP 발송용 SMTP 설정, 커스텀 도메인 연결 후 Vercel `NEXT_PUBLIC_SITE_URL` 교체.

### 새 환경을 처음부터 만들 때

1. Supabase 프로젝트 생성 → `supabase link` → `supabase db push`
2. Vault 에 `sodam_project_url`(프로젝트 URL)·`sodam_db_webhook_secret`(임의값) 등록 — 없으면 번역 트리거는 아무것도 보내지 않는다
3. `supabase functions deploy` (verify_jwt 는 `supabase/config.toml` 기준) → 위 시크릿 입력
4. Vercel: 루트 `apps/web`, Node 22, `SUPABASE_URL`·`SUPABASE_PUBLISHABLE_KEY`·`NEXT_PUBLIC_SITE_URL`
5. EAS: `apps/mobile` 에서 `npx eas-cli@latest build --profile development --platform all` (위 '앱 빌드' 참고. 다른 Expo 계정으로 옮길 때만 `eas init` 을 다시 한다)
