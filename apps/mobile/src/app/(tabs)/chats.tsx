import { Link, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar } from "@/components/avatar";
import type { PublicProfile } from "@/components/profile-card";
import { Screen } from "@/components/ui";
import { formatDate, formatTime, t } from "@/lib/i18n";
import { profilesByIds, restrictedPartners } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

type Row = {
  id: string;
  closed: boolean;
  /** 상대가 이용 제한됨 — 이유는 표시하지 않는다 */
  restricted: boolean;
  restrictedName?: string | null;
  otherId: string;
  other?: PublicProfile;
  lastAt: string | null;
  preview: string;
  unread: number;
};

function when(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? formatTime(d) : formatDate(d);
}

/**
 * 대화 목록 (디자인 캔버스 Phone › 대화).
 * 미리보기는 상대 메시지면 '내 언어 번역'을, 내 메시지면 원문을 보여 준다.
 */
export default function Chats() {
  const { session, profile } = useAccount();
  const me = session!.user.id;
  const myLang = profile?.languages[0] ?? "ko";
  const [rows, setRows] = useState<Row[] | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("conversations")
      .select("id, last_message_at, matches!inner(user_a, user_b, closed_at)")
      .order("last_message_at", { ascending: false, nullsFirst: false });
    const list = (data ?? []).map((c) => ({
      id: c.id,
      lastAt: c.last_message_at,
      closed: !!c.matches.closed_at,
      otherId: c.matches.user_a === me ? c.matches.user_b : c.matches.user_a,
    }));
    const [profiles, restricted, details] = await Promise.all([
      profilesByIds(list.map((r) => r.otherId)),
      restrictedPartners(),
      // 대화방 수가 많아지면 RPC 하나로 합친다 (MVP: 방마다 최신 1건 + 안 읽은 수)
      Promise.all(
        list.map(async (r) => {
          const [{ data: last }, { count }] = await Promise.all([
            supabase
              .from("messages")
              .select("sender_id, body, message_translations(text, target_lang)")
              .eq("conversation_id", r.id)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle(),
            supabase
              .from("messages")
              .select("id", { count: "exact", head: true })
              .eq("conversation_id", r.id)
              .neq("sender_id", me)
              .is("read_at", null),
          ]);
          let preview = t("chats.newMatch");
          if (last) {
            const tr = last.message_translations.find((x) => x.target_lang === myLang)?.text;
            preview = last.sender_id === me ? t("chats.you") + (last.body ?? "") : (tr ?? last.body ?? "");
          }
          return { preview, unread: count ?? 0 };
        }),
      ),
    ]);
    setRows(
      list.map((r, i) => ({
        ...r,
        ...details[i],
        other: profiles.get(r.otherId),
        restricted: restricted.has(r.otherId),
        restrictedName: restricted.get(r.otherId),
      })),
    );
  }, [me, myLang]);

  useFocusEffect(useCallback(() => void load(), [load]));

  return (
    <Screen title={t("chats.title")} subtitle={t("chats.sub")} background={colors.surface}>
      {rows && rows.length === 0 ? (
        <View style={styles.empty}>
          <Text style={type.h3}>{t("chats.emptyTitle")}</Text>
          <Text style={[type.muted, { fontSize: 13 }]}>{t("chats.empty")}</Text>
        </View>
      ) : null}
      <View style={{ gap: space.sm + 2 }}>
        {(rows ?? []).map((r) => (
          <Link key={r.id} href={{ pathname: "/chat/[id]", params: { id: r.id } }} asChild>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, (r.closed || r.restricted) && { opacity: 0.55 }, pressed && { opacity: 0.85 }]}
            >
              <Avatar seed={r.otherId} name={r.other?.nickname ?? r.restrictedName ?? "?"} size={52} />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <View style={styles.line}>
                  <Text style={type.h3} numberOfLines={1}>
                    {r.other?.nickname ?? r.restrictedName ?? "—"}
                  </Text>
                  <Text style={type.small}>{when(r.lastAt)}</Text>
                </View>
                <View style={styles.line}>
                  <Text style={[type.muted, { flex: 1 }, r.restricted && { color: colors.danger }]} numberOfLines={1}>
                    {r.restricted ? t("chat.restrictedShort") : r.closed ? t("chat.closed") : r.preview}
                  </Text>
                  {r.unread > 0 && !r.closed && !r.restricted ? <Text style={styles.badge}>{r.unread > 99 ? "99+" : r.unread}</Text> : null}
                </View>
              </View>
            </Pressable>
          </Link>
        ))}
      </View>
      {rows && rows.length > 0 ? <Text style={[type.small, { lineHeight: 18, marginHorizontal: 4 }]}>{t("chats.foot")}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { gap: 6, padding: 18, borderRadius: radius.lg - 4, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.dashed },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, padding: 14, borderRadius: radius.lg - 4, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  badge: {
    minWidth: 20,
    overflow: "hidden",
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    textAlign: "center",
    backgroundColor: colors.accent,
    color: colors.ink,
    fontSize: 12,
    fontWeight: "700",
  },
});
