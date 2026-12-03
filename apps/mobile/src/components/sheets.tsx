import { REPORT_REASONS, type ReportReason } from "@sodam/shared";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { Button, Sheet } from "@/components/ui";
import { t, tf, type StringKey } from "@/lib/i18n";
import { colors, radius, space, type } from "@/lib/theme";

/** 좋아요 + 인사 메시지 (수락 전 첫 메시지 1통, 인사 메시지권 1개 차감 — consume_opener 트리거) */
export function OpenerSheet({
  visible,
  balance,
  onClose,
  onSend,
}: {
  visible: boolean;
  balance: number | null;
  onClose: () => void;
  onSend: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const empty = balance !== null && balance < 1;
  return (
    <Sheet visible={visible} onClose={onClose} title={t("opener.title")}>
      <Text style={type.h2}>{t("opener.title")}</Text>
      <Text style={[type.muted, { lineHeight: 22 }]}>{t("opener.desc")}</Text>
      <View style={{ gap: 6 }}>
        <Text style={[type.label, { fontSize: 12 }]} nativeID="opener-label">
          {t("opener.field")}
        </Text>
        <TextInput
          accessibilityLabelledBy="opener-label"
          value={text}
          onChangeText={setText}
          multiline
          maxLength={300}
          style={styles.textarea}
          placeholderTextColor={colors.inkMuted}
        />
      </View>
      <View style={styles.infoBox}>
        <Icon name="translate" size={15} color={colors.primary} />
        <Text style={{ flex: 1, fontSize: 13, lineHeight: 19, color: colors.primary }}>{t("opener.after")}</Text>
      </View>
      {balance !== null ? <Text style={type.small}>{empty ? t("opener.none") : tf("opener.balance", { n: balance })}</Text> : null}
      <View style={{ flexDirection: "row", gap: space.sm + 2 }}>
        <Button label={t("common.cancel")} variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button
          label={t("opener.send")}
          variant="primary"
          loading={busy}
          disabled={!text.trim() || empty}
          onPress={async () => {
            setBusy(true);
            await onSend(text.trim());
            setBusy(false);
            setText("");
          }}
          style={{ flex: 2 }}
        />
      </View>
    </Sheet>
  );
}

/** 신고 사유 선택 → 신고(증거 보존) + 차단을 한 번에 */
export function ReportSheet({
  visible,
  name,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  name: string;
  onClose: () => void;
  onSubmit: (reason: ReportReason) => Promise<boolean>;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const close = () => {
    setReason(null);
    setDone(false);
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={close} title={tf("report.title", { name })}>
      {done ? (
        <>
          <View style={{ alignItems: "center", gap: space.sm + 2, paddingVertical: space.md }}>
            <Icon name="verified" size={40} color={colors.verified} />
            <Text style={type.h2}>{t("report.done")}</Text>
            <Text style={[type.muted, { textAlign: "center", lineHeight: 22 }]}>{t("report.doneSub")}</Text>
          </View>
          <Button label={t("common.close")} variant="primary" onPress={close} />
        </>
      ) : (
        <>
          <Text style={type.h2}>{tf("report.title", { name })}</Text>
          <Text style={[type.muted, { fontSize: 13, lineHeight: 20 }]}>{t("report.desc")}</Text>
          <View style={{ gap: 6 }} accessibilityRole="radiogroup">
            {REPORT_REASONS.map((r) => {
              const on = reason === r;
              return (
                <Pressable
                  key={r}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setReason(r)}
                  style={[styles.reason, on && styles.reasonOn]}
                >
                  <Text style={{ fontSize: 14, color: colors.ink }}>{t(`report.${r}` as StringKey)}</Text>
                  {on ? <Icon name="check" size={16} color={colors.danger} /> : null}
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: "row", gap: space.sm + 2 }}>
            <Button label={t("common.cancel")} variant="ghost" onPress={close} style={{ flex: 1 }} />
            <Button
              label={t("report.submit")}
              variant="danger"
              disabled={!reason}
              loading={busy}
              onPress={async () => {
                if (!reason) return;
                setBusy(true);
                const ok = await onSubmit(reason);
                setBusy(false);
                if (ok) setDone(true);
              }}
              style={{ flex: 2 }}
            />
          </View>
        </>
      )}
    </Sheet>
  );
}

/** 서로 좋아요가 된 순간의 전체 화면 */
export function MatchModal({
  visible,
  me,
  partner,
  onStart,
  onClose,
}: {
  visible: boolean;
  me: { id: string; name: string };
  partner: { id: string; name: string } | null;
  onStart: () => void;
  onClose: () => void;
}) {
  if (!partner) return null;
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.match} accessibilityViewIsModal>
        <View style={{ flexDirection: "row" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.ring}>
            <Avatar seed={me.id} name={me.name} size={92} />
          </View>
          <View style={[styles.ring, { marginLeft: -18 }]}>
            <Avatar seed={partner.id} name={partner.name} size={92} />
          </View>
        </View>
        <Text style={styles.matchTitle} accessibilityRole="header">
          {t("match.title")}
        </Text>
        <Text style={styles.matchSub}>{tf("match.sub", { name: partner.name })}</Text>
        <Button label={t("match.cta")} variant="accent" icon="chat" onPress={onStart} style={{ alignSelf: "stretch", marginTop: space.md }} />
        <Pressable onPress={onClose} accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: space.lg }}>
          <Text style={{ color: colors.cream, fontSize: 14, fontWeight: "600" }}>{t("common.later")}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  textarea: {
    minHeight: 88,
    maxHeight: 140,
    padding: 14,
    paddingTop: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cream,
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
    textAlignVertical: "top",
  },
  infoBox: { flexDirection: "row", gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.primaryTint },
  reason: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reasonOn: { borderWidth: 1.5, borderColor: colors.danger, backgroundColor: colors.warningBg },
  match: { flex: 1, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", padding: space.xxl, gap: space.lg + 2 },
  ring: { padding: 3, borderRadius: 999, backgroundColor: colors.accent },
  matchTitle: { marginTop: space.sm, fontSize: 30, lineHeight: 36, fontWeight: "700", letterSpacing: -0.4, color: "#FFFFFF", textAlign: "center" },
  matchSub: { fontSize: 15, lineHeight: 24, color: "#D5E2DC", textAlign: "center" },
});
