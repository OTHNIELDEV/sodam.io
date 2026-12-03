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

## 배포 시 연결할 것

1. Supabase 프로젝트 생성 → `supabase link` → `supabase db push`
2. Database Webhook: `messages` INSERT → `translate-message` (헤더 `x-webhook-secret`)
3. `pg_cron`: 매일 05:00 KST `select public.generate_daily_picks();`
4. 시크릿: `supabase secrets set --env-file supabase/functions/.env`
5. Vercel: `apps/web` 루트, `SUPABASE_URL`·`SUPABASE_PUBLISHABLE_KEY`
6. EAS: `npx eas-cli@latest build --profile development`
