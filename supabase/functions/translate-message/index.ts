/**
 * translate-message — messages INSERT(text) 트리거가 pg_net 으로 호출 (20261203000300_wiring.sql)
 *   헤더 x-webhook-secret = Vault 'sodam_db_webhook_secret' = 시크릿 DB_WEBHOOK_SECRET
 *
 * 제안서 7장 '메시지 전송 흐름' 3~5단계:
 *   3. 번역과 안전 검사를 병렬 호출
 *   4. 번역문을 message_translations 에 저장 → Realtime 으로 말풍선 아래에 표시
 *   5. 송금·외부 메신저·성적 강요 패턴이면 messages.safety_flags 설정(수신자 경고 배너) + 검수 대기열
 * 원문 전달(2단계)은 이 함수를 기다리지 않는다: Realtime 이 INSERT 즉시 상대에게 보낸다.
 */
import { classifySafety, type SafetyVerdict, translateMessage, TRANSLATE_MODEL } from "../_shared/claude.ts";
import { requireEnv } from "../_shared/env.ts";
import { json, safeEqual } from "../_shared/http.ts";
import { needsSafetyReview } from "../_shared/safety-prefilter.ts";
import { adminClient } from "../_shared/supabase.ts";

interface MessageRecord {
  id: string;
  conversation_id: string;
  sender_id: string;
  type: "text" | "image" | "voice" | "system";
  body: string | null;
}

interface WebhookPayload {
  type: "INSERT" | "UPDATE" | "DELETE";
  table: string;
  record: MessageRecord;
}

Deno.serve(async (req) => {
  if (!safeEqual(req.headers.get("x-webhook-secret"), requireEnv("DB_WEBHOOK_SECRET"))) {
    return json({ error: "unauthorized" }, 401);
  }

  const payload = (await req.json()) as WebhookPayload;
  const msg = payload.record;
  if (payload.type !== "INSERT" || payload.table !== "messages" || msg.type !== "text" || !msg.body) {
    return json({ skipped: "not_a_text_insert" });
  }

  const db = adminClient();

  // 대화 상대 찾기
  const { data: conv, error: convErr } = await db
    .from("conversations")
    .select("id, matches!inner(user_a, user_b)")
    .eq("id", msg.conversation_id)
    .single();
  if (convErr || !conv) return json({ error: "conversation_not_found" }, 404);
  const match = conv.matches as unknown as { user_a: string; user_b: string };
  const recipientId = match.user_a === msg.sender_id ? match.user_b : match.user_a;

  const { data: profiles } = await db
    .from("profiles")
    .select("user_id, languages, translation_enabled")
    .in("user_id", [msg.sender_id, recipientId]);
  const sender = profiles?.find((p) => p.user_id === msg.sender_id);
  const recipient = profiles?.find((p) => p.user_id === recipientId);

  const targetLang: string | undefined = recipient?.languages?.[0];
  const senderLang: string | undefined = sender?.languages?.[0];
  const wantsTranslation = !!recipient?.translation_enabled && !!targetLang && targetLang !== senderLang;

  const translationTask = (async () => {
    if (!wantsTranslation || !targetLang) return { status: "not_needed" as const };
    // 무료 하루 30회 — 번역문을 읽는 수신자 기준
    const { data: allowed } = await db.rpc("consume_translation_quota", { uid: recipientId });
    if (!allowed) return { status: "quota_exceeded" as const };

    const result = await translateMessage(msg.body!, targetLang);
    if (!result) return { status: "declined" as const };
    if (result.source_lang === targetLang) return { status: "same_language" as const };

    await db.from("message_translations").upsert({
      message_id: msg.id,
      target_lang: targetLang,
      text: result.translation,
      cultural_note: result.cultural_note,
      model: TRANSLATE_MODEL,
    });
    await db.from("messages").update({ source_lang: result.source_lang }).eq("id", msg.id);
    return { status: "translated" as const };
  })();

  const safetyTask = (async (): Promise<SafetyVerdict | null> => {
    if (!needsSafetyReview(msg.body!)) return null;
    const { data: recent } = await db
      .from("messages")
      .select("sender_id, body")
      .eq("conversation_id", msg.conversation_id)
      .neq("id", msg.id)
      .order("created_at", { ascending: false })
      .limit(10);
    const context = (recent ?? [])
      .reverse()
      .map((m) => `${m.sender_id === msg.sender_id ? "SENDER" : "RECIPIENT"}: ${m.body ?? "[media]"}`);
    return await classifySafety(msg.body!, context);
  })();

  const [translation, safety] = await Promise.allSettled([translationTask, safetyTask]);

  if (safety.status === "fulfilled" && safety.value && safety.value.flags.length > 0) {
    const verdict = safety.value;
    await db.from("messages").update({ safety_flags: verdict.flags }).eq("id", msg.id);
    await db.from("moderation_queue").insert({
      source: "auto_message",
      message_id: msg.id,
      flags: verdict.flags,
      ai_summary: verdict.summary,
      priority: verdict.priority,
    });
  }

  if (translation.status === "rejected") console.error("translation failed", translation.reason);
  if (safety.status === "rejected") console.error("safety check failed", safety.reason);

  return json({
    translation: translation.status === "fulfilled" ? translation.value.status : "error",
    safety: safety.status === "fulfilled" ? (safety.value?.flags ?? "not_reviewed") : "error",
  });
});
