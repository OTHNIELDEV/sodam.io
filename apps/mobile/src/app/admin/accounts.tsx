import type { Database } from "@sodam/shared";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { Button, Card, Pill, Screen } from "@/components/ui";
import { countryName, formatDate, genderName, t, tf, type StringKey } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

type Account = Database["public"]["Functions"]["admin_suspended_accounts"]["Returns"][number];

function confirm(message: string, ok: string): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert(message, undefined, [
      { text: t("admin.cancel"), style: "cancel", onPress: () => resolve(false) },
      { text: ok, style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

function label(prefix: string, value: string): string {
  const key = `${prefix}.${value}` as StringKey;
  const text = t(key);
  return text && text !== key ? text : value;
}

function ago(iso: string, now: number): string {
  const minutes = Math.max(1, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 60) return tf("admin.minutes", { n: minutes });
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? tf("admin.hours", { n: hours }) : formatDate(iso);
}

/**
 * 정지 계정 확인 (운영자). '반려 + 계정 정지'로 멈춘 계정의 본인인증 결과를 다시 보고
 *   성인 확인 → 해제(reinstated) / 미성년 확정 → 영구정지(permanent_ban) + 30일 뒤 사진·대화·프로필 자동 삭제
 * 목록·처리 모두 DB 함수가 운영자인지 확인한다 (admin_suspended_accounts · admin_resolve_suspension).
 */
export default function AdminAccounts() {
  const [items, setItems] = useState<Account[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setError(null);
    const { data, error: e } = await supabase.rpc("admin_suspended_accounts");
    setNow(Date.now());
    if (e) {
      setItems([]);
      return setError(e.code === "42501" ? t("admin.forbidden") : e.message);
    }
    setItems(data ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const remove = (id: string) => setItems((prev) => prev?.filter((a) => a.user_id !== id) ?? null);

  return (
    <Screen
      eyebrow={t("admin.eyebrow")}
      title={t("accounts.title")}
      subtitle={items ? tf("accounts.summary", { n: items.length }) : undefined}
      right={<Button label={t("admin.refresh")} size="sm" variant="ghost" onPress={() => void load()} />}
    >
      <Button label={t("admin.back")} size="sm" variant="ghost" icon="back" onPress={() => router.back()} style={styles.back} />
      <Text style={[type.small, { marginBottom: space.md }]}>{t("accounts.retention")}</Text>
      {items === null ? <ActivityIndicator color={colors.primary} style={{ marginTop: space.xl }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {items && items.length === 0 && !error ? <Text style={[type.muted, { marginTop: space.lg }]}>{t("accounts.empty")}</Text> : null}
      {items?.map((a) => <AccountCard key={a.user_id} account={a} now={now} onDone={() => remove(a.user_id)} />)}
    </Screen>
  );
}

function AccountCard({ account: a, now, onDone }: { account: Account; now: number; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"reinstate" | "ban" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resolve(ban: boolean) {
    const ok = await confirm(t(ban ? "accounts.banConfirm" : "accounts.reinstateConfirm"), t(ban ? "accounts.ban" : "accounts.reinstate"));
    if (!ok) return;
    setBusy(ban ? "ban" : "reinstate");
    setError(null);
    const { error: e } = await supabase.rpc("admin_resolve_suspension", {
      p_user: a.user_id,
      p_confirm_underage: ban,
      ...(note.trim() ? { p_note: note.trim() } : {}),
    });
    setBusy(null);
    if (e) return setError(tf("admin.failed", { msg: e.message }));
    onDone();
  }

  const year = new Date(now).getFullYear();
  const who = [
    a.nickname ?? a.user_id.slice(0, 8),
    a.gender ? genderName(a.gender) : null,
    a.country ? countryName(a.country) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card style={styles.card}>
      <View style={styles.metaRow}>
        <Pill label={label("accounts.reason", a.sanction_reason)} tone="accent" />
        <Text style={type.small}>{tf("accounts.suspendedAt", { time: ago(a.suspended_at, now) })}</Text>
      </View>
      <Text style={type.h3}>{who}</Text>
      <View style={{ gap: 2 }}>
        {a.birth_year ? <Text style={type.body}>{tf("accounts.birthYear", { year: a.birth_year, age: year - a.birth_year - 1 })}</Text> : null}
        <Text style={type.muted}>
          {t("accounts.verification")}:{" "}
          {a.verification_method
            ? `${label("accounts.method", a.verification_method)}${a.verified_at ? ` · ${formatDate(a.verified_at)}` : ""}`
            : t("accounts.noVerification")}
        </Text>
        <Text style={type.muted}>{tf("accounts.rejected", { n: a.rejected_photos })}</Text>
      </View>
      <TextInput
        accessibilityLabel={t("accounts.note")}
        placeholder={t("accounts.note")}
        placeholderTextColor={colors.inkMuted}
        value={note}
        onChangeText={setNote}
        maxLength={200}
        style={styles.note}
      />
      <View style={styles.actions}>
        <Button
          label={t("accounts.reinstate")}
          size="sm"
          variant="outline"
          loading={busy === "reinstate"}
          disabled={busy === "ban"}
          onPress={() => void resolve(false)}
          style={{ flex: 1 }}
        />
        <Button
          label={t("accounts.ban")}
          size="sm"
          variant="danger"
          loading={busy === "ban"}
          disabled={busy === "reinstate"}
          onPress={() => void resolve(true)}
          style={{ flex: 1 }}
        />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", marginBottom: space.md },
  card: { gap: space.md, marginBottom: space.md },
  metaRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  note: {
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cream,
    fontSize: 14,
    color: colors.ink,
  },
  actions: { flexDirection: "row", gap: space.sm },
  error: { marginTop: space.sm, fontSize: 13, color: colors.danger },
});
