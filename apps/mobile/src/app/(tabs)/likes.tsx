import { PLANS } from "@sodam/shared";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { ProfileRow, type PublicProfile } from "@/components/profile-card";
import { MatchModal } from "@/components/sheets";
import { Button, IconButton, Pill, Screen, SectionLabel } from "@/components/ui";
import { formatKrw, t, tf } from "@/lib/i18n";
import { conversationWith, likeUser, profilesByIds, useEntitlements } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { AVATAR_TONES, colors, radius, space, type } from "@/lib/theme";

type Received = { profile: PublicProfile; opener: string | null; at: string };
type Sent = { profile: PublicProfile; matched: boolean };

/**
 * 좋아요 (디자인 캔버스 '② 좋아요 — Free와 Plus').
 * '누가' 좋아했는지는 유료 편의 기능: RLS(likes_select_received_paid)가 Free 회원에게는 행을 숨기고,
 * received_likes_count() 로 개수만 준다. 성별이 아니라 요금제로만 갈린다.
 */
export default function Likes() {
  const { session, profile } = useAccount();
  const me = session!.user.id;
  const [ent] = useEntitlements();
  const [count, setCount] = useState(0);
  const [received, setReceived] = useState<Received[]>([]);
  const [sent, setSent] = useState<Sent[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [match, setMatch] = useState<{ conversationId: string; partner: PublicProfile } | null>(null);

  const load = useCallback(async () => {
    const [{ data: c }, { data: rec }, { data: snt }, { data: matches }] = await Promise.all([
      supabase.rpc("received_likes_count"),
      supabase.from("likes").select("from_id, opener_text, created_at").eq("to_id", me).order("created_at", { ascending: false }),
      supabase.from("likes").select("to_id").eq("from_id", me).order("created_at", { ascending: false }).limit(50),
      supabase.from("matches").select("user_a, user_b").is("closed_at", null),
    ]);
    setCount(c ?? 0);
    const matchedWith = new Set((matches ?? []).map((m) => (m.user_a === me ? m.user_b : m.user_a)));
    const iLiked = new Set((snt ?? []).map((s) => s.to_id));
    const profiles = await profilesByIds([...(rec ?? []).map((r) => r.from_id), ...(snt ?? []).map((s) => s.to_id)]);
    setReceived(
      (rec ?? [])
        .filter((r) => !iLiked.has(r.from_id)) // 이미 서로 좋아요 = 대화 탭으로
        .flatMap((r) => {
          const p = profiles.get(r.from_id);
          return p ? [{ profile: p, opener: r.opener_text, at: r.created_at }] : [];
        }),
    );
    setSent((snt ?? []).flatMap((s) => {
      const p = profiles.get(s.to_id);
      return p ? [{ profile: p, matched: matchedWith.has(s.to_id) }] : [];
    }));
  }, [me]);

  useFocusEffect(useCallback(() => void load(), [load]));

  const paid = !!ent?.see_who_liked_you;
  const visible = received.filter((r) => !hidden.has(r.profile.user_id));

  async function likeBack(p: PublicProfile) {
    const res = await likeUser(me, p.user_id);
    if (!res.ok) return Alert.alert(res.message);
    if (res.conversationId) setMatch({ conversationId: res.conversationId, partner: p });
    await load();
  }

  async function openChat(p: PublicProfile) {
    const id = await conversationWith(me, p.user_id);
    if (id) router.push({ pathname: "/chat/[id]", params: { id } });
  }

  return (
    <Screen title={t("likes.title")} right={ent ? <Pill label={paid ? "Plus" : "Free"} tone={paid ? "accent" : "sand"} /> : null}>
      {ent && !paid ? (
        <View style={styles.locked}>
          <Text style={type.label}>{t("likes.received")}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text accessibilityLabel={`${count} ${t("likes.countUnit")}`}>
              <Text style={styles.count}>{count}</Text>
              <Text style={styles.countUnit}> {t("likes.countUnit")}</Text>
            </Text>
            <View style={{ flexDirection: "row" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {AVATAR_TONES.slice(0, Math.min(count, 3)).map((tone, i) => (
                <View key={tone} style={[styles.ghost, { backgroundColor: tone, marginLeft: i ? -12 : 0 }]} />
              ))}
            </View>
          </View>
          <Text style={[type.body, { fontSize: 14, lineHeight: 22 }]}>{t("likes.upsell")}</Text>
          <Button
            label={tf("likes.unlock", { price: tf("me.perMonth", { price: formatKrw(PLANS.plus.priceKrwMonthly) }) })}
            icon="lock"
            onPress={() => router.push("/me")}
          />
        </View>
      ) : null}

      {paid ? (
        <View>
          <SectionLabel>
            {t("likes.received")} · {visible.length}
          </SectionLabel>
          {visible.length === 0 ? <Text style={type.muted}>{t("likes.noReceived")}</Text> : null}
          <View style={{ gap: space.sm + 2 }}>
            {visible.map((r) => (
              <ProfileRow
                key={r.profile.user_id}
                profile={r.profile}
                right={
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <IconButton icon="close" label={t("today.skip")} onPress={() => setHidden((h) => new Set(h).add(r.profile.user_id))} />
                    <IconButton icon="heart" label={t("likes.likeBack")} variant="primary" onPress={() => likeBack(r.profile)} />
                  </View>
                }
              >
                {r.opener ? (
                  <View style={styles.opener}>
                    <Text style={styles.openerTag}>{t("likes.openerTag")}</Text>
                    <Text style={{ fontSize: 13, lineHeight: 20, color: colors.ink }}>{r.opener}</Text>
                  </View>
                ) : null}
              </ProfileRow>
            ))}
          </View>
        </View>
      ) : null}

      <View>
        <SectionLabel>{t("likes.sent")}</SectionLabel>
        {sent.length === 0 ? <Text style={type.muted}>{t("likes.noSent")}</Text> : null}
        <View style={{ gap: space.sm }}>
          {sent.map((s) => (
            <ProfileRow
              key={s.profile.user_id}
              profile={s.profile}
              right={
                s.matched ? (
                  <Button label={t("likes.chat")} size="sm" icon="chat" onPress={() => openChat(s.profile)} />
                ) : (
                  <Pill label={t("likes.waiting")} tone="outline" />
                )
              }
            />
          ))}
        </View>
      </View>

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
  locked: { gap: 14, padding: space.xl - 4, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  count: { fontSize: 44, fontWeight: "700", color: colors.primary },
  countUnit: { fontSize: 18, fontWeight: "700", color: colors.primary },
  ghost: { width: 48, height: 48, borderRadius: 24, borderWidth: 3, borderColor: colors.surface, opacity: 0.35 },
  opener: { gap: 4, padding: space.md, paddingVertical: space.sm + 2, borderRadius: 12, backgroundColor: colors.cream },
  openerTag: { fontSize: 11, fontWeight: "700", color: colors.accentInk },
});
