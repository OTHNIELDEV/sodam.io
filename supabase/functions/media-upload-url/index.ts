/**
 * media-upload-url — 서명 업로드 URL 발급 (제안서 6장: 서명 URL로만 접근)
 *   앱: ① 이 함수로 URL 발급 → ② 그 URL 에 PUT → ③ photos 행 insert(검수 대기 상태로 생성)
 *   r2_key 는 '<kind>/<user_id>/<uuid>.<ext>' 로 고정되며 RLS 가 본인 경로만 허용한다.
 *   저장소: R2_BUCKET 비밀이 있으면 Cloudflare R2(운영), 없으면 Supabase Storage 'media'(로컬·브랜치).
 *   ③까지 가지 않은 파일은 media-cleanup 이 하루 뒤 지운다.
 */
import { corsHeaders, json } from "../_shared/http.ts";
import { signedUploadUrl } from "../_shared/media.ts";
import { HttpError, requireUser } from "../_shared/supabase.ts";

const EXPIRES_IN = 600;
const ALLOWED: Record<string, Record<string, string>> = {
  photo: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" },
  voice: { "audio/m4a": "m4a", "audio/mp4": "m4a", "audio/aac": "aac" },
  chat_image: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const user = await requireUser(req);
    const { kind, contentType } = (await req.json().catch(() => ({}))) as { kind?: string; contentType?: string };
    const ext = kind && contentType ? ALLOWED[kind]?.[contentType] : undefined;
    if (!ext) throw new HttpError(400, "unsupported_media");

    const key = `${kind}/${user.id}/${crypto.randomUUID()}.${ext}`;
    const uploadUrl = await signedUploadUrl(key, contentType!, EXPIRES_IN);
    return json({ uploadUrl, key, contentType, expiresIn: EXPIRES_IN });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "internal_error" }, 500);
  }
});
