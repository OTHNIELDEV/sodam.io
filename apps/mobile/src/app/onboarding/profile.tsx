import { INTENTS, INTENT_LABELS, type Intent } from "@sodam/shared";
import { useState } from "react";
import { Alert, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Button, Chip, Screen } from "@/components/ui";
import { locale, t } from "@/lib/i18n";
import { useAccount } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

type Gender = "female" | "male" | "nonbinary";
const GENDER_LABELS: Record<Gender, Record<"ko" | "vi" | "en", string>> = {
  female: { ko: "여성", vi: "Nữ", en: "Female" },
  male: { ko: "남성", vi: "Nam", en: "Male" },
  nonbinary: { ko: "논바이너리", vi: "Phi nhị nguyên", en: "Non-binary" },
};

// 개인정보·국외 이전(AI 번역) 고지 버전 — 문서 개정 시 올린다
const CONSENT_VERSION = "2026-12-draft";

export default function ProfileSetup() {
  const { session, user, refresh } = useAccount();
  const country = user?.country ?? "KR";
  // 1차 시장 기본값: 한국인은 베트남어 학습, 베트남인은 한국어 학습
  const [nickname, setNickname] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [gender, setGender] = useState<Gender | null>(null);
  const [intents, setIntents] = useState<Intent[]>(["language_exchange"]);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggle = (i: Intent) => setIntents((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));

  async function save() {
    if (!session || !gender) return;
    setBusy(true);
    const uid = session.user.id;
    const { error } = await supabase.from("profiles").insert({
      user_id: uid,
      nickname: nickname.trim(),
      birth_year: Number(birthYear),
      gender,
      country,
      languages: country === "VN" ? ["vi"] : ["ko"],
      learning_languages: country === "VN" ? ["ko"] : ["vi"],
      intents,
    });
    if (!error) {
      await supabase.from("consents").insert(
        (["terms", "privacy", "cross_border_ai"] as const).map((kind) => ({
          user_id: uid,
          kind,
          version: CONSENT_VERSION,
          granted: true,
        })),
      );
    }
    setBusy(false);
    if (error) return Alert.alert(error.message);
    await refresh();
  }

  const valid = nickname.trim().length > 0 && /^\d{4}$/.test(birthYear) && gender && intents.length > 0 && agreed;

  return (
    <Screen title={t("profile.title")}>
      <View style={{ gap: space.lg }}>
        <TextInput style={styles.input} placeholder={t("profile.nickname")} maxLength={20} value={nickname} onChangeText={setNickname} />
        <TextInput
          style={styles.input}
          placeholder={t("profile.birthYear")}
          keyboardType="number-pad"
          maxLength={4}
          value={birthYear}
          onChangeText={setBirthYear}
        />
        <Text style={type.h2}>{t("profile.gender")}</Text>
        <View style={styles.row}>
          {(Object.keys(GENDER_LABELS) as Gender[]).map((g) => (
            <Chip key={g} label={GENDER_LABELS[g][locale]} selected={gender === g} onPress={() => setGender(g)} />
          ))}
        </View>
        <Text style={type.h2}>{t("profile.intents")}</Text>
        <View style={styles.row}>
          {INTENTS.map((i) => (
            <Chip key={i} label={INTENT_LABELS[i][locale]} selected={intents.includes(i)} onPress={() => toggle(i)} />
          ))}
        </View>
        <View style={[styles.row, { alignItems: "center" }]}>
          <Switch value={agreed} onValueChange={setAgreed} trackColor={{ true: colors.primary }} />
          {/* 메시지를 번역 API(국외)로 보낸다는 사실을 가입 시 고지·동의 (제안서 6장) */}
          <Text style={[type.muted, { flex: 1 }]}>
            {locale === "vi"
              ? "Tôi đồng ý với Điều khoản, Chính sách quyền riêng tư và việc gửi tin nhắn đến dịch vụ dịch AI ở nước ngoài."
              : locale === "en"
                ? "I agree to the Terms, Privacy Policy, and to messages being sent to an overseas AI translation service."
                : "이용약관·개인정보처리방침, 그리고 메시지가 번역을 위해 국외 AI 서비스로 전송되는 것에 동의해요."}
          </Text>
        </View>
        <Button label={t("profile.save")} onPress={save} loading={busy} disabled={!valid} />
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
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
});
