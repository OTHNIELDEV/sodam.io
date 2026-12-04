/**
 * media-cleanup — 주인 없는 미디어 파일 정리 (pg_cron 이 매일 04:00 KST 호출)
 *   24시간 넘게 지난 파일 중 photos.r2_key · messages.media_key · 신고 증거 어디에도 없는 것만 지운다.
 *   (업로드 URL 만 받고 등록하지 않은 사진, 지운 사진, 탈퇴한 계정의 파일)
 *   호출: 헤더 x-webhook-secret = Vault 'sodam_db_webhook_secret' = 시크릿 DB_WEBHOOK_SECRET
 *   본문(선택): { "dryRun": true } → 지우지 않고 대상 수만 돌려준다
 */
import { json, safeEqual } from "../_shared/http.ts";
import { deleteObjects, listObjects, usesR2 } from "../_shared/media.ts";
import { adminClient } from "../_shared/supabase.ts";

const KINDS = ["photo", "voice", "chat_image"] as const;
const GRACE_MS = 24 * 60 * 60 * 1000;
const MAX_DELETE = 2000; // 한 번에 너무 많이 지우지 않도록. 남은 것은 다음 날
const CHECK_BATCH = 200;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const secret = Deno.env.get("DB_WEBHOOK_SECRET");
  if (!secret) return json({ error: "not_configured" }, 503);
  if (!safeEqual(req.headers.get("x-webhook-secret"), secret)) return json({ error: "unauthorized" }, 401);
  try {
    const { dryRun = false } = (await req.json().catch(() => ({}))) as { dryRun?: boolean };
    const cutoff = Date.now() - GRACE_MS;
    let scanned = 0;
    const old: string[] = [];
    for (const kind of KINDS) {
      for await (const obj of listObjects(`${kind}/`)) {
        scanned++;
        if (obj.lastModified.getTime() < cutoff) old.push(obj.key);
      }
    }

    const orphans: string[] = [];
    for (let i = 0; i < old.length && orphans.length < MAX_DELETE; i += CHECK_BATCH) {
      const batch = old.slice(i, i + CHECK_BATCH);
      const { data, error } = await adminClient().rpc("referenced_media_keys", { p_keys: batch });
      if (error) throw error;
      const kept = new Set((data ?? []) as string[]);
      for (const key of batch) if (!kept.has(key) && orphans.length < MAX_DELETE) orphans.push(key);
    }

    if (!dryRun) await deleteObjects(orphans);
    const result = { store: usesR2() ? "r2" : "storage", scanned, olderThan24h: old.length, orphans: orphans.length, deleted: dryRun ? 0 : orphans.length, dryRun };
    console.log(JSON.stringify({ event: "media_cleanup", ...result }));
    return json(result);
  } catch (e) {
    console.error(e);
    return json({ error: "internal_error" }, 500);
  }
});
