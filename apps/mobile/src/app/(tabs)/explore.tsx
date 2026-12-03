import { INTENTS, INTENT_LABELS, type Intent } from "@sodam/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, View } from "react-native";
import { ProfileCard, type PublicProfile } from "@/components/profile-card";
import { Button, Chip, Screen } from "@/components/ui";
import { locale, t } from "@/lib/i18n";
import { like, PROFILE_COLUMNS } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { space } from "@/lib/theme";

/** 탐색: 국가·언어·의도 필터 (MVP 는 상대 국가 + 의도). 위치는 동 단위까지만 — 거리 검색 없음 */
export default function Explore() {
  const { session, profile } = useAccount();
  const [intent, setIntent] = useState<Intent | null>(null);
  const [people, setPeople] = useState<PublicProfile[]>([]);

  const load = useCallback(async () => {
    let q = supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .neq("country", profile!.country) // 1차 시장: 한국 ↔ 베트남
      .order("last_active_at", { ascending: false })
      .limit(30);
    if (intent) q = q.contains("intents", [intent]);
    const { data } = await q;
    setPeople(data ?? []);
  }, [intent, profile]);

  useFocusEffect(useCallback(() => void load(), [load]));

  return (
    <Screen title={t("explore.title")}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginBottom: space.lg }}>
        {INTENTS.map((i) => (
          <Chip key={i} label={INTENT_LABELS[i][locale]} selected={intent === i} onPress={() => setIntent(intent === i ? null : i)} />
        ))}
      </View>
      <View style={{ gap: space.lg }}>
        {people.map((p) => (
          <ProfileCard key={p.user_id} profile={p}>
            <Button
              label={t("today.like")}
              onPress={async () => {
                const { error } = await like(session!.user.id, p.user_id);
                if (error && error.code !== "23505") Alert.alert(error.message);
              }}
            />
          </ProfileCard>
        ))}
      </View>
    </Screen>
  );
}
