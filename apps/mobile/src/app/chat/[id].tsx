import type { ReportReason, SafetyFlag } from "@sodam/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { MessageBubble, SafetyNotice, type ChatMessage } from "@/components/message-bubble";
import type { PublicProfile } from "@/components/profile-card";
import { ReportSheet } from "@/components/sheets";
import { Button, IconButton } from "@/components/ui";
import { countryName, formatDate, localTimeIn, t, tf } from "@/lib/i18n";
import { profilesByIds, restrictedPartners, useEntitlements } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

const PAGE = 50;
/** 번역이 이 시간 안에 오지 않으면 '번역 중' 표시를 거둔다 (한도 초과·같은 언어 등) */
const PENDING_MS = 30_000;

/** restricted: 상대가 이용 제한됨(정지·영구정지). 이유는 알리지 않고 안전 안내만 보여 준다 */
type Conv = { otherId: string; matchedAt: string; closed: boolean; restricted: boolean; restrictedName: string | null };

/**
 * 대화방 (디자인 캔버스 '③ 대화방 — 같은 대화, 다른 언어') — 제안서 7장 '메시지 전송 흐름'
 *  1. messages INSERT (RLS: 참여자·매치 유지·차단 없음)
 *  2. Realtime 이 상대에게 원문 즉시 전달
 *  3~4. translate-message 함수가 번역을 저장하면 message_translations 변경이 Realtime 으로 도착 → 말풍선 아래 표시
 *  5. 안전 플래그가 붙으면 '받는 사람' 화면의 해당 메시지 위에 경고
 */
export default function ChatRoom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, profile } = useAccount();
  const me = session!.user.id;
  const myLang = profile?.languages[0] ?? "ko";
  const [ent, reloadEnt] = useEntitlements();

  const [conv, setConv] = useState<Conv | null>(null);
  const [other, setOther] = useState<PublicProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [showTr, setShowTr] = useState(profile?.translation_enabled ?? true);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [reporting, setReporting] = useState(false);
  const ids = useRef(new Set<string>());
  // '번역 중' 표시와 상대 현지 시각을 위한 시계 (렌더 중 Date.now() 호출 금지)
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);

  const upsert = useCallback((incoming: ChatMessage[]) => {
    setMessages((cur) => {
      const map = new Map(cur.map((m) => [m.id, m]));
      for (const m of incoming) map.set(m.id, { ...map.get(m.id), ...m });
      const list = [...map.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
      ids.current = new Set(list.map((m) => m.id));
      return list;
    });
  }, []);

  const markRead = useCallback(async () => {
    // 상대 메시지만 — 컬럼 권한이 read_at 만 허용
    await supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("conversation_id", id).neq("sender_id", me).is("read_at", null);
  }, [id, me]);

  // 초기 로드
  useEffect(() => {
    (async () => {
      const { data: c } = await supabase
        .from("conversations")
        .select("matches!inner(user_a, user_b, closed_at, matched_at)")
        .eq("id", id)
        .single();
      if (c) {
        const otherId = c.matches.user_a === me ? c.matches.user_b : c.matches.user_a;
        const [profiles, restricted] = await Promise.all([profilesByIds([otherId]), restrictedPartners()]);
        setConv({
          otherId,
          matchedAt: c.matches.matched_at,
          closed: !!c.matches.closed_at,
          restricted: restricted.has(otherId),
          restrictedName: restricted.get(otherId) ?? null,
        });
        setOther(profiles.get(otherId) ?? null);
      }
      const { data } = await supabase
        .from("messages")
        .select("id, sender_id, body, created_at, read_at, source_lang, safety_flags, message_translations(text, cultural_note, target_lang)")
        .eq("conversation_id", id)
        .order("created_at", { ascending: false })
        .limit(PAGE);
      upsert(
        (data ?? []).map((m) => {
          const tr = m.message_translations.find((x) => x.target_lang === myLang);
          return {
            id: m.id,
            sender_id: m.sender_id,
            body: m.body,
            created_at: m.created_at,
            read_at: m.read_at,
            source_lang: m.source_lang,
            safety_flags: m.safety_flags as SafetyFlag[],
            translation: tr ? { text: tr.text, cultural_note: tr.cultural_note } : undefined,
          };
        }),
      );
      await markRead();
    })();
  }, [id, me, myLang, upsert, markRead]);

  // 실시간 구독 (RLS 가 그대로 적용되어 내 대화방 행만 도착)
  useEffect(() => {
    const channel = supabase
      .channel(`chat:${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` }, (payload) => {
        const m = payload.new as ChatMessage & { conversation_id: string };
        if (!m?.id) return;
        upsert([
          { id: m.id, sender_id: m.sender_id, body: m.body, created_at: m.created_at, read_at: m.read_at, source_lang: m.source_lang, safety_flags: m.safety_flags ?? [] },
        ]);
        if (payload.eventType === "INSERT" && m.sender_id !== me) void markRead();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "message_translations", filter: `target_lang=eq.${myLang}` }, (payload) => {
        const tr = payload.new as { message_id: string; text: string; cultural_note: string | null };
        if (!ids.current.has(tr.message_id)) return;
        setMessages((cur) => cur.map((m) => (m.id === tr.message_id ? { ...m, translation: { text: tr.text, cultural_note: tr.cultural_note } } : m)));
        void reloadEnt(); // 무료 번역 사용량 갱신
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "matches" }, (payload) => {
        if ((payload.new as { closed_at: string | null }).closed_at) setConv((c) => (c ? { ...c, closed: true } : c));
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, me, myLang, upsert, markRead, reloadEnt]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setDraft("");
    const { data, error } = await supabase
      .from("messages")
      .insert({ conversation_id: id, sender_id: me, body, type: "text" })
      .select("id, sender_id, body, created_at, read_at, source_lang, safety_flags")
      .single();
    setSending(false);
    if (error) {
      setDraft(body);
      return Alert.alert(error.message);
    }
    upsert([{ ...data, safety_flags: data.safety_flags as SafetyFlag[] }]);
  }

  /** 신고(증거: 상대 메시지 최근 30건) + 차단을 한 번에 */
  async function reportAndBlock(reason: ReportReason): Promise<boolean> {
    if (!conv) return false;
    const evidence = messages.filter((m) => m.sender_id === conv.otherId).slice(0, 30).map((m) => m.id);
    const { error } = await supabase
      .from("reports")
      .insert({ reporter_id: me, target_id: conv.otherId, conversation_id: id, message_ids: evidence, reason });
    if (error) {
      Alert.alert(error.message);
      return false;
    }
    const { error: blockError } = await supabase.from("blocks").insert({ blocker_id: me, blocked_id: conv.otherId });
    if (blockError && blockError.code !== "23505") Alert.alert(blockError.message);
    setConv((c) => (c ? { ...c, closed: true } : c));
    return true;
  }

  const partner = { id: conv?.otherId ?? "", name: other?.nickname ?? conv?.restrictedName ?? "" };
  const quotaOut = !!ent && ent.daily_translations !== null && ent.translations_used_today >= ent.daily_translations;
  const quotaLine = !ent
    ? ""
    : ent.daily_translations === null
      ? t("chat.quotaUnlimited")
      : tf("chat.quotaFree", { used: Math.min(ent.translations_used_today, ent.daily_translations), limit: ent.daily_translations });
  const local = other ? localTimeIn(other.country, now) : null;
  const subtitle = other ? [countryName(other.country), local ? tf("chat.local", { time: local }) : null].filter(Boolean).join(" · ") : "";

  const pending = (m: ChatMessage) =>
    !quotaOut && !m.translation && m.source_lang !== myLang && now - new Date(m.created_at).getTime() < PENDING_MS;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <IconButton icon="back" label={t("chat.back")} variant="plain" onPress={() => (router.canGoBack() ? router.back() : router.replace("/chats"))} />
        <Avatar seed={partner.id || id} name={partner.name || "?"} size={40} />
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Text style={[type.h3, { fontSize: 16 }]} numberOfLines={1} accessibilityRole="header">
              {partner.name}
            </Text>
            <Icon name="verified" size={14} color={colors.verified} />
          </View>
          <Text style={type.small} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: showTr }}
          accessibilityLabel={t("chat.translated")}
          onPress={() => setShowTr((v) => !v)}
          hitSlop={6}
          style={[styles.trToggle, showTr ? styles.trOn : styles.trOff]}
        >
          <Icon name="translate" size={14} color={showTr ? colors.primary : colors.inkMuted} />
          <Text style={{ fontSize: 12, fontWeight: "700", color: showTr ? colors.primary : colors.inkMuted }}>
            {showTr ? t("chat.translateOn") : t("chat.translateOff")}
          </Text>
        </Pressable>
        <IconButton icon="more" label={t("chat.more")} variant="plain" onPress={() => setReporting(true)} disabled={!conv} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <FlatList
          inverted
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: space.md }}
          ListFooterComponent={
            conv ? (
              <View style={{ alignItems: "center", gap: space.md, marginBottom: space.sm }}>
                <View style={styles.matchedNote}>
                  <Icon name="heart" size={12} color={colors.primary} />
                  <Text style={{ fontSize: 12, color: colors.inkMuted }}>{tf("chat.matchedNote", { date: formatDate(conv.matchedAt) })}</Text>
                </View>
                {messages.length === 0 ? <Text style={[type.muted, { textAlign: "center", marginHorizontal: space.xl, lineHeight: 22 }]}>{t("chat.firstHint")}</Text> : null}
              </View>
            ) : undefined
          }
          renderItem={({ item }) => {
            const mine = item.sender_id === me;
            const flags = !mine && !dismissed.has(item.id) ? item.safety_flags : [];
            return (
              <View>
                <SafetyNotice
                  flags={flags}
                  onDismiss={() => setDismissed((d) => new Set(d).add(item.id))}
                  onReport={() => setReporting(true)}
                />
                <MessageBubble
                  message={item}
                  mine={mine}
                  partner={partner}
                  showTranslation={showTr}
                  translationPending={pending(item)}
                  showRead={!!ent?.read_receipts}
                  isOpener={!!conv && new Date(item.created_at) < new Date(conv.matchedAt)}
                />
              </View>
            );
          }}
        />

        {conv?.restricted ? (
          <View style={styles.restricted} accessibilityRole="alert">
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <Icon name="shieldAlert" size={18} color={colors.danger} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.danger }}>{t("chat.restrictedTitle")}</Text>
                <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink }}>{t("chat.restrictedBody")}</Text>
                <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink }}>{t("chat.restrictedSafety")}</Text>
              </View>
            </View>
            {!conv.closed ? (
              <Button label={t("chat.report")} variant="danger" size="sm" onPress={() => setReporting(true)} style={{ alignSelf: "flex-end" }} />
            ) : null}
          </View>
        ) : conv?.closed ? (
          <Text style={[type.muted, { textAlign: "center", padding: space.lg }]}>{t("chat.closed")}</Text>
        ) : (
          <View style={styles.composer}>
            {quotaOut ? <Text style={styles.quotaOut}>{t("chat.quota")}</Text> : null}
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.sm }}>
              <TextInput
                accessibilityLabel={t("chat.placeholder")}
                style={styles.input}
                value={draft}
                onChangeText={setDraft}
                placeholder={t("chat.placeholder")}
                placeholderTextColor={colors.inkMuted}
                multiline
                maxLength={2000}
              />
              <IconButton icon="arrowUp" label={t("chat.send")} variant="primary" onPress={send} disabled={!draft.trim() || sending} />
            </View>
            {quotaLine ? <Text style={[type.small, { fontSize: 11, textAlign: "center" }]}>{quotaLine}</Text> : null}
          </View>
        )}
      </KeyboardAvoidingView>

      <ReportSheet visible={reporting} name={partner.name} onClose={() => setReporting(false)} onSubmit={reportAndBlock} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingLeft: space.xs,
    paddingRight: space.sm,
    paddingVertical: space.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  trToggle: { height: 34, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, borderRadius: radius.pill },
  trOn: { backgroundColor: colors.primaryTint },
  trOff: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  matchedNote: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.sand },
  composer: { gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.sm, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: space.lg,
    paddingTop: 11,
    paddingBottom: 11,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cream,
    fontSize: 15,
    color: colors.ink,
  },
  restricted: { gap: space.sm, margin: space.md, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface },
  quotaOut: { fontSize: 12, lineHeight: 17, color: colors.noteInk, backgroundColor: colors.accentTint, padding: space.sm, borderRadius: radius.sm, overflow: "hidden" },
});
