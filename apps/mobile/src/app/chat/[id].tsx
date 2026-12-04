import type { ReportReason, SafetyFlag } from "@sodam/shared";
import { FlashList } from "@shopify/flash-list";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, Text, TextInput, View, type ScrollViewProps } from "react-native";
import { KeyboardGestureArea, KeyboardStickyView, type KeyboardChatScrollViewRef } from "react-native-keyboard-controller";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/avatar";
import { ChatScrollView } from "@/components/chat-scroll-view";
import { Icon } from "@/components/icon";
import { MessageBubble, SafetyNotice, type ChatMessage } from "@/components/message-bubble";
import type { PublicProfile } from "@/components/profile-card";
import { ReportSheet } from "@/components/sheets";
import { IconButton } from "@/components/ui";
import { countryName, formatDate, localTimeIn, t, tf } from "@/lib/i18n";
import { profilesByIds, useEntitlements } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

const PAGE = 50;
/** 번역이 이 시간 안에 오지 않으면 '번역 중' 표시를 거둔다 (한도 초과·같은 언어 등) */
const PENDING_MS = 30_000;

type Conv = { otherId: string; matchedAt: string; closed: boolean };

const MESSAGE_COLUMNS = "id, sender_id, body, created_at, read_at, source_lang, safety_flags, message_translations(text, cultural_note, target_lang)";
const INPUT_ID = "chat-input";

type MessageRow = {
  id: string;
  sender_id: string;
  body: string | null;
  created_at: string;
  read_at: string | null;
  source_lang: string | null;
  safety_flags: string[];
  message_translations?: { text: string; cultural_note: string | null; target_lang: string }[];
};

/** 서버 행 → 말풍선. status 를 undefined 로 명시해 같은 id 의 '보내는 중' 표시를 지운다 */
function toMessage(m: MessageRow, lang: string): ChatMessage {
  const tr = m.message_translations?.find((x) => x.target_lang === lang);
  return {
    id: m.id,
    sender_id: m.sender_id,
    body: m.body,
    created_at: m.created_at,
    read_at: m.read_at,
    source_lang: m.source_lang,
    safety_flags: (m.safety_flags ?? []) as SafetyFlag[],
    ...(tr ? { translation: { text: tr.text, cultural_note: tr.cultural_note } } : {}),
    status: undefined,
  };
}

/** 오래된 → 최신 순. 서버에 아직 없는 내 메시지는 기기 시계와 상관없이 항상 맨 아래 */
function byTime(a: ChatMessage, b: ChatMessage) {
  const pa = a.status ? 1 : 0;
  const pb = b.status ? 1 : 0;
  return pa !== pb ? pa - pb : a.created_at.localeCompare(b.created_at);
}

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
  const [hasOlder, setHasOlder] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState("");
  const [composerHeight, setComposerHeight] = useState(64);
  const [showTr, setShowTr] = useState(profile?.translation_enabled ?? true);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [reporting, setReporting] = useState(false);
  const ids = useRef(new Set<string>());
  const scrollRef = useRef<KeyboardChatScrollViewRef | null>(null);
  const scrollToEndAfterRender = useRef(false);
  // '새 메시지 ↓' — 목록 끝(최신)이 안 보이는 동안 받은 상대 메시지 수
  const [showJump, setShowJump] = useState(false);
  const [unseen, setUnseen] = useState(0);
  const atEnd = useRef(true);
  const jumpTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const insets = useSafeAreaInsets();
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
      const list = [...map.values()].sort(byTime);
      ids.current = new Set(list.map((m) => m.id));
      return list;
    });
  }, []);

  const markRead = useCallback(async () => {
    // 상대 메시지만 — 컬럼 권한이 read_at 만 허용
    await supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("conversation_id", id).neq("sender_id", me).is("read_at", null);
  }, [id, me]);

  // 대화방 정보 (상대 · 매칭 시각 · 종료 여부)
  useEffect(() => {
    (async () => {
      const { data: c } = await supabase
        .from("conversations")
        .select("matches!inner(user_a, user_b, closed_at, matched_at)")
        .eq("id", id)
        .single();
      if (!c) return;
      const otherId = c.matches.user_a === me ? c.matches.user_b : c.matches.user_a;
      setConv({ otherId, matchedAt: c.matches.matched_at, closed: !!c.matches.closed_at });
      const profiles = await profilesByIds([otherId]);
      setOther(profiles.get(otherId) ?? null);
    })();
  }, [id, me]);

  /**
   * 최근 메시지 한 페이지를 받아 합친다. 처음 열 때와 앱이 다시 앞으로 올 때 모두 쓴다.
   * 백그라운드에서는 Realtime 소켓이 끊길 수 있어, 그 사이 온 메시지·번역·읽음 표시를 여기서 메운다.
   */
  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("conversation_id", id)
      .order("created_at", { ascending: false })
      .limit(PAGE);
    if (!data) return;
    if (ids.current.size === 0 && data.length < PAGE) setHasOlder(false);
    upsert(data.map((m) => toMessage(m, myLang)));
    await markRead();
  }, [id, myLang, upsert, markRead]);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  /** 위로 스크롤하면 이전 메시지를 이어서 불러온다. 위치 유지는 FlashList 가 맡는다 */
  async function loadOlder() {
    const oldest = messages.find((m) => !m.status);
    if (!oldest || !hasOlder || loadingOlder) return;
    setLoadingOlder(true);
    const { data } = await supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("conversation_id", id)
      .lt("created_at", oldest.created_at)
      .order("created_at", { ascending: false })
      .limit(PAGE);
    setLoadingOlder(false);
    if (!data) return;
    if (data.length < PAGE) setHasOlder(false);
    upsert(data.map((m) => toMessage(m, myLang)));
  }

  // 실시간 구독 (RLS 가 그대로 적용되어 내 대화방 행만 도착)
  useEffect(() => {
    const channel = supabase
      .channel(`chat:${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` }, (payload) => {
        const m = payload.new as ChatMessage & { conversation_id: string };
        if (!m?.id) return;
        upsert([
          { id: m.id, sender_id: m.sender_id, body: m.body, created_at: m.created_at, read_at: m.read_at, source_lang: m.source_lang, safety_flags: m.safety_flags ?? [], status: undefined },
        ]);
        if (payload.eventType === "INSERT" && m.sender_id !== me) {
          void markRead();
          if (!atEnd.current) setUnseen((n) => n + 1);
        }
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

  /**
   * 목록 끝이 보이는지 (키보드 라이브러리가 UI 스레드에서 판정, 끝에서 20px 이내).
   * 처음 열 때·말풍선이 커지는 순간처럼 잠깐 벗어나는 경우에 버튼이 깜빡이지 않도록 0.4초 뒤에 띄운다.
   */
  const onEndVisible = useCallback((visible: boolean) => {
    atEnd.current = visible;
    clearTimeout(jumpTimer.current);
    if (visible) {
      setShowJump(false);
      setUnseen(0);
    } else {
      jumpTimer.current = setTimeout(() => setShowJump(true), 400);
    }
  }, []);
  useEffect(() => () => clearTimeout(jumpTimer.current), []);

  function jumpToLatest() {
    scrollRef.current?.scrollToEnd({ animated: true });
  }

  // 내가 보낸 직후에는 위로 스크롤해 있었더라도 맨 아래로 (새 말풍선이 그려진 다음 프레임에)
  useEffect(() => {
    if (!scrollToEndAfterRender.current) return;
    scrollToEndAfterRender.current = false;
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }, [messages]);

  /**
   * 낙관적 전송: 기기에서 만든 id 로 말풍선을 바로 그리고, 저장은 뒤에서 한다.
   * 같은 id 로 다시 보내면 중복 저장 대신 기본키 충돌(23505)이 나므로 재시도해도 메시지가 두 번 생기지 않는다.
   */
  async function deliver(message: ChatMessage) {
    const { data, error } = await supabase
      .from("messages")
      .insert({ id: message.id, conversation_id: id, sender_id: me, body: message.body, type: "text" })
      .select(MESSAGE_COLUMNS)
      .single();
    if (data) return upsert([toMessage(data, myLang)]);
    if (error?.code === "23505") {
      // 앞선 시도가 저장은 됐는데 응답만 못 받은 경우
      const { data: saved } = await supabase.from("messages").select(MESSAGE_COLUMNS).eq("id", message.id).single();
      if (saved) return upsert([toMessage(saved, myLang)]);
    }
    setMessages((cur) => cur.map((m) => (m.id === message.id && m.status ? { ...m, status: "failed" } : m)));
  }

  function send() {
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    const message: ChatMessage = {
      id: randomUUID(),
      sender_id: me,
      body,
      created_at: new Date().toISOString(),
      read_at: null,
      source_lang: null,
      safety_flags: [],
      status: "sending",
    };
    scrollToEndAfterRender.current = true;
    upsert([message]);
    void deliver(message);
  }

  function retry(message: ChatMessage) {
    setMessages((cur) => cur.map((m) => (m.id === message.id ? { ...m, status: "sending" } : m)));
    void deliver(message);
  }

  function discard(message: ChatMessage) {
    setMessages((cur) => cur.filter((m) => m.id !== message.id));
    ids.current.delete(message.id);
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

  const partner = { id: conv?.otherId ?? "", name: other?.nickname ?? "" };
  const quotaOut = !!ent && ent.daily_translations !== null && ent.translations_used_today >= ent.daily_translations;
  const quotaLine = !ent
    ? ""
    : ent.daily_translations === null
      ? t("chat.quotaUnlimited")
      : tf("chat.quotaFree", { used: Math.min(ent.translations_used_today, ent.daily_translations), limit: ent.daily_translations });
  const local = other ? localTimeIn(other.country, now) : null;
  const subtitle = other ? [countryName(other.country), local ? tf("chat.local", { time: local }) : null].filter(Boolean).join(" · ") : "";

  const renderScroll = useCallback(
    (props: ScrollViewProps) => <ChatScrollView {...props} bottomOffset={insets.bottom} scrollRef={scrollRef} onEndVisible={onEndVisible} />,
    [insets.bottom, onEndVisible],
  );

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

      <KeyboardGestureArea style={{ flex: 1 }} interpolator="ios" offset={composerHeight} textInputNativeID={INPUT_ID}>
        <FlashList
          data={messages}
          keyExtractor={(m) => m.id}
          extraData={{ showTr, dismissed, now, ent, conv }}
          // 최신 메시지가 아래에서 시작 · 이전 메시지를 위에 붙여도 보던 자리 유지 ·
          // 아래 근처에 있으면 새 메시지나 늦게 도착한 번역으로 말풍선이 커질 때 따라 내려간다
          maintainVisibleContentPosition={{ startRenderingFromBottom: true, autoscrollToBottomThreshold: 0.2 }}
          onStartReached={loadOlder}
          onStartReachedThreshold={0.5}
          renderScrollComponent={renderScroll}
          contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: space.md }}
          ListHeaderComponent={
            loadingOlder ? (
              <ActivityIndicator color={colors.inkMuted} style={{ marginVertical: space.md }} />
            ) : conv && !hasOlder ? (
              <View style={{ alignItems: "center", gap: space.md, marginBottom: space.sm }}>
                <View style={styles.matchedNote}>
                  <Icon name="heart" size={12} color={colors.primary} />
                  <Text style={{ fontSize: 12, color: colors.inkMuted }}>{tf("chat.matchedNote", { date: formatDate(conv.matchedAt) })}</Text>
                </View>
                {messages.length === 0 ? <Text style={[type.muted, { textAlign: "center", marginHorizontal: space.xl, lineHeight: 22 }]}>{t("chat.firstHint")}</Text> : null}
              </View>
            ) : null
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
                  onRetry={() => retry(item)}
                  onDiscard={() => discard(item)}
                />
              </View>
            );
          }}
        />

        {/* 입력창 바로 위 오른쪽. 입력창과 같이 키보드를 따라 움직인다 */}
        {showJump ? (
          <KeyboardStickyView offset={{ opened: insets.bottom }} pointerEvents="box-none" style={[styles.jumpWrap, { bottom: composerHeight + space.sm }]}>
            <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={unseen > 0 ? `${tf("chat.newMessages", { n: unseen })} · ${t("chat.jumpLatest")}` : t("chat.jumpLatest")}
                onPress={jumpToLatest}
                hitSlop={6}
                style={({ pressed }) => [styles.jump, unseen > 0 && styles.jumpNew, pressed && { opacity: 0.85 }]}
              >
                {unseen > 0 ? <Text style={styles.jumpText}>{tf("chat.newMessages", { n: unseen > 99 ? "99+" : unseen })}</Text> : null}
                <Icon name="arrowDown" size={16} color={unseen > 0 ? "#FFFFFF" : colors.ink} />
              </Pressable>
            </Animated.View>
          </KeyboardStickyView>
        ) : null}

        {/* 입력창은 키보드에 붙어 같은 프레임으로 움직인다. 열렸을 때는 하단 안전 영역만큼 덜 올라간다 */}
        <KeyboardStickyView offset={{ opened: insets.bottom }} onLayout={(e) => setComposerHeight(e.nativeEvent.layout.height)}>
          {conv?.closed ? (
            <Text style={[type.muted, styles.closed]}>{t("chat.closed")}</Text>
          ) : (
            <View style={styles.composer}>
              {quotaOut ? <Text style={styles.quotaOut}>{t("chat.quota")}</Text> : null}
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.sm }}>
                <TextInput
                  nativeID={INPUT_ID}
                  accessibilityLabel={t("chat.placeholder")}
                  style={styles.input}
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={t("chat.placeholder")}
                  placeholderTextColor={colors.inkMuted}
                  multiline
                  maxLength={2000}
                />
                <IconButton icon="arrowUp" label={t("chat.send")} variant="primary" onPress={send} disabled={!draft.trim()} />
              </View>
              {quotaLine ? <Text style={[type.small, { fontSize: 11, textAlign: "center" }]}>{quotaLine}</Text> : null}
            </View>
          )}
        </KeyboardStickyView>
      </KeyboardGestureArea>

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
  jumpWrap: { position: "absolute", right: 14 },
  jump: {
    minWidth: 40,
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    boxShadow: "0 2px 8px rgba(28, 28, 28, 0.14)",
  },
  jumpNew: { backgroundColor: colors.primary, borderColor: colors.primary },
  jumpText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  closed: { textAlign: "center", padding: space.lg, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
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
  quotaOut: { fontSize: 12, lineHeight: 17, color: colors.noteInk, backgroundColor: colors.accentTint, padding: space.sm, borderRadius: radius.sm, overflow: "hidden" },
});
