import { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, View } from "react-native";
import { Button, Screen } from "@/components/ui";
import { t } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

/** 로그인은 이메일 OTP (전화번호 OTP 는 SMS 사업자 연결 후). 성인·실명 확인은 다음 단계의 본인인증이 담당 */
export default function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return Alert.alert(error.message);
    setSent(true);
  }

  async function verify() {
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) Alert.alert(error.message);
    // 성공 시 SessionProvider 가 onAuthStateChange 로 다음 단계로 이동
  }

  return (
    <Screen>
      <View style={{ marginTop: 60, gap: space.lg }}>
        <Text style={[type.h1, { fontSize: 30 }]}>소담 · SODAM</Text>
        <Text style={[type.body, { color: colors.inkMuted }]}>{t("auth.title")}</Text>
        <TextInput
          style={styles.input}
          placeholder={t("auth.email")}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
          editable={!sent}
        />
        {sent ? (
          <>
            <TextInput
              style={styles.input}
              placeholder={t("auth.code")}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChangeText={setCode}
            />
            <Button label={t("auth.verify")} onPress={verify} loading={busy} disabled={code.length !== 6} />
          </>
        ) : (
          <Button label={t("auth.sendCode")} onPress={sendCode} loading={busy} disabled={!email.includes("@")} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 14,
    fontSize: 16,
  },
});
