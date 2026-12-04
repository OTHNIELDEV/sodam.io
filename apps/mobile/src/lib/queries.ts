import type { PlanId } from "@sodam/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import type { PublicProfile } from "@/components/profile-card";
import { supabase } from "./supabase";

export const PROFILE_COLUMNS = "user_id, nickname, birth_year, country, languages, learning_languages, intents, interests, bio";

/** 추천 배치와 같은 기준일 (Asia/Seoul) */
export function todayKst(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

export async function profilesByIds(ids: string[]): Promise<Map<string, PublicProfile>> {
  if (ids.length === 0) return new Map();
  const { data } = await supabase.from("profiles").select(PROFILE_COLUMNS).in("user_id", [...new Set(ids)]);
  return new Map((data ?? []).map((p) => [p.user_id, p]));
}

/**
 * 내 대화 상대 중 이용 제한(정지·영구정지)된 사람 → 닉네임(프로필 열람이 막히므로 여기서 받는다, 삭제 후엔 null).
 * 이유는 알려 주지 않는다. 해제되면 목록에서 빠진다.
 */
export async function restrictedPartners(): Promise<Map<string, string | null>> {
  const { data } = await supabase.rpc("restricted_partners");
  return new Map((data ?? []).map((r) => [r.user_id, r.nickname]));
}

/**
 * 상대 소개의 내 언어 번역. translate-bio 함수가 소개 저장 시 미리 만들어 둔다 (20261204000000_bio_translations.sql).
 * 없거나(같은 언어·번역 전) 아직 불러오는 중이면 null → 원문을 보여 준다. 열람자의 번역 한도는 쓰지 않는다.
 */
export function useBioTranslation(userId: string, lang: string | undefined): string | null {
  const [loaded, setLoaded] = useState<{ key: string; bio: string | null } | null>(null);
  const key = `${userId}:${lang ?? ""}`;
  useEffect(() => {
    if (!lang) return;
    let alive = true;
    supabase
      .from("profile_bio_translations")
      .select("bio")
      .eq("user_id", userId)
      .eq("target_lang", lang)
      .maybeSingle()
      .then(({ data }) => {
        if (alive) setLoaded({ key: `${userId}:${lang}`, bio: data?.bio ?? null });
      });
    return () => {
      alive = false;
    };
  }, [userId, lang]);
  return loaded?.key === key ? loaded.bio : null;
}

/** my_entitlements() 결과 — 앱은 이 값 하나로 기능 노출을 정한다 (20261203000100_monetization.sql) */
export type Entitlements = {
  plan: PlanId;
  daily_picks: number;
  daily_translations: number | null;
  see_who_liked_you: boolean;
  read_receipts: boolean;
  advanced_filters: boolean;
  ai_coach: boolean;
  weekly_boost: boolean;
  translations_used_today: number;
  openers: number;
  boosts: number;
};

/** 화면에 들어올 때마다 요금제 권한을 다시 읽는다 (구독 직후·번역 사용량 반영) */
export function useEntitlements(): [Entitlements | null, () => Promise<void>] {
  const [ent, setEnt] = useState<Entitlements | null>(null);
  const reload = useCallback(async () => {
    const { data } = await supabase.rpc("my_entitlements");
    if (data) setEnt(data as unknown as Entitlements);
  }, []);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  return [ent, reload];
}

export type LikeResult =
  | { ok: true; conversationId: string | null }
  | { ok: false; reason: "no_openers" | "error"; message: string };

/**
 * 좋아요(+선택: 인사 메시지). 상대도 나를 좋아했다면 handle_like 트리거가
 * 같은 트랜잭션에서 매치·대화방을 만들므로, 직후 조회로 매칭 여부를 알 수 있다.
 */
export async function likeUser(fromId: string, toId: string, opener?: string): Promise<LikeResult> {
  const { error } = await supabase.from("likes").insert({ from_id: fromId, to_id: toId, opener_text: opener?.trim() || null });
  if (error && error.code !== "23505") {
    // P0402 = consume_opener: 인사 메시지권 부족
    return { ok: false, reason: error.code === "P0402" ? "no_openers" : "error", message: error.message };
  }
  return { ok: true, conversationId: await conversationWith(fromId, toId) };
}

/** 두 사람의 대화방 id (매치가 없거나 종료됐으면 null) */
export async function conversationWith(me: string, other: string): Promise<string | null> {
  const [a, b] = me < other ? [me, other] : [other, me];
  const { data } = await supabase
    .from("matches")
    .select("closed_at, conversations(id)")
    .eq("user_a", a)
    .eq("user_b", b)
    .maybeSingle();
  if (!data || data.closed_at) return null;
  const conv = data.conversations as { id: string } | { id: string }[] | null;
  return (Array.isArray(conv) ? conv[0]?.id : conv?.id) ?? null;
}
