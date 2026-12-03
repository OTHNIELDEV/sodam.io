import { SAFETY_WARNINGS, type SafetyFlag } from "@sodam/shared";
import { StyleSheet, Text, View } from "react-native";
import { locale, t } from "@/lib/i18n";
import { colors, radius, space } from "@/lib/theme";

export type ChatMessage = {
  id: string;
  sender_id: string;
  body: string | null;
  created_at: string;
  safety_flags: SafetyFlag[];
  translation?: { text: string; cultural_note: string | null };
};

/**
 * 말풍선: 받은 메시지는 번역문을 크게, 원문을 아래에 작게 (제안서 5장 '원문·번역문 동시 표시').
 * 내가 보낸 메시지는 원문만 — 상대가 무엇을 읽는지는 상대 기기에서 번역된다.
 */
export function MessageBubble({ message, mine }: { message: ChatMessage; mine: boolean }) {
  const translated = !mine && message.translation;
  return (
    <View style={[styles.row, mine ? styles.right : styles.left]}>
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        <Text style={[styles.text, mine && { color: colors.cream }]}>
          {translated ? message.translation!.text : message.body}
        </Text>
        {translated ? (
          <Text style={styles.original}>
            {t("chat.original")} · {message.body}
          </Text>
        ) : null}
        {translated && message.translation!.cultural_note ? (
          <Text style={styles.note}>💡 {message.translation!.cultural_note}</Text>
        ) : null}
      </View>
    </View>
  );
}

/** 송금·외부 메신저·성적 강요 감지 시 수신자에게만 보이는 경고 */
export function SafetyBanner({ flags }: { flags: SafetyFlag[] }) {
  if (flags.length === 0) return null;
  return (
    <View style={styles.banner} accessibilityRole="alert">
      {flags.map((f) => (
        <Text key={f} style={styles.bannerText}>
          ⚠️ {SAFETY_WARNINGS[f][locale]}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginVertical: 4, flexDirection: "row" },
  left: { justifyContent: "flex-start" },
  right: { justifyContent: "flex-end" },
  bubble: { maxWidth: "82%", paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.lg },
  mine: { backgroundColor: colors.primary, borderTopRightRadius: 6 },
  theirs: { backgroundColor: colors.surface, borderTopLeftRadius: 6, borderWidth: 1, borderColor: colors.line },
  text: { fontSize: 16, lineHeight: 22, color: colors.ink },
  original: { marginTop: 6, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, fontSize: 12, color: colors.inkMuted },
  note: { marginTop: 6, fontSize: 12, color: colors.ink, backgroundColor: "#FDEBDC", padding: 6, borderRadius: 8, overflow: "hidden" },
  banner: { backgroundColor: colors.warningBg, borderRadius: radius.md, padding: space.md, marginVertical: space.sm, gap: 4 },
  bannerText: { fontSize: 13, lineHeight: 19, color: colors.ink },
});
