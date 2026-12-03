/**
 * 사진·음성 저장소. 제안서 6장대로 파일은 서명 URL 로만 오간다.
 *   - R2_BUCKET 비밀이 있으면 Cloudflare R2 (운영)
 *   - 없으면 Supabase Storage 의 비공개 버킷 'media' (로컬 · 테스트 브랜치)
 * 어느 쪽이든 객체 키는 photos.r2_key 와 같은 '<kind>/<user_id>/<파일>' 이다.
 */
import { AwsClient } from "aws4fetch";
import { requireEnv } from "./env.ts";
import { adminClient } from "./supabase.ts";

export const STORAGE_BUCKET = "media";

export function usesR2(): boolean {
  return !!Deno.env.get("R2_BUCKET");
}

function r2(): AwsClient {
  return new AwsClient({
    accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
    secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
    service: "s3",
    region: "auto",
  });
}

function r2Url(key: string): URL {
  return new URL(`https://${requireEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${requireEnv("R2_BUCKET")}/${key}`);
}

/**
 * 열람용 서명 URL. 순서는 keys 와 같고, 서명할 수 없는 키는 null.
 * Supabase Storage URL 은 '/storage/v1/...' 상대 경로로 돌려준다:
 * 로컬 Edge Runtime 의 SUPABASE_URL(kong 내부 주소)은 기기에서 닿지 않으므로 앱이 자기 API 주소를 붙인다.
 */
export async function signedReadUrls(keys: string[], expiresIn: number): Promise<(string | null)[]> {
  if (keys.length === 0) return [];
  if (usesR2()) {
    const client = r2();
    return await Promise.all(
      keys.map(async (key) => {
        const url = r2Url(key);
        url.searchParams.set("X-Amz-Expires", String(expiresIn));
        const signed = await client.sign(new Request(url, { method: "GET" }), { aws: { signQuery: true } });
        return signed.url;
      }),
    );
  }
  const { data, error } = await adminClient().storage.from(STORAGE_BUCKET).createSignedUrls(keys, expiresIn);
  if (error) throw error;
  const base = requireEnv("SUPABASE_URL").replace(/\/$/, "");
  const byPath = new Map(data.map((d) => [d.path, d.signedUrl]));
  return keys.map((key) => {
    const url = byPath.get(key);
    if (!url) return null;
    return url.startsWith(base) ? url.slice(base.length) : url;
  });
}
