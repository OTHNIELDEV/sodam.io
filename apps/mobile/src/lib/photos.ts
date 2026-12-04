import { useCallback, useSyncExternalStore } from "react";
import { supabase } from "./supabase";

/**
 * 프로필 사진 URL (media-read-url 이 발급한 서명 URL).
 * 화면 곳곳의 아바타가 따로 부르지 않도록 같은 틱에 요청된 사용자들을 한 번에 묶어 부르고,
 * 만료 1분 전까지 메모리에 둔다. 사진이 없거나 볼 수 없으면 빈 배열 → 모노그램을 보여 준다.
 */
export type PhotoItem = { key: string; url: string };
type Entry = { items: PhotoItem[]; urls: string[]; expiresAt: number };

const cache = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();
const queued = new Set<string>();
const inflight = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

const BATCH = 50;
const API = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");

/** Supabase Storage 서명 URL 은 상대 경로로 온다 → 앱이 연결된 API 주소를 붙인다 */
export function absoluteUrl(u: string): string {
  return u.startsWith("/") ? API + u : u;
}

function fresh(id: string): Entry | undefined {
  const e = cache.get(id);
  return e && e.expiresAt > Date.now() ? e : undefined;
}

function notify(ids: Iterable<string>) {
  for (const id of ids) listeners.get(id)?.forEach((fn) => fn());
}

async function flush() {
  timer = null;
  const ids = [...queued].filter((id) => !inflight.has(id));
  queued.clear();
  for (let i = 0; i < ids.length; i += BATCH) {
    const chunk = ids.slice(i, i + BATCH);
    chunk.forEach((id) => inflight.add(id));
    try {
      const { data, error } = await supabase.functions.invoke<{
        photos: Record<string, string[]>;
        items?: Record<string, PhotoItem[]>;
        expiresIn: number;
      }>(
        "media-read-url",
        { body: { user_ids: chunk } },
      );
      if (error || !data) throw error ?? new Error("no data");
      const expiresAt = Date.now() + (data.expiresIn - 60) * 1000;
      for (const id of chunk) {
        // items 가 없는 예전 함수 응답도 받는다 (key 는 비워 둠)
        const items = (data.items?.[id] ?? (data.photos[id] ?? []).map((url) => ({ key: "", url }))).map((it) => ({
          key: it.key,
          url: absoluteUrl(it.url),
        }));
        cache.set(id, { items, urls: items.map((it) => it.url), expiresAt });
      }
    } catch {
      // 함수가 없거나 실패하면 잠시 사진 없이 보여 주고 5분 뒤 다시 시도
      for (const id of chunk) cache.set(id, { items: [], urls: [], expiresAt: Date.now() + 5 * 60 * 1000 });
    } finally {
      chunk.forEach((id) => inflight.delete(id));
      notify(chunk);
    }
  }
}

function request(id: string) {
  if (fresh(id) || inflight.has(id)) return;
  queued.add(id);
  if (!timer) timer = setTimeout(flush, 0);
}

function snapshot(userId: string): Entry | null {
  return fresh(userId) ?? cache.get(userId) ?? null;
}

/** 모듈 캐시를 React 에 연결한다. 캐시 항목은 교체될 때만 바뀌므로 같은 객체를 돌려줘도 안전하다 */
function useEntry(userId: string | null | undefined): Entry | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!userId) return () => {};
      let set = listeners.get(userId);
      if (!set) listeners.set(userId, (set = new Set()));
      set.add(onChange);
      request(userId);
      return () => {
        set.delete(onChange);
      };
    },
    [userId],
  );
  const get = useCallback(() => (userId ? snapshot(userId) : null), [userId]);
  return useSyncExternalStore(subscribe, get, get);
}

/** 사용자 한 명의 공개 사진 URL 목록 (position 순). 아직 모르면 null */
export function usePhotos(userId: string | null | undefined): string[] | null {
  return useEntry(userId)?.urls ?? null;
}

/** 파일 키와 URL 쌍 (본인 사진 관리용). 아직 모르면 null */
export function usePhotoItems(userId: string | null | undefined): PhotoItem[] | null {
  return useEntry(userId)?.items ?? null;
}

/** 대표 사진 1장 */
export function usePhoto(userId: string | null | undefined): string | null {
  return usePhotos(userId)?.[0] ?? null;
}

/** 사진을 올리거나 지운 뒤: 그 사용자의 URL 을 새로 받아 화면을 갱신한다 */
export function refreshPhotos(userId: string) {
  cache.delete(userId);
  request(userId);
}

/** 로그아웃 때 다른 계정의 서명 URL 이 남지 않게 비운다 */
export function clearPhotoCache() {
  cache.clear();
}
