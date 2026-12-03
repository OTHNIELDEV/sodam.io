import { CHAT_LANGUAGES, INTENT_LABELS, type ChatLanguage, type Intent, type Tables } from "@sodam/shared";
import { Image } from "expo-image";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar, initialOf, toneFor } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { Pill, VerifiedBadge } from "@/components/ui";
import { countryName, locale, t, tf } from "@/lib/i18n";
import { usePhotos } from "@/lib/photos";
import { useBioTranslation } from "@/lib/queries";
import { useAccount } from "@/lib/session";
import { colors, radius, space, type } from "@/lib/theme";

export type PublicProfile = Pick<
  Tables<"profiles">,
  "user_id" | "nickname" | "birth_year" | "country" | "languages" | "learning_languages" | "intents" | "interests" | "bio"
>;

export function ageOf(p: Pick<PublicProfile, "birth_year">): number {
  return new Date().getFullYear() - p.birth_year;
}

function languageLine(p: PublicProfile): string {
  const name = (c: string) => CHAT_LANGUAGES[c as ChatLanguage]?.native ?? c;
  const native = p.languages.length ? `${name(p.languages[0])} ${t("profile.native")}` : "";
  const learning = p.learning_languages.length ? `${p.learning_languages.map(name).join(", ")} ${t("profile.learning")}` : "";
  return [native, learning].filter(Boolean).join(" · ");
}

/**
 * 오늘의 추천·탐색에서 쓰는 큰 카드 (디자인 캔버스 '① 오늘의 추천').
 * 사진은 검수(moderation) 통과분만 공개되므로, 볼 수 있는 사진이 없을 때는 모노그램 바탕을 보여 준다.
 * 사진이 여러 장이면 눌러서 넘긴다.
 * viewerInterests 를 주면 공통 관심사를 살구색으로 강조한다.
 */
export function ProfileCard({ profile, viewerInterests = [], children }: { profile: PublicProfile; viewerInterests?: string[]; children?: ReactNode }) {
  const shared = new Set(viewerInterests.map((i) => i.toLowerCase()));
  const loaded = usePhotos(profile.user_id);
  const photos = loaded ?? [];
  const [shown, setShown] = useState({ id: profile.user_id, i: 0 });
  const index = shown.id === profile.user_id && shown.i < photos.length ? shown.i : 0;
  const photo = photos[index];
  return (
    <View style={styles.card}>
      <View style={[styles.hero, { backgroundColor: toneFor(profile.user_id) }]}>
        {photo ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            disabled={photos.length < 2}
            onPress={() => setShown({ id: profile.user_id, i: (index + 1) % photos.length })}
            accessibilityRole="imagebutton"
            accessibilityLabel={tf("profile.photoOf", { name: profile.nickname, n: index + 1, total: photos.length })}
          >
            <Image source={{ uri: photo }} contentFit="cover" contentPosition="top" transition={150} style={StyleSheet.absoluteFill} />
          </Pressable>
        ) : (
          <>
            {[180, 280, 380].map((d, i) => (
              <View
                key={d}
                style={[styles.ring, { width: d, height: d, borderRadius: d / 2, right: 60 - d / 2, bottom: 40 - d / 2, opacity: 0.16 - i * 0.04 }]}
              />
            ))}
            <Text style={styles.initial} accessibilityElementsHidden importantForAccessibility="no">
              {initialOf(profile.nickname)}
            </Text>
          </>
        )}
        <View style={styles.heroTop} pointerEvents="none">
          <VerifiedBadge label={t("profile.verified")} onDark />
        </View>
        {/* 불러오는 중에는 '검수 중'으로 오해하지 않게 표시를 비워 둔다 */}
        {loaded ? (
          <Text style={styles.photoNote} pointerEvents="none">
            {photo ? tf("profile.photoCount", { n: index + 1, total: photos.length }) : t("profile.noPhoto")}
          </Text>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.nameRow}>
          <Text style={styles.name} accessibilityRole="header">
            {profile.nickname} <Text style={styles.age}>{ageOf(profile)}</Text>
          </Text>
          <Text style={type.small}>{countryName(profile.country)}</Text>
        </View>

        {profile.intents.length ? (
          <View style={styles.wrap}>
            {profile.intents.map((i) => (
              <Pill key={i} label={INTENT_LABELS[i as Intent][locale]} />
            ))}
          </View>
        ) : null}

        {profile.bio ? <Bio profile={profile} /> : null}

        <View style={styles.langRow}>
          <Icon name="globe" size={15} color={colors.inkMuted} />
          <Text style={[type.muted, { fontSize: 13, flex: 1 }]}>{languageLine(profile)}</Text>
        </View>

        {profile.interests.length ? (
          <View style={{ gap: space.sm }}>
            <Text style={[type.label, { fontSize: 12 }]}>{t("profile.interests")}</Text>
            <View style={styles.wrap}>
              {profile.interests.map((it) => {
                const common = shared.has(it.toLowerCase());
                return (
                  <View key={it} style={[styles.interest, common && styles.interestCommon]}>
                    <Text style={{ fontSize: 13, color: colors.ink }}>{it}</Text>
                    {common ? <Text style={styles.commonTag}>{t("profile.common")}</Text> : null}
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

/**
 * 소개 — 내 언어 번역이 있으면 번역을 먼저 보여 주고 '자동 번역됨 · 원문 보기'로 전환한다 (디자인 캔버스 ①).
 * 기본값은 내 번역 설정(profiles.translation_enabled)을 따른다. 대화와 같은 기준으로 내 첫 번째 언어로 읽는다.
 */
function Bio({ profile }: { profile: PublicProfile }) {
  const { profile: me } = useAccount();
  const viewerLang = me?.languages[0] ?? locale;
  const translated = useBioTranslation(profile.user_id, viewerLang === profile.languages[0] ? undefined : viewerLang);
  const preferTranslation = me?.translation_enabled ?? true;
  // 카드가 다음 사람으로 바뀌면 전환 상태도 초기화되도록 user_id 로 기억한다
  const [flippedFor, setFlippedFor] = useState<string | null>(null);
  const flipped = flippedFor === profile.user_id;
  const showTranslation = !!translated && preferTranslation !== flipped;

  return (
    <View style={styles.bio}>
      <Text style={{ fontSize: 15, lineHeight: 24, color: colors.ink }}>{showTranslation ? translated : profile.bio}</Text>
      {translated ? (
        <View style={styles.bioMeta}>
          <Icon name="translate" size={12} color={colors.primary} />
          <Text style={styles.bioMetaText}>{showTranslation ? t("profile.bioTranslated") : t("profile.bioOriginal")}</Text>
          <Text style={styles.bioMetaText}>·</Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setFlippedFor(flipped ? null : profile.user_id)}
          >
            <Text style={[styles.bioMetaText, styles.bioToggle]}>
              {showTranslation ? t("profile.showOriginal") : t("profile.showTranslation")}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/** 목록 한 줄 (좋아요·대화 목록) */
export function ProfileRow({ profile, sub, right, children }: { profile: PublicProfile; sub?: string; right?: ReactNode; children?: ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <Avatar seed={profile.user_id} name={profile.nickname} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.h3}>
            {profile.nickname} <Text style={{ fontWeight: "400", color: colors.inkMuted }}>{ageOf(profile)}</Text>
          </Text>
          <Text style={type.small}>{sub ?? countryName(profile.country)}</Text>
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
    shadowColor: colors.primary,
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 12 },
    elevation: 2,
  },
  hero: { height: 280, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", borderWidth: 2, borderColor: "#FFFFFF" },
  heroTop: { position: "absolute", top: 14, left: 14 },
  initial: { fontSize: 120, lineHeight: 132, fontWeight: "300", color: "rgba(255,255,255,0.92)" },
  photoNote: {
    position: "absolute",
    left: 14,
    bottom: 12,
    overflow: "hidden",
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: "rgba(0,0,0,0.32)",
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "500",
  },
  body: { paddingHorizontal: 18, paddingTop: space.lg, paddingBottom: space.lg + 2, gap: space.md },
  nameRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space.sm },
  name: { fontSize: 24, fontWeight: "700", letterSpacing: -0.3, color: colors.ink, flexShrink: 1 },
  age: { fontSize: 20, fontWeight: "400", color: colors.inkMuted },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  bio: { backgroundColor: colors.cream, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: space.md, gap: space.sm },
  bioMeta: { flexDirection: "row", alignItems: "center", gap: 5 },
  bioMetaText: { fontSize: 12, fontWeight: "600", color: colors.primary },
  bioToggle: { textDecorationLine: "underline" },
  langRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  interest: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  interestCommon: { backgroundColor: colors.accentTint, borderColor: colors.accent },
  commonTag: { fontSize: 10, fontWeight: "700", color: colors.accentInk },
  actions: { paddingHorizontal: 18, paddingBottom: 18, gap: space.md },
  row: { backgroundColor: colors.surface, borderRadius: radius.lg - 4, borderWidth: 1, borderColor: colors.line, padding: 14, gap: space.md - 2 },
});
