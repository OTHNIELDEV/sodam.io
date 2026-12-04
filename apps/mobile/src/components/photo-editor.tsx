import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/icon";
import { SectionLabel } from "@/components/ui";
import { t, tf, type StringKey } from "@/lib/i18n";
import { refreshPhotos, usePhotoItems } from "@/lib/photos";
import { supabase } from "@/lib/supabase";
import { colors, radius, space } from "@/lib/theme";
import { MAX_PHOTOS, pickAndUploadPhoto } from "@/lib/upload-photo";

type Row = {
  id: string;
  r2_key: string;
  position: number;
  moderation_status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
};

/** photos.rejection_reason → 안내 문구. 모르는 값은 공통 안내 */
export function rejectionText(reason: string | null): string {
  const key = `photos.reason.${reason ?? "policy"}` as StringKey;
  const text = t(key);
  return text === key || !text ? t("photos.reason.policy") : text;
}

function confirmDelete(): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(t("photos.deleteConfirm")));
  return new Promise((resolve) =>
    Alert.alert(t("photos.deleteConfirm"), undefined, [
      { text: t("common.cancel"), style: "cancel", onPress: () => resolve(false) },
      { text: t("photos.delete"), style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

/**
 * 내 사진 관리 (최대 6장). 맨 앞 사진이 대표.
 * 새 사진은 검수 대기로 들어가며, 통과 전에는 나에게만 보인다.
 */
export function PhotoEditor({ userId }: { userId: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState<"upload" | string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const items = usePhotoItems(userId);
  const urlOf = (key: string) => items?.find((it) => it.key === key)?.url;

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from("photos")
      .select("id, r2_key, position, moderation_status, rejection_reason")
      .eq("user_id", userId)
      .order("position");
    if (e) return setError(e.message);
    setRows(data as Row[]);
  }, [userId]);

  // 탭에 돌아올 때마다 다시 읽는다 (검수 결과 반영)
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // 방금 올린 사진은 AI 검수가 보통 10~20초 안에 끝난다 → 1분 동안 5초마다 다시 읽는다
  const pollUntil = useRef(0);
  const hasPending = rows?.some((r) => r.moderation_status === "pending") ?? false;
  useEffect(() => {
    if (!hasPending || Date.now() > pollUntil.current) return;
    const timer = setTimeout(() => {
      void load().then(() => refreshPhotos(userId));
    }, 5000);
    return () => clearTimeout(timer);
  }, [rows, hasPending, load, userId]);

  async function add() {
    if (!rows) return;
    const used = new Set(rows.map((r) => r.position));
    const position = [...Array(MAX_PHOTOS).keys()].find((p) => !used.has(p));
    if (position === undefined) return;
    setBusy("upload");
    setError(null);
    try {
      if ((await pickAndUploadPhoto(userId, position)) === "uploaded") {
        pollUntil.current = Date.now() + 60_000;
        await load();
        refreshPhotos(userId);
      }
    } catch (e) {
      setError(e instanceof Error && e.message === "photo_too_large" ? t("photos.tooLarge") : t("photos.uploadFailed"));
    } finally {
      setBusy(null);
    }
  }

  async function remove(row: Row) {
    if (!(await confirmDelete())) return;
    setBusy(row.id);
    setError(null);
    const { error: e } = await supabase.from("photos").delete().eq("id", row.id);
    setBusy(null);
    if (e) return setError(e.message);
    await load();
    refreshPhotos(userId);
  }

  const canAdd = rows !== null && rows.length < MAX_PHOTOS;
  const rejected = rows?.filter((r) => r.moderation_status === "rejected") ?? [];
  return (
    <View>
      <SectionLabel>{tf("photos.title", { n: rows?.length ?? 0, max: MAX_PHOTOS })}</SectionLabel>
      <View style={styles.grid}>
        {rows?.map((row, i) => {
          const url = urlOf(row.r2_key);
          return (
            <View key={row.id} style={styles.tile}>
              {url ? <Image source={{ uri: url }} contentFit="cover" style={StyleSheet.absoluteFill} /> : <ActivityIndicator color={colors.inkMuted} />}
              {i === 0 ? <Text style={[styles.badge, styles.badgeMain]}>{t("photos.main")}</Text> : null}
              {row.moderation_status !== "approved" ? (
                <Text style={[styles.badge, styles.badgeStatus, row.moderation_status === "rejected" && styles.badgeRejected]}>
                  {row.moderation_status === "rejected" ? t("photos.rejected") : t("photos.pending")}
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("photos.delete")}
                onPress={() => remove(row)}
                disabled={busy !== null}
                hitSlop={8}
                style={styles.remove}
              >
                {busy === row.id ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Icon name="close" size={12} color="#FFFFFF" />}
              </Pressable>
            </View>
          );
        })}
        {canAdd ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("photos.add")}
            onPress={add}
            disabled={busy !== null}
            style={({ pressed }) => [styles.tile, styles.addTile, pressed && { opacity: 0.7 }]}
          >
            {busy === "upload" ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <Text style={styles.plus}>+</Text>
                <Text style={styles.addLabel}>{t("photos.add")}</Text>
              </>
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {rejected.length > 0 ? (
        <View style={styles.rejectedBox}>
          {rejected.map((r) => (
            <Text key={r.id} style={styles.rejectedHint}>
              • {tf("photos.rejectedItem", { n: (rows?.indexOf(r) ?? 0) + 1, reason: rejectionText(r.rejection_reason) })}
            </Text>
          ))}
          <Text style={styles.rejectedHint}>{t("photos.rejectedHint")}</Text>
        </View>
      ) : null}
      <Text style={styles.hint}>{t("photos.hint")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tile: {
    width: "31.5%",
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.sand,
    alignItems: "center",
    justifyContent: "center",
  },
  addTile: { backgroundColor: colors.surface, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.dashed, gap: 2 },
  plus: { fontSize: 26, lineHeight: 28, color: colors.primary, fontWeight: "300" },
  addLabel: { fontSize: 12, fontWeight: "600", color: colors.primary },
  badge: { position: "absolute", fontSize: 11, fontWeight: "700", paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  badgeMain: { top: 6, left: 6, backgroundColor: colors.primary, color: "#FFFFFF" },
  badgeStatus: { bottom: 6, left: 6, backgroundColor: colors.warningBg, color: colors.accentInk },
  badgeRejected: { backgroundColor: "#FDECEA", color: colors.danger },
  remove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.scrim,
    alignItems: "center",
    justifyContent: "center",
  },
  error: { marginTop: space.sm, fontSize: 13, color: colors.danger },
  rejectedBox: { marginTop: space.sm, gap: 2 },
  rejectedHint: { fontSize: 12, lineHeight: 18, color: colors.danger },
  hint: { marginTop: space.sm, fontSize: 12, lineHeight: 18, color: colors.inkMuted },
});
