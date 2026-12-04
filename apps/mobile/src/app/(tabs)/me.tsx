import { CHAT_LANGUAGES, CONSUMABLES, PLANS, type PlanId } from "@sodam/shared";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, StyleSheet, Switch, Text, View } from "react-native";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { PhotoEditor } from "@/components/photo-editor";
import { ageOf } from "@/components/profile-card";
import { Button, Pill, Screen, SectionLabel } from "@/components/ui";
import { countryName, formatKrw, locale, t, tf, type StringKey } from "@/lib/i18n";
import { useEntitlements, type Entitlements } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

const PLAN_ORDER: PlanId[] = ["free", "plus", "premium"];
const PLAN_NAME: Record<PlanId, string> = { free: "Free", plus: "Plus", premium: "Premium" };

function entitlementRows(e: Entitlements): { label: string; value: string; locked?: boolean }[] {
  return [
    { label: t("ent.picks"), value: tf("ent.picksVal", { n: e.daily_picks }) },
    {
      label: t("ent.translations"),
      value: e.daily_translations === null ? t("ent.unlimited") : tf("ent.translationsVal", { limit: e.daily_translations, used: e.translations_used_today }),
    },
    { label: t("ent.seeLikes"), value: e.see_who_liked_you ? t("ent.yes") : t("ent.countOnly"), locked: !e.see_who_liked_you },
    { label: t("ent.readReceipts"), value: e.read_receipts ? t("ent.yes") : t("ent.fromPlus"), locked: !e.read_receipts },
    { label: t("ent.coach"), value: e.ai_coach ? t("ent.yes") : t("ent.fromPremium"), locked: !e.ai_coach },
    { label: t("ent.messages"), value: t("ent.messagesVal") },
  ];
}

/**
 * 내 정보 (디자인 캔버스 '④ 내 정보 — 같은 요금, 다른 권한').
 * 가격표는 모두에게 같다. 권한은 my_entitlements() 가 정하고, 결제(RevenueCat)는 스토어 상품 등록 후 연결.
 */
export default function Me() {
  const { session, profile, refresh } = useAccount();
  const [ent] = useEntitlements();
  const [translate, setTranslate] = useState(profile?.translation_enabled ?? true);
  const [isAdmin, setIsAdmin] = useState(false);

  // 운영자에게만 검수 화면 진입 버튼 (권한 자체는 서버가 다시 확인)
  useFocusEffect(
    useCallback(() => {
      void supabase.rpc("is_admin").then(({ data }) => setIsAdmin(data === true));
    }, []),
  );

  const storeSoon = () => Alert.alert(t("me.storeSoon"));
  const currencyNote = t("me.currencyNote");

  async function toggleTranslate(next: boolean) {
    setTranslate(next);
    const { error } = await supabase.from("profiles").update({ translation_enabled: next }).eq("user_id", session!.user.id);
    if (error) {
      setTranslate(!next);
      return Alert.alert(error.message);
    }
    await refresh();
  }

  return (
    <Screen title={t("me.title")}>
      {profile ? (
        <View style={styles.header}>
          <Avatar seed={profile.user_id} name={profile.nickname} size={64} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[type.h2, { fontSize: 22 }]}>
              {profile.nickname} <Text style={{ fontWeight: "400", color: colors.inkMuted }}>{ageOf(profile)}</Text>
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Icon name="verified" size={14} color={colors.verified} />
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.verified }}>{t("me.verified")}</Text>
            </View>
            <Text style={type.small}>{countryName(profile.country)}</Text>
          </View>
        </View>
      ) : null}

      {profile ? <PhotoEditor userId={profile.user_id} /> : null}

      {isAdmin ? (
        <View style={{ gap: space.sm, marginTop: space.lg }}>
          <Button label={t("me.admin")} variant="outline" icon="verified" onPress={() => router.push("/admin/photos")} />
          <Button label={t("me.adminAccounts")} variant="outline" onPress={() => router.push("/admin/accounts")} />
          <Button label={t("me.adminPricing")} variant="outline" onPress={() => router.push("/admin/pricing")} />
        </View>
      ) : null}

      {ent ? (
        <View style={styles.planCard}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.onPrimaryMuted }}>{t("me.plan")}</Text>
            <Pill label={PLAN_NAME[ent.plan]} tone="accent" style={{ fontSize: 13 }} />
          </View>
          {entitlementRows(ent).map((r) => (
            <View key={r.label} style={styles.entRow}>
              <Text style={{ fontSize: 14, color: colors.primaryTint, flexShrink: 1 }}>{r.label}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                {r.locked ? <Icon name="lock" size={12} color={colors.onPrimaryFaint} /> : null}
                <Text style={{ fontSize: 14, fontWeight: "600", color: r.locked ? colors.onPrimaryFaint : "#FFFFFF" }}>{r.value}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {ent ? (
        <View>
          <SectionLabel>{t("me.items")}</SectionLabel>
          <View style={{ flexDirection: "row", gap: space.sm + 2 }}>
            {(
              [
                { label: t("me.openers"), n: ent.openers, buy: CONSUMABLES.opener },
                { label: t("me.boosts"), n: ent.boosts, buy: CONSUMABLES.boost },
              ] as const
            ).map((it) => (
              <View key={it.label} style={styles.item}>
                <Text style={type.muted}>{it.label}</Text>
                <Text style={{ fontSize: 22, fontWeight: "700", color: colors.primary }}>{tf("me.count", { n: it.n })}</Text>
                <Button
                  label={tf("me.bundle", { n: it.buy.quantity, price: formatKrw(it.buy.priceKrw) })}
                  variant="outline"
                  size="sm"
                  onPress={storeSoon}
                />
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <View style={{ gap: space.sm + 2 }}>
        <SectionLabel>{t("me.pricing")}</SectionLabel>
        {PLAN_ORDER.map((id) => {
          const current = ent?.plan === id;
          const price = PLANS[id].priceKrwMonthly;
          return (
            <View key={id} style={[styles.plan, current && styles.planCurrent]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space.sm }}>
                <Text style={type.h3}>
                  {PLAN_NAME[id]}
                  {current ? <Text style={{ fontSize: 11, color: colors.accentInk }}>{"  " + t("me.current")}</Text> : null}
                </Text>
                <Text style={[type.h3, { color: colors.primary }]}>{price === 0 ? formatKrw(0) : tf("me.perMonth", { price: formatKrw(price) })}</Text>
              </View>
              <Text style={[type.small, { lineHeight: 18 }]}>{t(`plan.${id}` as StringKey)}</Text>
              {!current && price > 0 ? <Button label={PLAN_NAME[id]} variant="ghost" size="sm" onPress={storeSoon} style={{ marginTop: 6 }} /> : null}
            </View>
          );
        })}
        <View style={styles.equal}>
          <Icon name="scale" size={16} color={colors.primary} />
          <Text style={{ flex: 1, fontSize: 12, lineHeight: 18, color: colors.primary }}>{t("me.pricingNote")}</Text>
        </View>
        {currencyNote ? <Text style={[type.small, { lineHeight: 17 }]}>{currencyNote}</Text> : null}
      </View>

      <View style={styles.settings}>
        <View style={styles.setting}>
          <Text style={{ fontSize: 14, color: colors.ink }}>{t("me.language")}</Text>
          <Text style={type.muted}>{CHAT_LANGUAGES[locale].native}</Text>
        </View>
        <View style={[styles.setting, { borderBottomWidth: 0 }]}>
          <Text style={{ fontSize: 14, color: colors.ink }} nativeID="translate-label">
            {t("me.translate")}
          </Text>
          <Switch
            accessibilityLabelledBy="translate-label"
            value={translate}
            onValueChange={toggleTranslate}
            trackColor={{ true: colors.primary, false: colors.line }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      <Button label={t("me.signOut")} variant="ghost" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 14 },
  planCard: { gap: 10, padding: 18, borderRadius: radius.lg, backgroundColor: colors.primary },
  entRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.md },
  item: { flex: 1, gap: space.sm, padding: 14, borderRadius: radius.lg - 4, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  plan: { gap: 4, padding: 14, paddingHorizontal: space.lg, borderRadius: radius.lg - 6, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  planCurrent: { borderWidth: 2, borderColor: colors.primary },
  equal: { flexDirection: "row", gap: space.sm, padding: space.md, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.primaryTint },
  settings: { borderRadius: radius.lg - 4, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: "hidden" },
  setting: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.lg, borderBottomWidth: 1, borderBottomColor: colors.sand },
});
