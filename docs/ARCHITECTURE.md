# 소담 아키텍처

제안서 6장의 원칙을 그대로 따른다: **앱과 웹은 Supabase에만 직접 연결하고, 외부 API 키(AI·본인확인·결제·R2)는 Edge Functions 안에만 둔다.** 권한은 화면이 아니라 RLS가 강제한다.

## 계층

| 계층 | 선택 | 이 저장소의 위치 |
| --- | --- | --- |
| 모바일 | Expo SDK 58 + expo-router | `apps/mobile` |
| 웹·관리자 | Next.js 16 (App Router, Cache Components) + Vercel | `apps/web` |
| 인증·DB | Supabase Auth + Postgres 17 + pgvector, RLS | `supabase/migrations` |
| 실시간 | Supabase Realtime (`messages`, `message_translations`, `matches`) | 마이그레이션 마지막 줄 |
| 서버 로직 | Supabase Edge Functions (Deno) | `supabase/functions` |
| AI | Claude API — 번역 `claude-haiku-5-5`, 안전 판정 `claude-opus-5-5` | `_shared/claude.ts` |
| 미디어 | Cloudflare R2, 서명 URL만 | `media-upload-url` |
| 결제 | StoreKit 2 · Play Billing → RevenueCat → 웹훅 | `revenuecat-webhook` |

## 메시지 한 통의 흐름

0. 앱은 기기에서 만든 UUID로 말풍선을 먼저 그린다(낙관적 전송, '보내는 중'). 같은 id로 재시도하면 기본키 충돌(23505)이 나므로 중복 저장되지 않는다. 앱이 다시 앞으로 오면 최근 50건을 다시 받아 Realtime 공백을 메운다
1. 앱이 `messages`에 INSERT → RLS `can_send_in_conversation()`이 참여자·매치 유지·상호 차단 없음·본인 계정 활성을 확인
2. Realtime이 원문을 상대에게 즉시 전달 (번역을 기다리지 않음)
3. `messages` INSERT 트리거 → `pg_net` 비동기 호출 → `translate-message` (URL·공유 비밀은 Vault, `20261203000300_wiring.sql`)
   - 수신자 모국어 ≠ 발신자 모국어이고 수신자가 번역을 켰으면 `consume_translation_quota()` (무료 하루 30회, 원자적) 후 Haiku 번역
   - 1차 규칙 필터(한·베·영 송금/외부 메신저/성적 강요 패턴)에 걸린 메시지만 Opus 안전 판정
4. 번역문 → `message_translations` → Realtime → 말풍선 아래 표시
5. 플래그 → `messages.safety_flags`(수신자 경고 배너) + `moderation_queue`

**비용 설계**: 모든 메시지에 상위 모델을 쓰면 비용이 대화량에 비례한다. 규칙 필터가 상위 모델 호출을 의심 메시지로 제한하고, 놓친 건은 신고 경로가 보완한다. 필터 패턴은 운영 데이터로 보강한다.

## 수익 원칙: 대화 무과금 (확정)

- 메시지는 어떤 경우에도 원장(`ledger_entries`)을 건드리지 않는다 — 테스트 `messaging is free`로 고정
- 과금 지점: 하루 추천 수(5/15), 번역 한도(30/무제한), 받은 좋아요 목록(플러스), 인사 메시지권(수락 전 첫 메시지 1개 차감), 부스트
- 요금·한도 로직은 `gender`를 참조하지 않는다
- 앱은 `my_entitlements()` 하나로 기능 노출을 결정 → 가격 실험 시 이 함수와 `plans.ts`만 바뀐다

## 데이터 무결성

| 대상 | 장치 |
| --- | --- |
| 원장, 제재 이력, 동의 이력 | UPDATE/DELETE 금지 트리거 (추가 전용) |
| 신고 증거 | INSERT 시 DB 원본 메시지를 `snapshot`으로 복사, 같은 대화방 메시지만, 이후 불변 |
| 클라이언트 위조 | `safety_flags`·`moderation_status`·`created_at`은 클라이언트 값 무시, UPDATE는 컬럼 권한으로 `read_at`·`seen_at`·`closed_at`만 |
| 웹훅 재전송 | `ledger_entries (reason, ref_id, item)` 유니크로 멱등 |
| 중복 가입·재가입 | `verifications.dedupe_hash` (국가+사업자 고유키의 HMAC) passed 유니크 |
| 사진 경로 | RLS가 `photo/<본인 uid>/` 경로만 허용 |

## 의도적으로 보류한 것

| 항목 | 현재 | 전환 조건 |
| --- | --- | --- |
| `messages` 월별 파티셔닝 | 단일 테이블 + `(conversation_id, created_at)` 인덱스 | 월 수천만 건. Realtime 호환성과 FK 단순성 때문에 MVP는 보류 |
| 종단간 암호화 | 미적용 (제안서 결정: 신고 증거·검수 의무와 충돌) | — |
| 본인확인 사업자 | 어댑터 인터페이스 + 로컬 전용 mock | 국내 PASS 계열·베트남 eKYC 계약 후 `providers`에 구현 |
| 임베딩 | `bio_embedding vector(1024)` 컬럼만, 추천 점수는 null이면 중립값 | 임베딩 모델 확정 시 차원 조정 + 생성 함수 |
| 추천 배치 규모 | 후보 쌍 전수 비교 | 활성 사용자 1만 명 전후에서 국가·의도별 사전 필터와 ANN 인덱스 |
| 푸시 알림 | 미구현 | 본문 없는 알림 (제안서 7장 6단계), Expo Push |
| 관리자 콘솔 | 미구현 (`moderation_queue`는 준비됨) | `apps/web`에 별도 루트 레이아웃 + 2단계 인증 + IP 제한 |
| 결제 SDK | 웹훅만 구현 | 스토어 상품 등록 후 `react-native-purchases`, `Purchases.logIn(supabase uid)` |
| 웹 약관·처리방침 | 링크 자리만 | 법무 검토 후 게시 (제안서 8장 '법무 확인 필요') |
