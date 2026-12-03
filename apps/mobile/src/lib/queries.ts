import type { PublicProfile } from "@/components/profile-card";
import { supabase } from "./supabase";

export const PROFILE_COLUMNS = "user_id, nickname, birth_year, country, languages, learning_languages, intents, bio";

/** 추천 배치와 같은 기준일 (Asia/Seoul) */
export function todayKst(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

export async function profilesByIds(ids: string[]): Promise<Map<string, PublicProfile>> {
  if (ids.length === 0) return new Map();
  const { data } = await supabase.from("profiles").select(PROFILE_COLUMNS).in("user_id", ids);
  return new Map((data ?? []).map((p) => [p.user_id, p]));
}

export async function like(fromId: string, toId: string, opener?: string) {
  return await supabase.from("likes").insert({ from_id: fromId, to_id: toId, opener_text: opener ?? null });
}
