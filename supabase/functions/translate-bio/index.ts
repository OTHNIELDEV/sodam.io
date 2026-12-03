/**
 * translate-bio — profiles 의 bio 저장 트리거가 pg_net 으로 호출 (20261204000000_bio_translations.sql)
 *   헤더 x-webhook-secret = Vault 'sodam_db_webhook_secret' = 시크릿 DB_WEBHOOK_SECRET
 *   본문 { user_id, source_hash }
 *
 * 처음 보는 상대의 소개를 내 언어로 읽게 해 좋아요 전환을 높인다.
 * 작성자당 한 번(Haiku) 번역해 모든 열람자가 공유하므로 열람자의 번역 한도는 쓰지 않는다.
 * 원문은 payload 가 아니라 DB 에서 다시 읽는다 — 그 사이 소개가 바뀌었으면 건너뛴다.
 */
import { translateBio, TRANSLATE_MODEL } from "../_shared/claude.ts";
import { requireEnv } from "../_shared/env.ts";
import { json, safeEqual, sha256Hex } from "../_shared/http.ts";
import { adminClient } from "../_shared/supabase.ts";

interface Payload {
  user_id?: string;
  source_hash?: string;
}

/** 시장 언어가 아니어도 영어 UI 사용자를 위해 항상 포함 */
const ALWAYS = ["en"];

Deno.serve(async (req) => {
  if (!safeEqual(req.headers.get("x-webhook-secret"), requireEnv("DB_WEBHOOK_SECRET"))) {
    return json({ error: "unauthorized" }, 401);
  }
  const { user_id, source_hash } = (await req.json()) as Payload;
  if (!user_id || !source_hash) return json({ error: "bad_request" }, 400);

  const db = adminClient();
  const { data: profile } = await db.from("profiles").select("bio").eq("user_id", user_id).maybeSingle();
  if (!profile?.bio?.trim()) return json({ skipped: "no_bio" });
  if ((await sha256Hex(profile.bio)) !== source_hash) return json({ skipped: "stale" });

  const { data: markets } = await db.from("markets").select("ui_locale").eq("enabled", true);
  const targets = [...new Set([...(markets ?? []).map((m) => m.ui_locale as string), ...ALWAYS])];

  const result = await translateBio(profile.bio, targets);
  if (!result) return json({ skipped: "declined" });

  const rows = targets
    .filter((lang) => lang !== result.source_lang && result.translations[lang]?.trim())
    .map((lang) => ({
      user_id,
      target_lang: lang,
      bio: result.translations[lang],
      source_lang: result.source_lang,
      source_hash,
      model: TRANSLATE_MODEL,
    }));
  if (rows.length > 0) {
    // 해시가 현재 소개와 다르면 DB 트리거(bio_translation_is_current)가 행을 버린다
    const { error } = await db.from("profile_bio_translations").upsert(rows);
    if (error) {
      console.error("bio translation upsert failed", error);
      return json({ error: "store_failed" }, 500);
    }
  }
  return json({ source_lang: result.source_lang, translated: rows.map((r) => r.target_lang) });
});
