import { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, View } from "react-native";
import { Button, Screen } from "@/components/ui";
import { t } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

/**
 * 테스트 빌드 전용 바로 로그인 (웹 테스트 · 테스트 브랜치 DB).
 * EXPO_PUBLIC_TEST_PASSWORD 가 있는 빌드에서만 보인다. 운영 빌드에는 이 값을 넣지 않는다.
 * 계정은 supabase/seed.sql 의 @sodam.test 계정과 같다.
 */
const TEST_PASSWORD = process.env.EXPO_PUBLIC_TEST_PASSWORD;
const TEST_ACCOUNTS = [
  { email: "minjun@sodam.test", label: "민준 · KR" },
  { email: "linh@sodam.test", label: "Linh · VN" },
  { email: "thao@sodam.test", label: "Thảo · VN" },
  { email: "minhanh@sodam.test", label: "Minh Anh · VN" },
  { email: "quang@sodam.test", label: "Quang · VN" },
  { email: "seoyeon@sodam.test", label: "서연 · KR" },
  { email: "jihoon@sodam.test", label: "지훈 · KR" },
];

/** 로그인은 이메일 OTP (전화번호 OTP 는 SMS 사업자 연결 후). 성인·실명 확인은 다음 단계의 본인인증이 담당 */
export default function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

  async function sendCode() {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return Alert.alert(error.message);
    setSent(true);
  }

  async function testLogin(testEmail: string) {
    if (!TEST_PASSWORD) return;
    setBusy(true);
    setTestError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: testEmail, password: TEST_PASSWORD });
    setBusy(false);
    // 웹에서는 Alert 가 보이지 않으므로 화면에 직접 표시
    if (error) setTestError(error.message);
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
        {TEST_PASSWORD ? (
          // 테스트 빌드: 테스트 DB 에는 본인인증·메일 설정이 없어 이메일 가입이 끝까지 가지 않는다 → 테스트 계정만 보여 준다
          <View style={styles.test}>
            <Text style={styles.testTitle}>{t("auth.testAccounts")}</Text>
            <Text style={styles.testNote}>{t("auth.testOnly")}</Text>
            <View style={styles.testGrid}>
              {TEST_ACCOUNTS.map((a) => (
                <Button key={a.email} label={a.label} variant="outline" size="sm" onPress={() => testLogin(a.email)} disabled={busy} />
              ))}
            </View>
            {testError ? <Text style={styles.testError}>{testError}</Text> : null}
          </View>
        ) : (
          <>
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
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  test: { marginTop: space.lg, gap: space.sm, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderStyle: "dashed", borderColor: colors.dashed },
  testTitle: { fontSize: 12, fontWeight: "700", color: colors.inkMuted },
  testGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  testNote: { fontSize: 12, lineHeight: 18, color: colors.inkMuted },
  testError: { fontSize: 12, color: colors.danger },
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
