/**
 * media-upload-url — Cloudflare R2 서명 업로드 URL 발급 (제안서 6장: 서명 URL로만 접근)
 *   앱: ① 이 함수로 URL 발급 → ② R2 에 PUT → ③ photos 행 insert(검수 대기 상태로 생성)
 *   r2_key 는 '<kind>/<user_id>/<uuid>.<ext>' 로 고정되며 RLS 가 본인 경로만 허용한다.
 */
import { AwsClient } from "aws4fetch";
import { requireEnv } from "../_shared/env.ts";
import { corsHeaders, json } from "../_shared/http.ts";
import { HttpError, requireUser } from "../_shared/supabase.ts";

const ALLOWED: Record<string, Record<string, string>> = {
  photo: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" },
  voice: { "audio/m4a": "m4a", "audio/mp4": "m4a", "audio/aac": "aac" },
  chat_image: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const user = await requireUser(req);
    const { kind, contentType } = (await req.json()) as { kind: string; contentType: string };
    const ext = ALLOWED[kind]?.[contentType];
    if (!ext) throw new HttpError(400, "unsupported_media");

    const key = `${kind}/${user.id}/${crypto.randomUUID()}.${ext}`;
    const r2 = new AwsClient({
      accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
      secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
      service: "s3",
      region: "auto",
    });
    const url = new URL(
      `https://${requireEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${requireEnv("R2_BUCKET")}/${key}`,
    );
    url.searchParams.set("X-Amz-Expires", "600");
    const signed = await r2.sign(new Request(url, { method: "PUT", headers: { "Content-Type": contentType } }), {
      aws: { signQuery: true },
    });

    return json({ uploadUrl: signed.url, key, contentType, expiresIn: 600 });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "internal_error" }, 500);
  }
});
