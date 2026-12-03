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
  tests/      로컬 Postgres 로 돌리는 RLS 스모크 테스트 (21개 시나리오)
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

## 검증 명령

| 명령 | 내용 |
| --- | --- |
| `pnpm typecheck` | shared · web · mobile 타입 검사 (Turborepo) |
| `pnpm lint` | ESLint (web: next, mobile: expo) |
| `pnpm test:db` | 마이그레이션 적용 → RLS·트리거·과금 원칙 21개 시나리오 (PG 환경변수 사용) |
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
