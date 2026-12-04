/**
 * 요금제(제안가) — 제안서 9장. 정책 A(소담 기본형)의 구독·아이템.
 * 실제 상품 ID는 App Store Connect / Play Console / RevenueCat 에 동일하게 등록한다.
 * 정책 B·C 의 단가·상한은 코드가 아니라 DB(pricing_policy_versions)의 승인된 버전이 정한다.
 */
export type PlanId = "free" | "plus" | "premium";

export interface Plan {
  id: PlanId;
  priceKrwMonthly: number;
  dailyPicks: number;
  /** null = 무제한 */
  dailyTranslations: number | null;
  features: string[];
  storeProductId?: string;
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    priceKrwMonthly: 0,
    dailyPicks: 5,
    dailyTranslations: 30,
    features: ["daily_picks_5", "unlimited_text_after_match", "translations_30_per_day"],
  },
  plus: {
    id: "plus",
    priceKrwMonthly: 14_900,
    dailyPicks: 15,
    dailyTranslations: null,
    features: ["daily_picks_15", "unlimited_translation", "see_who_liked_you", "read_receipts"],
    storeProductId: "sodam_plus_monthly",
  },
  premium: {
    id: "premium",
    priceKrwMonthly: 29_900,
    dailyPicks: 15,
    dailyTranslations: null,
    features: ["all_plus", "advanced_filters", "ai_conversation_coach", "weekly_profile_boost"],
    storeProductId: "sodam_premium_monthly",
  },
};

/** 소모성 아이템 (정책 A) — ledger_entries.item 값과 동일 */
export const CONSUMABLES = {
  opener: { storeProductId: "sodam_opener_5", quantity: 5, priceKrw: 4_900 },
  boost: { storeProductId: "sodam_boost_1", quantity: 1, priceKrw: 3_900 },
} as const;
export type ConsumableItem = keyof typeof CONSUMABLES;

/**
 * 운영 정책 — 사용자별로 하나가 배정되고(user_pricing_policies), 대화방은 시작 때의 정책·버전에 고정된다.
 *   A 소담 기본형: 구독 + 아이템, 대화 무과금
 *   B 데이톡 개선형: 담(談) 충전, 대화를 연 쪽이 답장 성사 턴마다 부담, 방별 하루·누적 상한
 *   C 데이톡 동일형: 핀 충전, payer 성별이 메시지마다 부담, earner 성별은 포인트 적립(현금화 없음)
 *     — 법무·스토어 관문 두 개가 승인되기 전에는 배정 비율 0%로 잠긴다
 */
export type PricingPolicyId = "A" | "B" | "C";
export const PRICING_POLICIES: readonly PricingPolicyId[] = ["A", "B", "C"];

/** 정책 B 재화 '담' 묶음 — 대량 구매일수록 단가 할인 (1,100담이 기본 단가 9원) */
export const DAM_PACKS = [
  { storeProductId: "sodam_dam_330", quantity: 330, priceKrw: 3_300 },
  { storeProductId: "sodam_dam_1100", quantity: 1_100, priceKrw: 9_900 },
  { storeProductId: "sodam_dam_3500", quantity: 3_500, priceKrw: 29_000 },
  { storeProductId: "sodam_dam_7500", quantity: 7_500, priceKrw: 59_000 },
] as const;

/** 정책 C 재화 '핀' 묶음 — 기준 상품만 등록. 추가 묶음은 실측 후 스토어·여기에 함께 추가 */
export const PIN_PACKS = [{ storeProductId: "sodam_pin_1050", quantity: 1_050, priceKrw: 4_400 }] as const;

/** 정책별 버전 값 — supabase validate_pricing_params 와 같은 키. null 허용 키는 '제한 없음' */
export const PRICING_PARAM_KEYS: Record<PricingPolicyId, readonly string[]> = {
  A: ["free_daily_picks", "paid_daily_picks", "free_daily_translations"],
  B: [
    "turn_cost",
    "daily_cap",
    "lifetime_cap",
    "free_window_hours",
    "hold_release_hours",
    "opener_cost",
    "opener_refund_hours",
    "signup_bonus",
    "daily_reward",
    "daily_picks",
    "daily_translations",
  ],
  C: ["message_cost", "point_rate_pct", "signup_bonus", "daily_picks", "daily_translations"],
};
export const PRICING_NULLABLE_KEYS: readonly string[] = ["daily_translations"];
