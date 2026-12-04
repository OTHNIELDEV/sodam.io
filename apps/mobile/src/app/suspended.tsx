import { Text, View } from "react-native";
import { Button, Screen } from "@/components/ui";
import { t } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { space, type } from "@/lib/theme";

/**
 * 정지·영구정지 계정. 이유(미성년 확인 등)는 화면에 쓰지 않는다 — 악용 방지.
 * 다른 화면은 가드로 막히고, 데이터는 RLS(is_verified_active)가 막는다.
 */
export default function SuspendedScreen() {
  return (
    <Screen title={t("suspended.title")}>
      <Text style={type.body}>{t("suspended.body")}</Text>
      <Text style={[type.muted, { marginTop: space.md }]}>{t("suspended.contact")}</Text>
      <View style={{ marginTop: space.xxl }}>
        <Button label={t("me.signOut")} variant="ghost" onPress={() => supabase.auth.signOut()} />
      </View>
    </Screen>
  );
}
