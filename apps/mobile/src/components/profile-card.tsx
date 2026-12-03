import { CHAT_LANGUAGES, INTENT_LABELS, type ChatLanguage, type Intent, type Tables } from "@sodam/shared";
import { Text, View } from "react-native";
import { Card, VerifiedBadge } from "@/components/ui";
import { locale } from "@/lib/i18n";
import { colors, space, type } from "@/lib/theme";

const FLAGS: Record<string, string> = { KR: "🇰🇷", VN: "🇻🇳", JP: "🇯🇵" };
const VERIFIED = { ko: "본인인증", vi: "Đã xác minh", en: "Verified" } as const;

export type PublicProfile = Pick<
  Tables<"profiles">,
  "user_id" | "nickname" | "birth_year" | "country" | "languages" | "learning_languages" | "intents" | "bio"
>;

export function ProfileCard({ profile, children }: { profile: PublicProfile; children?: React.ReactNode }) {
  const age = new Date().getFullYear() - profile.birth_year;
  const langs = (l: string[]) => l.map((c) => CHAT_LANGUAGES[c as ChatLanguage]?.native ?? c).join(", ");
  return (
    <Card style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Text style={type.h2}>
          {FLAGS[profile.country] ?? ""} {profile.nickname}, {age}
        </Text>
        <VerifiedBadge label={VERIFIED[locale]} />
      </View>
      <Text style={type.muted}>
        🗣 {langs(profile.languages)}
        {profile.learning_languages.length ? `  ·  📚 ${langs(profile.learning_languages)}` : ""}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {profile.intents.map((i) => (
          <Text key={i} style={{ fontSize: 12, color: colors.primary, backgroundColor: "#E6F2EE", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, overflow: "hidden" }}>
            {INTENT_LABELS[i as Intent][locale]}
          </Text>
        ))}
      </View>
      {profile.bio ? <Text style={type.body}>{profile.bio}</Text> : null}
      {children}
    </Card>
  );
}
