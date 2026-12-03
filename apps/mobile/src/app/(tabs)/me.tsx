import { PLANS, type PlanId } from "@sodam/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { ProfileCard } from "@/components/profile-card";
import { Button, Card, Screen, VerifiedBadge } from "@/components/ui";
import { t } from "@/lib/i18n";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { space, type } from "@/lib/theme";

type Entitlements = { plan: PlanId; daily_picks: number; daily_translations: number | null; translations_used_today: number; openers: number };

/** 내 정보: 프로필, 인증 상태, 구독, 설정. 결제(RevenueCat)는 스토어 상품 등록 후 연결 */
export default function Me() {
  const { profile } = useAccount();
  const [ent, setEnt] = useState<Entitlements | null>(null);

  useFocusEffect(
    useCallback(() => {
      supabase.rpc("my_entitlements").then(({ data }) => setEnt(data as unknown as Entitlements));
    }, []),
  );

  return (
    <Screen title={t("me.title")}>
      {profile ? <ProfileCard profile={profile} /> : null}
      <Card style={{ marginTop: space.lg, gap: space.sm }}>
        <VerifiedBadge label={t("me.verified")} />
        {ent ? (
          <View style={{ gap: 4 }}>
            <Text style={type.h2}>
              {t("me.plan")}: {ent.plan.toUpperCase()} · ₩{PLANS[ent.plan].priceKrwMonthly.toLocaleString()}
            </Text>
            <Text style={type.muted}>
              {ent.daily_picks}/day · 🌐 {ent.translations_used_today}/{ent.daily_translations ?? "∞"} · ✉️ {ent.openers}
            </Text>
          </View>
        ) : null}
        <Text style={type.muted}>{t("me.pricingNote")}</Text>
      </Card>
      <Button label={t("me.signOut")} variant="ghost" onPress={() => supabase.auth.signOut()} style={{ marginTop: space.xl }} />
    </Screen>
  );
}
