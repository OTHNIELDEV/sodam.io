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

/**
 * 업로드용 서명 URL (PUT, 본문 = 파일, Content-Type = contentType).
 * R2 는 X-Amz-Expires 동안, Supabase Storage 는 2시간 유효. Storage URL 은 읽기와 같이 상대 경로.
 */
export async function signedUploadUrl(key: string, contentType: string, expiresIn: number): Promise<string> {
  if (usesR2()) {
    const url = r2Url(key);
    url.searchParams.set("X-Amz-Expires", String(expiresIn));
    const signed = await r2().sign(new Request(url, { method: "PUT", headers: { "Content-Type": contentType } }), {
      aws: { signQuery: true },
    });
    return signed.url;
  }
  const { data, error } = await adminClient().storage.from(STORAGE_BUCKET).createSignedUploadUrl(key);
  if (error) throw error;
  const base = requireEnv("SUPABASE_URL").replace(/\/$/, "");
  return data.signedUrl.startsWith(base) ? data.signedUrl.slice(base.length) : data.signedUrl;
}

export type StoredObject = { key: string; lastModified: Date };

function xmlText(s: string): string {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

/** prefix(예: 'photo/') 아래 모든 파일. 폴더 깊이는 '<kind>/<user_id>/<파일>' 고정 */
export async function* listObjects(prefix: string): AsyncGenerator<StoredObject> {
  if (usesR2()) {
    const client = r2();
    let token: string | undefined;
    do {
      const url = new URL(`https://${requireEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${requireEnv("R2_BUCKET")}`);
      url.searchParams.set("list-type", "2");
      url.searchParams.set("prefix", prefix);
      url.searchParams.set("max-keys", "1000");
      if (token) url.searchParams.set("continuation-token", token);
      const res = await client.fetch(url);
      if (!res.ok) throw new Error(`r2_list_failed_${res.status}`);
      const xml = await res.text();
      for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
        const key = /<Key>([\s\S]*?)<\/Key>/.exec(m[1])?.[1];
        const modified = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(m[1])?.[1];
        if (key && modified) yield { key: xmlText(key), lastModified: new Date(modified) };
      }
      token = /<IsTruncated>true<\/IsTruncated>/.test(xml)
        ? /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml)?.[1]
        : undefined;
      if (token) token = xmlText(token);
    } while (token);
    return;
  }
  const bucket = adminClient().storage.from(STORAGE_BUCKET);
  const page = async (path: string) => {
    const all: { name: string; id: string | null; created_at: string | null }[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await bucket.list(path, { limit: 1000, offset });
      if (error) throw error;
      all.push(...data);
      if (data.length < 1000) return all;
    }
  };
  const root = prefix.replace(/\/$/, "");
  for (const folder of await page(root)) {
    if (folder.id !== null) continue; // 폴더(user_id)만
    for (const file of await page(`${root}/${folder.name}`)) {
      if (file.id === null || !file.created_at) continue;
      yield { key: `${root}/${folder.name}/${file.name}`, lastModified: new Date(file.created_at) };
    }
  }
}

/** 파일 삭제. 이미 없는 키는 성공으로 본다 */
export async function deleteObjects(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  if (usesR2()) {
    const client = r2();
    for (const key of keys) {
      const res = await client.fetch(r2Url(key), { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error(`r2_delete_failed_${res.status}`);
    }
    return;
  }
  for (let i = 0; i < keys.length; i += 100) {
    const { error } = await adminClient().storage.from(STORAGE_BUCKET).remove(keys.slice(i, i + 100));
    if (error) throw error;
  }
}

/** 객체 내용 읽기 (서버 안에서만 — 사진 검수용). 없으면 null. */
export async function readObject(key: string): Promise<Uint8Array | null> {
  if (usesR2()) {
    const res = await r2().fetch(r2Url(key), { method: "GET" });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`r2_get_failed_${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  }
  const { data, error } = await adminClient().storage.from(STORAGE_BUCKET).download(key);
  if (error) {
    if ((error as { status?: number }).status === 404 || /not.?found/i.test(error.message)) return null;
    throw error;
  }
  return new Uint8Array(await data.arrayBuffer());
}
