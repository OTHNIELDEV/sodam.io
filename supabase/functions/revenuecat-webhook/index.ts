/**
 * revenuecat-webhook — 제안서 7장 '결제 흐름'
 *   스토어 결제 → RevenueCat 영수증 검증 → 이 웹훅 → subscriptions / purchases / ledger_entries
 *   환불·해지도 같은 경로. 아이템 회수는 원장에 음수 항목으로 기록 (원장은 추가 전용)
 * RevenueCat 대시보드: Integrations → Webhooks, Authorization 헤더 = REVENUECAT_WEBHOOK_SECRET
 * app_user_id 는 Supabase auth user id 로 설정한다 (앱에서 Purchases.logIn(userId)).
 */
import { requireEnv } from "../_shared/env.ts";
import { json, safeEqual } from "../_shared/http.ts";
import { adminClient } from "../_shared/supabase.ts";

const SUBSCRIPTION_PLANS: Record<string, "plus" | "premium"> = {
  sodam_plus_monthly: "plus",
  sodam_premium_monthly: "premium",
};
// 정책 A 아이템 + 정책 B 재화(담) + 정책 C 재화(핀). packages/shared/src/plans.ts 와 같은 상품 ID
const CONSUMABLES: Record<string, { item: "opener" | "boost" | "dam" | "pin"; quantity: number }> = {
  sodam_opener_5: { item: "opener", quantity: 5 },
  sodam_boost_1: { item: "boost", quantity: 1 },
  sodam_dam_330: { item: "dam", quantity: 330 },
  sodam_dam_1100: { item: "dam", quantity: 1_100 },
  sodam_dam_3500: { item: "dam", quantity: 3_500 },
  sodam_dam_7500: { item: "dam", quantity: 7_500 },
  sodam_pin_1050: { item: "pin", quantity: 1_050 },
};

interface RevenueCatEvent {
  type: string;
  id: string;
  app_user_id: string;
  product_id: string;
  store: "APP_STORE" | "PLAY_STORE" | "STRIPE" | string;
  transaction_id: string;
  original_transaction_id: string;
  purchased_at_ms: number;
  expiration_at_ms: number | null;
  cancel_reason?: string | null;
}

const STORE_MAP: Record<string, "app_store" | "play_store" | "web"> = {
  APP_STORE: "app_store",
  PLAY_STORE: "play_store",
};

Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!safeEqual(auth, requireEnv("REVENUECAT_WEBHOOK_SECRET"))) {
    return json({ error: "unauthorized" }, 401);
  }

  const { event } = (await req.json()) as { event: RevenueCatEvent };
  const db = adminClient();
  const store = STORE_MAP[event.store] ?? "web";
  const userId = event.app_user_id;
  const expiresAt = event.expiration_at_ms ? new Date(event.expiration_at_ms).toISOString() : null;
  const refunded = event.type === "CANCELLATION" && event.cancel_reason === "CUSTOMER_SUPPORT";

  const plan = SUBSCRIPTION_PLANS[event.product_id];
  if (plan) {
    const status = refunded
      ? "refunded"
      : ({
          INITIAL_PURCHASE: "active",
          RENEWAL: "active",
          UNCANCELLATION: "active",
          PRODUCT_CHANGE: "active",
          BILLING_ISSUE: "grace",
          CANCELLATION: "cancelled", // 만료일까지는 이용 가능 (current_plan 이 expires_at 으로 판단)
          EXPIRATION: "expired",
        } as Record<string, string>)[event.type];
    if (!status) return json({ ignored: event.type });

    const { error } = await db.from("subscriptions").upsert(
      {
        user_id: userId,
        store,
        product_id: event.product_id,
        plan,
        original_tx_id: event.original_transaction_id,
        status,
        expires_at: status === "refunded" ? new Date().toISOString() : expiresAt,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "original_tx_id" },
    );
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true, plan, status });
  }

  const consumable = CONSUMABLES[event.product_id];
  if (consumable) {
    if (event.type === "NON_RENEWING_PURCHASE") {
      await db.from("purchases").upsert(
        {
          user_id: userId,
          store,
          product_id: event.product_id,
          tx_id: event.transaction_id,
          original_tx_id: event.original_transaction_id,
          purchased_at: new Date(event.purchased_at_ms).toISOString(),
          raw_event: event,
        },
        { onConflict: "tx_id", ignoreDuplicates: true },
      );
      // unique(reason, ref_id, item) 로 웹훅 재전송에도 1회만 적립
      const { error } = await db.from("ledger_entries").insert({
        user_id: userId,
        item: consumable.item,
        delta: consumable.quantity,
        reason: "purchase",
        ref_id: event.transaction_id,
      });
      if (error && error.code !== "23505") return json({ error: error.message }, 500);
      return json({ ok: true, credited: consumable });
    }
    if (refunded) {
      await db.from("purchases").update({ refunded_at: new Date().toISOString() }).eq("tx_id", event.transaction_id);
      const { error } = await db.from("ledger_entries").insert({
        user_id: userId,
        item: consumable.item,
        delta: -consumable.quantity,
        reason: "refund",
        ref_id: event.transaction_id,
      });
      if (error && error.code !== "23505") return json({ error: error.message }, 500);
      return json({ ok: true, revoked: consumable });
    }
  }

  return json({ ignored: event.type, product: event.product_id });
});
