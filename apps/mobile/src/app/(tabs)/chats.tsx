import { Link, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { PublicProfile } from "@/components/profile-card";
import { Card, Screen } from "@/components/ui";
import { t } from "@/lib/i18n";
import { profilesByIds } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { colors, space, type } from "@/lib/theme";

type Row = { id: string; last_message_at: string | null; closed: boolean; other?: PublicProfile };

export default function Chats() {
  const { session } = useAccount();
  const me = session!.user.id;
  const [rows, setRows] = useState<Row[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("conversations")
      .select("id, last_message_at, matches!inner(user_a, user_b, closed_at)")
      .order("last_message_at", { ascending: false, nullsFirst: false });
    const list = (data ?? []).map((c) => {
      const m = c.matches;
      return { id: c.id, last_message_at: c.last_message_at, closed: !!m.closed_at, otherId: m.user_a === me ? m.user_b : m.user_a };
    });
    const profiles = await profilesByIds(list.map((r) => r.otherId));
    setRows(list.map((r) => ({ ...r, other: profiles.get(r.otherId) })));
  }, [me]);

  useFocusEffect(useCallback(() => void load(), [load]));

  return (
    <Screen title={t("chats.title")}>
      {rows.length === 0 ? <Text style={type.body}>{t("chats.empty")}</Text> : null}
      <View style={{ gap: space.md }}>
        {rows.map((r) => (
          <Link key={r.id} href={{ pathname: "/chat/[id]", params: { id: r.id, name: r.other?.nickname ?? "" } }} asChild>
            <Pressable>
              <Card style={{ opacity: r.closed ? 0.5 : 1 }}>
                <Text style={type.h2}>{r.other?.nickname ?? "—"}</Text>
                <Text style={[type.small, { color: colors.inkMuted }]}>
                  {r.closed ? t("chat.closed") : r.last_message_at ? new Date(r.last_message_at).toLocaleString() : ""}
                </Text>
              </Card>
            </Pressable>
          </Link>
        ))}
      </View>
    </Screen>
  );
}
