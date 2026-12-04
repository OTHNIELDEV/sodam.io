/**
 * admin-photo-queue — 운영자 사진 검수 목록 + 열람용 서명 URL
 *   권한 검사는 DB 함수 admin_photo_queue() 가 한다(요청자 JWT 로 호출 → 운영자가 아니면 42501 → 403).
 *   이 함수는 그 결과에 들어 있는 키만 서명하므로 임의의 파일을 열 수 없다.
 *   결정(승인·반려)은 앱이 RPC admin_decide_photo 를 직접 부른다.
 */
import { createClient } from "@supabase/supabase-js";
import { requireEnv } from "../_shared/env.ts";
import { corsHeaders, json } from "../_shared/http.ts";
import { signedReadUrls } from "../_shared/media.ts";
import { HttpError, requireUser } from "../_shared/supabase.ts";

const EXPIRES_IN = 900;

interface QueueRow {
  queue_id: string;
  photo_id: string;
  user_id: string;
  r2_key: string;
  photo_position: number;
  labels: string[];
  ai_summary: string | null;
  priority: number;
  queued_at: string;
  nickname: string | null;
  age: number | null;
  gender: string | null;
  country: string | null;
  reference_keys: string[];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    await requireUser(req);
    const asUser = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_ANON_KEY"), {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await asUser.rpc("admin_photo_queue");
    if (error) {
      if (error.code === "42501") throw new HttpError(403, "admin_only");
      throw error;
    }
    const rows = (data ?? []) as QueueRow[];

    const keys = [...new Set(rows.flatMap((r) => [r.r2_key, ...r.reference_keys.slice(0, 3)]))];
    const urls = await signedReadUrls(keys, EXPIRES_IN);
    const urlOf = new Map(keys.map((k, i) => [k, urls[i]]));

    const items = rows.map(({ r2_key, reference_keys, ...row }) => ({
      ...row,
      photo_url: urlOf.get(r2_key) ?? null,
      reference_urls: reference_keys.slice(0, 3).map((k) => urlOf.get(k)).filter((u): u is string => !!u),
    }));
    return json({ items, expiresIn: EXPIRES_IN });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "internal_error" }, 500);
  }
});
