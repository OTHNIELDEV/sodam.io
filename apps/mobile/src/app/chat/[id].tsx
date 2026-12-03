import { REPORT_REASONS, type ReportReason, type SafetyFlag } from "@sodam/shared";
import { Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActionSheetIOS, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MessageBubble, SafetyBanner, type ChatMessage } from "@/components/message-bubble";
import { t } from "@/lib/i18n";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

const PAGE = 50;

/**
 * 대화방 — 제안서 7장 '메시지 전송 흐름'
 *  1. messages INSERT (RLS: 참여자·매치 유지·차단 없음)
 *  2. Realtime 이 상대에게 원문 즉시 전달
 *  3~4. translate-message 함수가 번역을 저장하면 message_translations 변경이 Realtime 으로 도착 → 말풍선 아래 표시
 *  5. 안전 플래그가 붙으면 수신자 화면에 경고 배너
 */
export default function ChatRoom() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { session, profile } = useAccount();
  const me = session!.user.id;
  const myLang = profile?.languages[0] ?? "ko";

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [closed, setClosed] = useState(false);
  const [otherId, setOtherId] = useState<string | null>(null);
  const ids = useRef(new Set<string>());

  const upsert = useCallback((incoming: ChatMessage[]) => {
    setMessages((cur) => {
      const map = new Map(cur.map((m) => [m.id, m]));
      for (const m of incoming) map.set(m.id, { ...map.get(m.id), ...m });
      const list = [...map.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
      ids.current = new Set(list.map((m) => m.id));
      return list;
    });
  }, []);

  // 초기 로드
  useEffect(() => {
    (async () => {
      const { data: conv } = await supabase
        .from("conversations")
        .select("matches!inner(user_a, user_b, closed_at)")
        .eq("id", id)
        .single();
      if (conv) {
        setClosed(!!conv.matches.closed_at);
        setOtherId(conv.matches.user_a === me ? conv.matches.user_b : conv.matches.user_a);
      }
      const { data } = await supabase
        .from("messages")
        .select("id, sender_id, body, created_at, safety_flags, message_translations(text, cultural_note, target_lang)")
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
            safety_flags: m.safety_flags as SafetyFlag[],
            translation: tr ? { text: tr.text, cultural_note: tr.cultural_note } : undefined,
          };
        }),
      );
      // 읽음 표시 (상대 메시지만 — 컬럼 권한이 read_at 만 허용)
      await supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("conversation_id", id).neq("sender_id", me).is("read_at", null);
    })();
  }, [id, me, myLang, upsert]);

  // 실시간 구독 (RLS 가 그대로 적용되어 내 대화방 행만 도착)
  useEffect(() => {
    const channel = supabase
      .channel(`chat:${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` }, (payload) => {
        const m = payload.new as ChatMessage & { conversation_id: string };
        if (m?.id) upsert([{ id: m.id, sender_id: m.sender_id, body: m.body, created_at: m.created_at, safety_flags: m.safety_flags ?? [] }]);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "message_translations", filter: `target_lang=eq.${myLang}` }, (payload) => {
        const tr = payload.new as { message_id: string; text: string; cultural_note: string | null };
        if (!ids.current.has(tr.message_id)) return;
        setMessages((cur) => cur.map((m) => (m.id === tr.message_id ? { ...m, translation: { text: tr.text, cultural_note: tr.cultural_note } } : m)));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "matches" }, (payload) => {
        if ((payload.new as { closed_at: string | null }).closed_at) setClosed(true);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, myLang, upsert]);

  async function send() {
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    const { data, error } = await supabase
      .from("messages")
      .insert({ conversation_id: id, sender_id: me, body, type: "text" })
      .select("id, sender_id, body, created_at, safety_flags")
      .single();
    if (error) {
      setDraft(body);
      return Alert.alert(error.message);
    }
    upsert([{ ...data, safety_flags: data.safety_flags as SafetyFlag[] }]);
  }

  async function report(reason: ReportReason) {
    if (!otherId) return;
    const evidence = messages.filter((m) => m.sender_id === otherId).slice(0, 30).map((m) => m.id);
    const { error } = await supabase
      .from("reports")
      .insert({ reporter_id: me, target_id: otherId, conversation_id: id, message_ids: evidence, reason });
    Alert.alert(error ? error.message : t("chat.reported"));
  }

  function openReport() {
    const options = [...REPORT_REASONS];
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions({ options: [...options, "Cancel"], cancelButtonIndex: options.length }, (i) => {
        if (i < options.length) report(options[i]);
      });
    } else {
      Alert.alert(t("chat.report"), undefined, [
        ...(["scam", "sexual", "harassment"] as const).map((r) => ({ text: r, onPress: () => report(r) })),
        { text: "other", onPress: () => report("other") },
      ]);
    }
  }

  async function block() {
    if (!otherId) return;
    const { error } = await supabase.from("blocks").insert({ blocker_id: me, blocked_id: otherId });
    if (error) return Alert.alert(error.message);
    setClosed(true);
  }

  // 상대 메시지에 붙은 안전 플래그 → 최신 것 기준 배너
  const warnings = useMemo(() => {
    const flags = new Set<SafetyFlag>();
    for (const m of messages.slice(0, 20)) if (m.sender_id !== me) m.safety_flags.forEach((f) => flags.add(f));
    return [...flags];
  }, [messages, me]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.cream }} edges={["bottom"]}>
      <Stack.Screen
        options={{
          title: name || "",
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: space.lg }}>
              <Pressable onPress={openReport} hitSlop={8}>
                <Text style={{ color: colors.danger }}>{t("chat.report")}</Text>
              </Pressable>
              <Pressable onPress={block} hitSlop={8}>
                <Text style={{ color: colors.inkMuted }}>{t("chat.block")}</Text>
              </Pressable>
            </View>
          ),
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
        <View style={{ paddingHorizontal: space.lg }}>
          <SafetyBanner flags={warnings} />
        </View>
        <FlatList
          inverted
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.lg }}
          renderItem={({ item }) => <MessageBubble message={item} mine={item.sender_id === me} />}
        />
        {closed ? (
          <Text style={[type.muted, { textAlign: "center", padding: space.lg }]}>{t("chat.closed")}</Text>
        ) : (
          <View style={styles.composer}>
            <TextInput style={styles.input} value={draft} onChangeText={setDraft} placeholder={t("chat.placeholder")} multiline maxLength={2000} />
            <Pressable onPress={send} style={styles.send} accessibilityRole="button">
              <Text style={{ color: colors.cream, fontWeight: "600" }}>{t("chat.send")}</Text>
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  composer: { flexDirection: "row", alignItems: "flex-end", gap: space.sm, padding: space.md, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface },
  input: { flex: 1, maxHeight: 120, backgroundColor: colors.cream, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 10, fontSize: 16 },
  send: { backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: 11 },
});
