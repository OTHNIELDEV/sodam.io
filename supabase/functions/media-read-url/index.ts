/**
 * media-read-url — 프로필 사진 열람용 서명 URL 발급 (제안서 6장: 서명 URL로만 접근)
 *   요청자의 JWT 로 photos 를 읽으므로 RLS 가 그대로 적용된다:
 *   본인 사진 전부 / 남의 사진은 검수 통과 + 공개 + 서로 인증 + 차단 아님 일 때만 서명한다.
 *   요청: { user_ids: uuid[] (최대 50) }
 *   응답: { photos: { [user_id]: url[] }, items: { [user_id]: { key, url }[] }, expiresIn } — 둘 다 position 순
 */
import { createClient } from "@supabase/supabase-js";
import { requireEnv } from "../_shared/env.ts";
import { corsHeaders, json } from "../_shared/http.ts";
import { signedReadUrls } from "../_shared/media.ts";
import { HttpError, requireUser } from "../_shared/supabase.ts";

const EXPIRES_IN = 3600;
const MAX_USERS = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    await requireUser(req);
    const { user_ids } = (await req.json().catch(() => ({}))) as { user_ids?: unknown };
    if (
      !Array.isArray(user_ids) || user_ids.length === 0 || user_ids.length > MAX_USERS ||
      !user_ids.every((id) => typeof id === "string" && UUID.test(id))
    ) {
      throw new HttpError(400, "invalid_user_ids");
    }

    // 요청자 권한으로 조회 → 볼 수 없는 사진은 행 자체가 오지 않는다
    const asUser = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_ANON_KEY"), {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await asUser
      .from("photos")
      .select("user_id, r2_key, position")
      .in("user_id", [...new Set(user_ids as string[])])
      .order("position");
    if (error) throw error;

    const urls = await signedReadUrls(data.map((r) => r.r2_key), EXPIRES_IN);
    const photos: Record<string, string[]> = {};
    const items: Record<string, { key: string; url: string }[]> = {};
    data.forEach((row, i) => {
      const url = urls[i];
      if (!url) return;
      (photos[row.user_id] ??= []).push(url);
      (items[row.user_id] ??= []).push({ key: row.r2_key, url });
    });
    return json({ photos, items, expiresIn: EXPIRES_IN });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "internal_error" }, 500);
  }
});
