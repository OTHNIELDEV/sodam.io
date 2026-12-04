import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Platform, StyleSheet, Text, View } from "react-native";
import { rejectionText } from "@/components/photo-editor";
import { Button, Card, Chip, Pill, Screen } from "@/components/ui";
import { countryName, genderName, t, tf, type StringKey } from "@/lib/i18n";
import { absoluteUrl } from "@/lib/photos";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

type Item = {
  queue_id: string;
  photo_id: string;
  user_id: string;
  photo_position: number;
  labels: string[];
  ai_summary: string | null;
  priority: number;
  queued_at: string;
  nickname: string | null;
  age: number | null;
  gender: string | null;
  country: string | null;
  photo_url: string | null;
  reference_urls: string[];
};

/** 처리 기준(SLA): 우선순위 1(미성년 의심) 1시간 · 2 24시간 · 나머지 72시간 */
const SLA_HOURS: Record<number, number> = { 1: 1, 2: 24 };
const slaHours = (priority: number) => SLA_HOURS[priority] ?? 72;

const REASONS = [
  "policy",
  "face_not_visible",
  "multiple_people",
  "screenshot_or_generated",
  "explicit",
  "contact_info",
  "violent_or_hateful",
] as const;

function confirmSuspend(): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(t("admin.suspendConfirm")));
  return new Promise((resolve) =>
    Alert.alert(t("admin.suspendConfirm"), undefined, [
      { text: t("admin.cancel"), style: "cancel", onPress: () => resolve(false) },
      { text: t("admin.suspend"), style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

function duration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  return minutes < 60 ? tf("admin.minutes", { n: minutes }) : tf("admin.hours", { n: Math.floor(minutes / 60) });
}

function labelText(label: string): string {
  const key = `admin.label.${label}` as StringKey;
  const text = t(key);
  return text && text !== key ? text : label;
}

/**
 * 운영자 사진 검수. AI 가 사람에게 넘긴 사진만 우선순위·오래된 순으로 보여 준다.
 * 목록은 admin-photo-queue 함수(서명 URL 포함), 결정은 RPC admin_decide_photo — 둘 다 DB 가 운영자인지 확인한다.
 */
export default function AdminPhotos() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setError(null);
    const { data, error: e } = await supabase.functions.invoke<{ items: Item[] }>("admin-photo-queue", { body: {} });
    setNow(Date.now());
    if (e) {
      const status = (e as { context?: Response }).context?.status;
      setItems([]);
      return setError(status === 403 ? t("admin.forbidden") : e.message);
    }
    setItems(data?.items ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const late = items?.filter((it) => now - new Date(it.queued_at).getTime() > slaHours(it.priority) * 3_600_000).length ?? 0;
  const remove = (queueId: string) => setItems((prev) => prev?.filter((it) => it.queue_id !== queueId) ?? null);

  return (
    <Screen
      eyebrow={t("admin.eyebrow")}
      title={t("admin.title")}
      subtitle={items ? tf("admin.summary", { n: items.length, late }) : undefined}
      right={<Button label={t("admin.refresh")} size="sm" variant="ghost" onPress={() => void load()} />}
    >
      <Button label={t("admin.back")} size="sm" variant="ghost" icon="back" onPress={() => router.back()} style={styles.back} />
      {items === null ? <ActivityIndicator color={colors.primary} style={{ marginTop: space.xl }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {items && items.length === 0 && !error ? <Text style={[type.muted, { marginTop: space.lg }]}>{t("admin.empty")}</Text> : null}
      {items?.map((it) => <ReviewCard key={it.queue_id} item={it} now={now} onDone={() => remove(it.queue_id)} />)}
    </Screen>
  );
}

function ReviewCard({ item, now, onDone }: { item: Item; now: number; onDone: () => void }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [busy, setBusy] = useState<"approve" | "reject" | "suspend" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const waited = now - new Date(item.queued_at).getTime();
  const limit = slaHours(item.priority) * 3_600_000;
  const overdue = waited > limit;
  const minor = item.labels.includes("possible_minor");

  async function decide(action: "approve" | "reject" | "suspend") {
    if (action === "suspend" && !(await confirmSuspend())) return;
    setBusy(action);
    setError(null);
    // 계정 정지는 사유를 DB 가 'policy' 로 고정하고 제재 이력(suspend_pending_review)을 남긴다
    const { error: e } = await supabase.rpc("admin_decide_photo", {
      p_queue_id: item.queue_id,
      p_approve: action === "approve",
      ...(action === "reject" ? { p_reason: reason ?? "policy" } : {}),
      ...(action === "suspend" ? { p_suspend_user: true } : {}),
    });
    setBusy(null);
    if (e) return setError(tf("admin.failed", { msg: e.message }));
    onDone();
  }

  const who = [item.nickname, item.age !== null ? String(item.age) : null, item.gender ? genderName(item.gender) : null, item.country ? countryName(item.country) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card style={[styles.card, item.priority === 1 && styles.cardUrgent]}>
      <View style={styles.metaRow}>
        <Text style={[styles.priority, item.priority === 1 && styles.priorityUrgent]}>P{item.priority}</Text>
        <Text style={type.small}>{tf("admin.waiting", { time: duration(waited) })}</Text>
        {overdue ? <Text style={styles.late}>{tf("admin.late", { limit: duration(limit) })}</Text> : null}
      </View>

      <View style={styles.body}>
        <View style={styles.photo}>
          {item.photo_url ? (
            <Image source={{ uri: absoluteUrl(item.photo_url) }} contentFit="cover" style={StyleSheet.absoluteFill} />
          ) : (
            <ActivityIndicator color={colors.inkMuted} />
          )}
        </View>
        <View style={styles.side}>
          <Text style={type.h3}>{who || item.user_id.slice(0, 8)}</Text>
          <View style={styles.labels}>
            {item.labels.map((l) => (
              <Pill key={l} label={labelText(l)} tone={l === "possible_minor" ? "accent" : "sand"} />
            ))}
          </View>
          {item.ai_summary ? (
            <Text style={type.muted}>
              <Text style={{ fontWeight: "700" }}>{t("admin.ai")}: </Text>
              {item.ai_summary}
            </Text>
          ) : null}
          <Text style={[type.label, { marginTop: space.xs }]}>{t("admin.refs")}</Text>
          {item.reference_urls.length > 0 ? (
            <View style={styles.refs}>
              {item.reference_urls.map((u) => (
                <Image key={u} source={{ uri: absoluteUrl(u) }} contentFit="cover" style={styles.ref} />
              ))}
            </View>
          ) : (
            <Text style={type.small}>{t("admin.noRefs")}</Text>
          )}
        </View>
      </View>

      {rejecting ? (
        <View style={{ gap: space.sm }}>
          <Text style={type.label}>{t("admin.pickReason")}</Text>
          <View style={styles.labels}>
            {REASONS.map((r) => (
              <Chip key={r} label={rejectionText(r)} selected={reason === r} onPress={() => setReason(r)} />
            ))}
          </View>
          <Text style={type.small}>{t("admin.policyNote")}</Text>
          <View style={styles.actions}>
            <Button label={t("admin.cancel")} size="sm" variant="ghost" onPress={() => setRejecting(false)} style={{ flex: 1 }} />
            <Button
              label={t("admin.reject")}
              size="sm"
              variant="danger"
              disabled={!reason}
              loading={busy === "reject"}
              onPress={() => void decide("reject")}
              style={{ flex: 1 }}
            />
          </View>
          {/* 미성년으로 판단될 때: 사진 반려 + 계정 정지(본인인증 재확인 전까지) */}
          <View style={[styles.suspendBox, minor && styles.suspendBoxUrgent]}>
            <Text style={type.small}>{t("admin.suspendNote")}</Text>
            <Button
              label={t("admin.suspend")}
              size="sm"
              variant={minor ? "danger" : "outline"}
              loading={busy === "suspend"}
              disabled={busy !== null && busy !== "suspend"}
              onPress={() => void decide("suspend")}
            />
          </View>
        </View>
      ) : (
        <View style={styles.actions}>
          <Button label={t("admin.reject")} size="sm" variant="outline" onPress={() => setRejecting(true)} disabled={busy !== null} style={{ flex: 1 }} />
          <Button
            label={t("admin.approve")}
            size="sm"
            variant="primary"
            icon="check"
            loading={busy === "approve"}
            onPress={() => void decide("approve")}
            style={{ flex: 1 }}
          />
        </View>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", marginBottom: space.md },
  card: { gap: space.md, marginBottom: space.md },
  cardUrgent: { borderWidth: 1.5, borderColor: colors.danger },
  metaRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  priority: { fontSize: 12, fontWeight: "800", color: colors.ink, backgroundColor: colors.sand, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
  priorityUrgent: { color: "#FFFFFF", backgroundColor: colors.danger },
  late: { fontSize: 12, fontWeight: "700", color: colors.danger },
  body: { flexDirection: "row", gap: space.md },
  photo: {
    width: "42%",
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.sand,
    alignItems: "center",
    justifyContent: "center",
  },
  side: { flex: 1, gap: space.xs },
  labels: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  refs: { flexDirection: "row", gap: 6 },
  ref: { width: 48, height: 64, borderRadius: radius.sm, backgroundColor: colors.sand },
  actions: { flexDirection: "row", gap: space.sm },
  suspendBox: { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.sand },
  suspendBoxUrgent: { borderWidth: 1, borderColor: colors.danger },
  error: { marginTop: space.sm, fontSize: 13, color: colors.danger },
});
