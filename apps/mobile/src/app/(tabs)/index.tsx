import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/icon";
import { ProfileCard, type PublicProfile } from "@/components/profile-card";
import { MatchModal, OpenerSheet } from "@/components/sheets";
import { Button, Card, IconButton, Pill, Screen } from "@/components/ui";
import { picksRefreshTime, t, tf } from "@/lib/i18n";
import { likeUser, profilesByIds, todayKst, useEntitlements } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

type Pick = { id: string; target_id: string; seen_at: string | null; profile?: PublicProfile };
type Match = { conversationId: string; partner: PublicProfile };

/**
 * 오늘의 추천 (디자인 캔버스 '① 오늘의 추천').
 * 한 번에 한 명씩: 넘기기 · 인사 보내기 · 좋아요. 추천 수는 요금제(Free 5 / Plus 15)를 따르고
 * 항상 다른 나라(KR↔VN) 사람만 나온다 — generate_daily_picks 배치가 보장.
 */
export default function Today() {
  const { session, profile } = useAccount();
  const me = session!.user.id;
  const [ent, reloadEnt] = useEntitlements();
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [openerFor, setOpenerFor] = useState<Pick | null>(null);
  const [match, setMatch] = useState<Match | null>(null);
  const [busy, setBusy] = useState(false);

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

  const all = picks ?? [];
  const remaining = all.filter((p) => !p.seen_at && p.profile);
  const current = remaining[0];
  const position = all.length - remaining.length + 1;

  async function markSeen(pick: Pick) {
    await supabase.from("daily_picks").update({ seen_at: new Date().toISOString() }).eq("id", pick.id);
  }

  async function act(pick: Pick, liked: boolean, opener?: string) {
    setBusy(true);
    try {
      if (liked) {
        const res = await likeUser(me, pick.target_id, opener);
        if (!res.ok) {
          Alert.alert(res.reason === "no_openers" ? t("opener.none") : res.message);
          return;
        }
        if (res.conversationId && pick.profile) setMatch({ conversationId: res.conversationId, partner: pick.profile });
        else setSentTo(pick.profile?.nickname ?? null);
        if (opener) void reloadEnt();
      } else {
        setSentTo(null);
      }
      await markSeen(pick);
      await load();
    } finally {
      setBusy(false);
    }
  }

  const refresh = picksRefreshTime();
  const counter = all.length ? <Pill label={`${Math.min(position, all.length)} / ${all.length}`} tone="solid" style={{ fontSize: 13 }} /> : null;

  return (
    <Screen eyebrow={t("brand.eyebrow")} title={t("today.title")} subtitle={tf("today.sub", { time: refresh })} right={counter}>
      {sentTo ? (
        <View style={styles.sent} accessibilityLiveRegion="polite">
          <Icon name="heart" size={20} color={colors.primary} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>{tf("today.likedSent", { name: sentTo })}</Text>
            <Text style={{ fontSize: 12, lineHeight: 17, color: colors.primary }}>{t("today.likedWait")}</Text>
          </View>
        </View>
      ) : null}

      {picks === null ? null : all.length === 0 ? (
        <Card>
          <Text style={type.body}>{t("today.empty")}</Text>
        </Card>
      ) : current?.profile ? (
        <>
          <ProfileCard profile={current.profile} viewerInterests={profile?.interests ?? []} />
          <View style={styles.actions}>
            <IconButton icon="close" label={t("today.skip")} size={56} onPress={() => act(current, false)} disabled={busy} />
            <Button label={t("today.opener")} icon="send" variant="outline" onPress={() => setOpenerFor(current)} disabled={busy} style={{ minHeight: 48 }} />
            <IconButton icon="heart" label={t("today.like")} size={64} variant="primary" onPress={() => act(current, true)} disabled={busy} />
          </View>
        </>
      ) : (
        <View style={styles.done}>
          <Icon name="sun" size={40} color={colors.primary} />
          <Text style={[type.h2, { textAlign: "center" }]}>{t("today.doneTitle")}</Text>
          <Text style={[type.muted, { textAlign: "center", lineHeight: 22 }]}>{tf("today.doneSub", { time: refresh })}</Text>
        </View>
      )}

      <OpenerSheet
        visible={!!openerFor}
        balance={ent?.openers ?? null}
        onClose={() => setOpenerFor(null)}
        onSend={async (text) => {
          const pick = openerFor;
          setOpenerFor(null);
          if (pick) await act(pick, true, text);
        }}
      />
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
  sent: { flexDirection: "row", alignItems: "center", gap: space.md, padding: 14, paddingHorizontal: space.lg, borderRadius: radius.lg - 4, backgroundColor: colors.primaryTint },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14, paddingVertical: space.xs },
  done: {
    alignItems: "center",
    gap: space.md,
    paddingVertical: 40,
    paddingHorizontal: space.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
});
