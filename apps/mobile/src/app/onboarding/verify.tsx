import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { Button, Screen } from "@/components/ui";
import { t } from "@/lib/i18n";
import { verifyIdentity, type IdentityMethod } from "@/lib/identity";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { colors, space, type } from "@/lib/theme";

/** 1차 시장: 한국(휴대폰 본인확인) · 베트남(신분증 eKYC) */
export default function VerifyScreen() {
  const { refresh } = useAccount();
  const [busy, setBusy] = useState<IdentityMethod | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(method: IdentityMethod) {
    setBusy(method);
    setError(null);
    try {
      await verifyIdentity(method);
      await refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(message); // 웹에서는 Alert 가 보이지 않는다
      Alert.alert(message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen title={t("verify.title")}>
      <Text style={type.body}>{t("verify.body")}</Text>
      <View style={{ gap: space.md, marginTop: space.xxl }}>
        <Button label={`🇰🇷  ${t("verify.kr")}`} variant="primary" onPress={() => run("kr_phone")} loading={busy === "kr_phone"} />
        <Button label={`🇻🇳  ${t("verify.vn")}`} variant="primary" onPress={() => run("passport_ekyc")} loading={busy === "passport_ekyc"} />
        {error ? <Text style={{ fontSize: 13, color: colors.danger }}>{error}</Text> : null}
        {/* 이메일을 잘못 넣었거나 다른 계정으로 바꾸려는 사람이 갇히지 않게 */}
        <Button label={t("me.signOut")} variant="ghost" onPress={() => supabase.auth.signOut()} disabled={busy !== null} />
      </View>
    </Screen>
  );
}
