/**
 * photo-moderate — 프로필 사진 AI 1차 검수
 *   photos INSERT 트리거가 pg_net 으로 { photo_id } 를, pg_cron 이 15분마다 { sweep: true } 를 보낸다
 *   (20261204000400_photo_moderation.sql). 헤더 x-webhook-secret = 시크릿 DB_WEBHOOK_SECRET.
 *
 *   승인 → 바로 노출 / 명백한 위반 → 반려 / 애매함·미성년 의심·타인 사진 의심 → 운영자 대기열
 *   최종 규칙은 _shared/photo-policy.ts 의 decidePhoto 가 정한다.
 */
import { reviewPhoto, type ReviewImage } from "../_shared/claude.ts";
import { json, safeEqual } from "../_shared/http.ts";
import { readObject } from "../_shared/media.ts";
import { decidePhoto, type PhotoVerdict, sniffImageType } from "../_shared/photo-policy.ts";
import { adminClient } from "../_shared/supabase.ts";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // Claude 이미지 1장 한도. 앱은 1080px JPEG(수백 KB)로 올린다
const SWEEP_LIMIT = 10;

type Result = { photo_id: string; status: string; queued?: string | null; skipped?: string };

async function loadImage(key: string): Promise<ReviewImage | "missing" | "unsupported"> {
  const data = await readObject(key);
  if (!data) return "missing";
  const mediaType = sniffImageType(data);
  if (!mediaType || data.length > MAX_IMAGE_BYTES) return "unsupported";
  return { mediaType, data };
}

async function moderate(photoId: string): Promise<Result> {
  const db = adminClient();
  const { data: photo, error } = await db
    .from("photos")
    .select("id, user_id, r2_key, position, moderation_status")
    .eq("id", photoId)
    .maybeSingle();
  if (error) throw error;
  if (!photo) return { photo_id: photoId, status: "gone", skipped: "deleted" };
  if (photo.moderation_status !== "pending") return { photo_id: photoId, status: photo.moderation_status, skipped: "done" };

  const image = await loadImage(photo.r2_key);

  // 대표 사진 = 반려되지 않은 사진 중 맨 앞
  const { data: first } = await db.from("photos").select("id").eq("user_id", photo.user_id)
    .neq("moderation_status", "rejected").order("position").limit(1).maybeSingle();
  const isMain = first?.id === photo.id;

  let verdict: PhotoVerdict | null = null;
  if (image === "missing") {
    // 재시도 목록에 계속 남지 않도록 운영자에게 넘긴다
    verdict = { decision: "review", labels: [], summary: "사진 파일이 저장소에 없음 — 운영자 확인 필요" };
  } else if (image === "unsupported") {
    verdict = { decision: "review", labels: [], summary: "이미지 형식이 아니거나 5MB를 넘는 파일 — 운영자 확인 필요" };
  } else {
    const [{ data: profile }, { data: refs }] = await Promise.all([
      db.from("profiles").select("birth_year, gender").eq("user_id", photo.user_id).maybeSingle(),
      db.from("photos").select("r2_key").eq("user_id", photo.user_id).eq("moderation_status", "approved")
        .neq("id", photo.id).order("position").limit(2),
    ]);
    const references: ReviewImage[] = [];
    for (const ref of refs ?? []) {
      const img = await loadImage(ref.r2_key);
      if (typeof img === "object") references.push(img);
    }
    try {
      verdict = await reviewPhoto({
        photo: image,
        references,
        statedAge: profile ? new Date().getFullYear() - profile.birth_year : null,
        gender: profile?.gender ?? null,
        isMain,
      });
    } catch (e) {
      console.error("photo review failed", photo.id, e);
      verdict = null; // 사람에게 넘긴다
    }
  }

  const outcome = decidePhoto(verdict, isMain);
  const summary = verdict?.summary ?? "AI 판정 없음(거절·오류) — 운영자 직접 확인 필요";

  if (outcome.status !== "pending") {
    const { error: upErr } = await db
      .from("photos")
      .update({ moderation_status: outcome.status, rejection_reason: outcome.reason })
      .eq("id", photo.id)
      .eq("moderation_status", "pending");
    if (upErr) throw upErr;
  }
  if (outcome.queue) {
    const { error: qErr } = await db.from("moderation_queue").insert({
      source: "auto_photo",
      photo_id: photo.id,
      labels: verdict?.labels ?? [],
      ai_summary: summary,
      priority: outcome.priority,
      ...(outcome.queue === "audit" ? { status: "resolved", resolved_at: new Date().toISOString() } : {}),
    });
    if (qErr && qErr.code !== "23505") throw qErr; // 23505 = 이미 대기열에 있음
  }
  return { photo_id: photo.id, status: outcome.status, queued: outcome.queue };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const secret = Deno.env.get("DB_WEBHOOK_SECRET");
  if (!secret) return json({ error: "not_configured" }, 503);
  if (!safeEqual(req.headers.get("x-webhook-secret"), secret)) return json({ error: "unauthorized" }, 401);
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ error: "not_configured" }, 503);

  try {
    const body = (await req.json().catch(() => ({}))) as { photo_id?: string; sweep?: boolean };
    let ids: string[];
    if (body.sweep) {
      const { data, error } = await adminClient().rpc("photos_awaiting_ai_review", { p_limit: SWEEP_LIMIT });
      if (error) throw error;
      ids = (data ?? []) as string[];
    } else if (typeof body.photo_id === "string") {
      ids = [body.photo_id];
    } else {
      return json({ error: "photo_id_required" }, 400);
    }

    const results: Result[] = [];
    for (const id of ids) results.push(await moderate(id)); // 순서대로: 요금 한도·동시 호출 폭주 방지
    return json({ results });
  } catch (e) {
    console.error("photo-moderate failed", e);
    return json({ error: "internal" }, 500);
  }
});
