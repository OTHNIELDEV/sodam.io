/**
 * 요금제(제안가) — 제안서 9장. 대화에는 과금하지 않고, 성별에 따라 요금을 달리하지 않는다.
 * 실제 상품 ID는 App Store Connect / Play Console / RevenueCat 에 동일하게 등록한다.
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

/** 소모성 아이템 — ledger_entries.item 값과 동일 */
export const CONSUMABLES = {
  opener: { storeProductId: "sodam_opener_5", quantity: 5, priceKrw: 4_900 },
  boost: { storeProductId: "sodam_boost_1", quantity: 1, priceKrw: 3_900 },
} as const;
export type ConsumableItem = keyof typeof CONSUMABLES;
