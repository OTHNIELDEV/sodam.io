import { SAFETY_WARNINGS, type SafetyFlag } from "@sodam/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui";
import { formatTime, locale, t } from "@/lib/i18n";
import { colors, radius, space } from "@/lib/theme";

export type ChatMessage = {
  id: string;
  sender_id: string;
  body: string | null;
  created_at: string;
  read_at?: string | null;
  source_lang?: string | null;
  safety_flags: SafetyFlag[];
  translation?: { text: string; cultural_note: string | null };
  /** 내가 보낸 메시지가 아직 서버에 저장되지 않음 (낙관적 표시). 저장되면 사라진다 */
  status?: "sending" | "failed";
};

type Props = {
  message: ChatMessage;
  mine: boolean;
  partner: { id: string; name: string };
  /** 대화방 헤더의 번역 토글 */
  showTranslation: boolean;
  /** 번역이 아직 도착하지 않았고, 곧 도착할 것으로 보이는 경우 */
  translationPending: boolean;
  /** Plus 이상 + 상대가 읽음 */
  showRead: boolean;
  /** 매칭 시각보다 앞선 메시지 = 좋아요와 함께 보낸 인사 메시지 */
  isOpener: boolean;
  /** 전송 실패한 내 메시지 다시 보내기 · 지우기 */
  onRetry?: () => void;
  onDiscard?: () => void;
};

/**
 * 말풍선 (디자인 캔버스 '③ 대화방').
 * 받은 메시지: 원문 → 점선 → 내 언어 번역 → 문화 노트. 원문을 먼저 두어 언어 교환에 쓰기 좋게 한다.
 * 보낸 메시지: 원문만 — 상대가 읽을 번역은 상대 기기에서 보인다.
 */
export function MessageBubble({ message, mine, partner, showTranslation, translationPending, showRead, isOpener, onRetry, onDiscard }: Props) {
  const time = formatTime(message.created_at);
  const tr = message.translation;

  if (mine) {
    return (
      <View style={styles.mineWrap}>
        {isOpener ? <Text style={styles.openerTag}>{t("chat.openerTag")}</Text> : null}
        <View style={[styles.bubble, styles.mine, message.status === "sending" && { opacity: 0.7 }, message.status === "failed" && styles.mineFailed]}>
          <Text style={[styles.text, { color: "#FFFFFF" }]}>{message.body}</Text>
        </View>
        {message.status === "failed" ? (
          <View style={styles.failedRow} accessibilityRole="alert">
            <Icon name="alert" size={13} color={colors.danger} />
            <Text style={[styles.meta, { color: colors.danger }]}>{t("chat.failed")}</Text>
            <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
              <Text style={styles.failedAction}>{t("chat.retry")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onDiscard} hitSlop={8}>
              <Text style={[styles.failedAction, { color: colors.inkMuted }]}>{t("chat.discard")}</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={[styles.meta, { paddingRight: 4 }]}>
            {message.status === "sending" ? t("chat.sending") : showRead && message.read_at ? `${t("chat.read")} · ${time}` : time}
          </Text>
        )}
      </View>
    );
  }

  return (
    <View style={styles.theirsWrap}>
      <Avatar seed={partner.id} name={partner.name} size={28} />
      <View style={{ flexShrink: 1, gap: 4 }}>
        {isOpener ? <Text style={styles.openerTag}>{t("chat.openerTag")}</Text> : null}
        <View style={[styles.bubble, styles.theirs]}>
          <Text style={styles.text}>{message.body}</Text>
          {showTranslation && (tr || translationPending) ? (
            <View style={styles.translation}>
              <View style={styles.trLabel}>
                <Icon name="translate" size={12} color={colors.primary} />
                <Text style={styles.trLabelText}>{t("chat.translated")}</Text>
              </View>
              {tr ? (
                <Text style={styles.trText}>{tr.text}</Text>
              ) : (
                <Text style={[styles.trText, { color: colors.inkMuted, fontStyle: "italic" }]}>{t("chat.translating")}</Text>
              )}
            </View>
          ) : null}
        </View>
        {showTranslation && tr?.cultural_note ? (
          <View style={styles.note}>
            <Icon name="bulb" size={14} color={colors.accentInk} />
            <Text style={styles.noteText}>
              <Text style={{ fontWeight: "700" }}>{t("chat.note")}</Text> · {tr.cultural_note}
            </Text>
          </View>
        ) : null}
        <Text style={[styles.meta, { paddingLeft: 4 }]}>{time}</Text>
      </View>
    </View>
  );
}

/**
 * 송금·외부 메신저·성적 강요 감지 시 '받는 사람'에게만 보이는 경고.
 * 해당 메시지 바로 위에 붙고, 확인하면 이 기기에서 접힌다.
 */
export function SafetyNotice({ flags, onDismiss, onReport }: { flags: SafetyFlag[]; onDismiss: () => void; onReport: () => void }) {
  if (flags.length === 0) return null;
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Icon name="shieldAlert" size={18} color={colors.danger} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontSize: 13, fontWeight: "700", color: colors.danger }}>{t("safety.title")}</Text>
          {flags.map((f) => (
            <Text key={f} style={{ fontSize: 13, lineHeight: 19, color: colors.ink }}>
              {SAFETY_WARNINGS[f][locale]}
            </Text>
          ))}
          <Text style={{ fontSize: 11, color: colors.inkMuted }}>{t("safety.onlyYou")}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: space.sm }}>
        <Button label={t("safety.ok")} variant="ghost" size="sm" onPress={onDismiss} />
        <Button label={t("chat.report")} variant="danger" size="sm" onPress={onReport} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mineWrap: { alignSelf: "flex-end", alignItems: "flex-end", maxWidth: "80%", gap: 4, marginVertical: 5 },
  theirsWrap: { flexDirection: "row", alignItems: "flex-start", gap: space.sm, maxWidth: "86%", marginVertical: 5 },
  bubble: { paddingHorizontal: 13, paddingVertical: 10, borderRadius: 18 },
  mine: { backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  mineFailed: { backgroundColor: colors.inkMuted },
  failedRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 4 },
  failedAction: { fontSize: 12, fontWeight: "700", color: colors.primary },
  theirs: { backgroundColor: colors.bubbleTheirs, borderBottomLeftRadius: 6, gap: space.sm },
  text: { fontSize: 15, lineHeight: 22, color: colors.ink },
  translation: { gap: 3, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.dashed },
  trLabel: { flexDirection: "row", alignItems: "center", gap: 4 },
  trLabelText: { fontSize: 11, fontWeight: "700", color: colors.primary },
  trText: { fontSize: 14, lineHeight: 21, color: colors.primary },
  note: { flexDirection: "row", gap: 6, paddingHorizontal: 10, paddingVertical: space.sm, borderRadius: 12, backgroundColor: colors.accentTint },
  noteText: { flex: 1, fontSize: 12, lineHeight: 18, color: colors.noteInk },
  meta: { fontSize: 11, color: colors.inkMuted },
  openerTag: { fontSize: 11, fontWeight: "700", color: colors.accentInk },
  banner: {
    gap: space.sm,
    padding: space.md,
    paddingHorizontal: 14,
    marginVertical: 6,
    borderRadius: radius.md,
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.warningLine,
  },
});
