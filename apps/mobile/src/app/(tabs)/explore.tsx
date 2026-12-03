import { INTENTS, INTENT_LABELS, type Intent } from "@sodam/shared";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { initialOf, toneFor } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { ageOf, ProfileCard, type PublicProfile } from "@/components/profile-card";
import { MatchModal, OpenerSheet } from "@/components/sheets";
import { Button, Chip, IconButton, Pill, Screen } from "@/components/ui";
import { countryName, locale, t } from "@/lib/i18n";
import { likeUser, PROFILE_COLUMNS, useEntitlements } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

/**
 * 탐색: 상대 국가 + 의도 필터, 2열 그리드. 고급 필터(나이·지역·언어 수준)는 Premium.
 * 위치는 동 단위까지만 — 거리 검색 없음.
 */
export default function Explore() {
  const { session, profile } = useAccount();
  const me = session!.user.id;
  const [ent, reloadEnt] = useEntitlements();
  const [intent, setIntent] = useState<Intent | null>(null);
  const [people, setPeople] = useState<PublicProfile[] | null>(null);
  const [open, setOpen] = useState<PublicProfile | null>(null);
  const [openerFor, setOpenerFor] = useState<PublicProfile | null>(null);
  const [match, setMatch] = useState<{ conversationId: string; partner: PublicProfile } | null>(null);
  const [liked, setLiked] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    let q = supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .neq("country", profile!.country) // 1차 시장: 한국 ↔ 베트남
      .order("last_active_at", { ascending: false })
      .limit(30);
    if (intent) q = q.contains("intents", [intent]);
    const [{ data }, { data: sent }] = await Promise.all([q, supabase.from("likes").select("to_id").eq("from_id", me)]);
    setPeople(data ?? []);
    setLiked(new Set((sent ?? []).map((s) => s.to_id)));
  }, [intent, profile, me]);

  useFocusEffect(useCallback(() => void load(), [load]));

  async function like(p: PublicProfile, opener?: string) {
    const res = await likeUser(me, p.user_id, opener);
    if (!res.ok) return Alert.alert(res.reason === "no_openers" ? t("opener.none") : res.message);
    setLiked((cur) => new Set(cur).add(p.user_id));
    setOpen(null);
    if (opener) void reloadEnt();
    if (res.conversationId) setMatch({ conversationId: res.conversationId, partner: p });
  }

  return (
    <Screen title={t("explore.title")} subtitle={t("explore.sub")}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Chip label={t("explore.all")} selected={intent === null} onPress={() => setIntent(null)} />
        {INTENTS.map((i) => (
          <Chip key={i} label={INTENT_LABELS[i][locale]} selected={intent === i} onPress={() => setIntent(i)} />
        ))}
        {ent?.advanced_filters ? null : (
          <Pressable accessibilityRole="button" onPress={() => router.push("/me")} style={styles.locked}>
            <Icon name="lock" size={13} color={colors.inkMuted} />
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.inkMuted }}>{t("explore.advanced")}</Text>
          </Pressable>
        )}
      </ScrollView>

      {people && people.length === 0 ? <Text style={type.muted}>{t("explore.empty")}</Text> : null}
      <View style={styles.grid}>
        {(people ?? []).map((p) => (
          <Pressable
            key={p.user_id}
            accessibilityRole="button"
            accessibilityLabel={`${p.nickname}, ${ageOf(p)}, ${countryName(p.country)}`}
            onPress={() => setOpen(p)}
            style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}
          >
            <View style={[styles.tileHero, { backgroundColor: toneFor(p.user_id) }]}>
              <Text style={styles.tileInitial}>{initialOf(p.nickname)}</Text>
              <View style={styles.tileCheck}>
                <Icon name="check" size={12} color={colors.verified} />
              </View>
              {liked.has(p.user_id) ? (
                <View style={styles.tileLiked}>
                  <Icon name="heart" size={12} color={colors.primary} />
                </View>
              ) : null}
            </View>
            <View style={{ padding: 10, paddingHorizontal: 12, gap: 3 }}>
              <Text style={type.h3} numberOfLines={1}>
                {p.nickname} <Text style={{ fontWeight: "400", color: colors.inkMuted }}>{ageOf(p)}</Text>
              </Text>
              <Text style={type.small}>{countryName(p.country)}</Text>
              {p.intents[0] ? <Pill label={INTENT_LABELS[p.intents[0] as Intent][locale]} style={{ marginTop: 4, fontSize: 11 }} /> : null}
            </View>
          </Pressable>
        ))}
      </View>

      <Modal visible={!!open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.cream }} edges={["bottom"]}>
          <View style={styles.modalBar}>
            <IconButton icon="close" label={t("common.close")} variant="plain" onPress={() => setOpen(null)} />
          </View>
          {open ? (
            <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.lg }}>
              <ProfileCard profile={open} viewerInterests={profile?.interests ?? []} />
              {liked.has(open.user_id) ? (
                <Pill label={t("likes.waiting")} tone="outline" style={{ alignSelf: "center", fontSize: 13 }} />
              ) : (
                <View style={{ flexDirection: "row", gap: space.sm + 2 }}>
                  <Button label={t("today.opener")} icon="send" variant="outline" onPress={() => setOpenerFor(open)} style={{ flex: 1 }} />
                  <Button label={t("today.like")} icon="heart" variant="primary" onPress={() => like(open)} style={{ flex: 1 }} />
                </View>
              )}
            </ScrollView>
          ) : null}
          <OpenerSheet
            visible={!!openerFor}
            balance={ent?.openers ?? null}
            onClose={() => setOpenerFor(null)}
            onSend={async (text) => {
              const p = openerFor;
              setOpenerFor(null);
              if (p) await like(p, text);
            }}
          />
        </SafeAreaView>
      </Modal>

      <MatchModal
        visible={!!match}
        me={{ id: me, name: profile?.nickname ?? "" }}
        partner={match ? { id: match.partner.user_id, name: match.partner.nickname } : null}
        onClose={() => setMatch(null)}
        onStart={() => {
          const m = match;
          setMatch(null);
          if (m) router.push({ pathname: "/chat/[id]", params: { id: m.conversationId } });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  locked: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#B9AE98",
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  tile: { width: "48%", borderRadius: radius.lg - 4, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: "hidden" },
  tileHero: { height: 150, alignItems: "center", justifyContent: "center" },
  tileInitial: { fontSize: 64, fontWeight: "300", color: "rgba(255,255,255,0.92)" },
  tileCheck: { position: "absolute", top: 8, left: 8, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  tileLiked: { position: "absolute", top: 8, right: 8, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  modalBar: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: space.sm, paddingVertical: space.sm },
});
