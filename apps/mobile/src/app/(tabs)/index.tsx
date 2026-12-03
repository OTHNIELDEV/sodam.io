import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Text, View } from "react-native";
import { ProfileCard, type PublicProfile } from "@/components/profile-card";
import { Button, Screen } from "@/components/ui";
import { t } from "@/lib/i18n";
import { like, profilesByIds, todayKst } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { space, type } from "@/lib/theme";

type Pick = { id: string; target_id: string; seen_at: string | null; profile?: PublicProfile };

/** 오늘: 오늘의 추천 카드와 남은 추천 수 (데이톡의 '매일 새로운 상대'를 의도·언어 기준으로) */
export default function Today() {
  const { session } = useAccount();
  const me = session!.user.id;
  const [picks, setPicks] = useState<Pick[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("daily_picks")
      .select("id, target_id, seen_at")
      .eq("user_id", me)
      .eq("pick_date", todayKst())
      .order("score", { ascending: false });
    const profiles = await profilesByIds((data ?? []).map((p) => p.target_id));
    setPicks((data ?? []).map((p) => ({ ...p, profile: profiles.get(p.target_id) })));
  }, [me]);

  useFocusEffect(useCallback(() => void load(), [load]));

  const remaining = picks.filter((p) => !p.seen_at);

  async function act(pick: Pick, liked: boolean) {
    if (liked) {
      const { error } = await like(me, pick.target_id);
      if (error && error.code !== "23505") Alert.alert(error.message);
    }
    await supabase.from("daily_picks").update({ seen_at: new Date().toISOString() }).eq("id", pick.id);
    await load();
  }

  return (
    <Screen title={t("today.title")}>
      <Text style={[type.muted, { marginBottom: space.lg }]}>
        {t("today.remaining")} {remaining.length}/{picks.length}
      </Text>
      {remaining.length === 0 ? (
        <Text style={type.body}>{t("today.empty")}</Text>
      ) : (
        <View style={{ gap: space.lg }}>
          {remaining.map((p) =>
            p.profile ? (
              <ProfileCard key={p.id} profile={p.profile}>
                <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
                  <Button label={t("today.skip")} variant="ghost" onPress={() => act(p, false)} style={{ flex: 1 }} />
                  <Button label={t("today.like")} onPress={() => act(p, true)} style={{ flex: 1 }} />
                </View>
              </ProfileCard>
            ) : null,
          )}
        </View>
      )}
    </Screen>
  );
}
