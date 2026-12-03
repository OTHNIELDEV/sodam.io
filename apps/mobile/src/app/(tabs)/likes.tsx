import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { ProfileCard, type PublicProfile } from "@/components/profile-card";
import { Button, Card, Screen } from "@/components/ui";
import { t } from "@/lib/i18n";
import { like, profilesByIds } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { space, type } from "@/lib/theme";

/**
 * 좋아요: 받은 좋아요 / 보낸 좋아요.
 * 받은 좋아요 '목록'은 유료 편의 기능(플러스) — RLS 가 무료 회원에게는 행을 숨기고 개수만 준다.
 */
export default function Likes() {
  const { session } = useAccount();
  const me = session!.user.id;
  const [count, setCount] = useState(0);
  const [received, setReceived] = useState<PublicProfile[]>([]);
  const [sent, setSent] = useState<PublicProfile[]>([]);

  const load = useCallback(async () => {
    const [{ data: c }, { data: rec }, { data: snt }] = await Promise.all([
      supabase.rpc("received_likes_count"),
      supabase.from("likes").select("from_id").eq("to_id", me),
      supabase.from("likes").select("to_id").eq("from_id", me).order("created_at", { ascending: false }).limit(50),
    ]);
    setCount(c ?? 0);
    const profiles = await profilesByIds([...(rec ?? []).map((r) => r.from_id), ...(snt ?? []).map((s) => s.to_id)]);
    setReceived((rec ?? []).flatMap((r) => profiles.get(r.from_id) ?? []));
    setSent((snt ?? []).flatMap((s) => profiles.get(s.to_id) ?? []));
  }, [me]);

  useFocusEffect(useCallback(() => void load(), [load]));

  return (
    <Screen title={t("likes.title")}>
      <Text style={type.h2}>
        {t("likes.received")} · {count}
      </Text>
      <View style={{ gap: space.md, marginVertical: space.lg }}>
        {received.length === 0 && count > 0 ? (
          <Card>
            <Text style={type.body}>{t("likes.upsell")}</Text>
          </Card>
        ) : (
          received.map((p) => (
            <ProfileCard key={p.user_id} profile={p}>
              <Button label={t("today.like")} onPress={() => like(me, p.user_id).then(load)} />
            </ProfileCard>
          ))
        )}
      </View>
      <Text style={type.h2}>{t("likes.sent")}</Text>
      <View style={{ gap: space.md, marginTop: space.lg }}>
        {sent.map((p) => (
          <ProfileCard key={p.user_id} profile={p} />
        ))}
      </View>
    </Screen>
  );
}
