import type { PropsWithChildren, ReactNode } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/icon";
import { colors, radius, space, type } from "@/lib/theme";

type ScreenProps = PropsWithChildren<{
  scroll?: boolean;
  title?: string;
  eyebrow?: string;
  subtitle?: string;
  right?: ReactNode;
  /** 화면 바탕색. 기본은 크림, 대화 화면은 흰색 */
  background?: string;
}>;

/** 탭 화면 공통 틀: (작은 머리글) · 제목 · 부제 · 오른쪽 요소 */
export function Screen({ children, scroll = true, title, eyebrow, subtitle, right, background }: ScreenProps) {
  const body = (
    <>
      {title ? (
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 2 }}>
            {eyebrow ? <Text style={type.eyebrow}>{eyebrow}</Text> : null}
            <Text style={type.h1} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? <Text style={[type.muted, { fontSize: 13 }]}>{subtitle}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </>
  );
  return (
    <SafeAreaView style={[styles.screen, background ? { backgroundColor: background } : null]} edges={["top", "left", "right"]}>
      {scroll ? <ScrollView contentContainerStyle={styles.content}>{body}</ScrollView> : <View style={[styles.content, { flex: 1 }]}>{body}</View>}
    </SafeAreaView>
  );
}

type ButtonVariant = "primary" | "accent" | "ghost" | "outline" | "danger";

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  size?: "md" | "sm";
  style?: StyleProp<ViewStyle>;
};

const BUTTON: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.primary, fg: "#FFFFFF" },
  accent: { bg: colors.accent, fg: colors.ink },
  ghost: { bg: colors.surface, fg: colors.ink, border: colors.line },
  outline: { bg: colors.surface, fg: colors.primary, border: colors.primary },
  danger: { bg: colors.danger, fg: "#FFFFFF" },
};

/** 알약형 버튼. 높이 50(md) / 40(sm) — 터치 영역 44pt 이상은 hitSlop 으로 보장 */
export function Button({ label, onPress, variant = "accent", icon, loading, disabled, size = "md", style }: ButtonProps) {
  const v = BUTTON[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading) }}
      onPress={onPress}
      disabled={disabled || loading}
      hitSlop={size === "sm" ? 4 : 0}
      style={({ pressed }) => [
        styles.button,
        size === "sm" && styles.buttonSm,
        { backgroundColor: v.bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        v.border ? { borderWidth: variant === "outline" ? 1.5 : 1, borderColor: v.border } : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={size === "sm" ? 15 : 18} color={v.fg} /> : null}
          <Text style={[styles.buttonLabel, size === "sm" && { fontSize: 13 }, { color: v.fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

/** 원형 아이콘 버튼 (넘기기·좋아요·보내기) */
export function IconButton({
  icon,
  label,
  onPress,
  size = 44,
  variant = "ghost",
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  size?: number;
  variant?: "ghost" | "primary" | "plain";
  disabled?: boolean;
}) {
  const bg = variant === "primary" ? colors.primary : variant === "ghost" ? colors.surface : "transparent";
  const fg = variant === "primary" ? "#FFFFFF" : variant === "ghost" ? colors.inkMuted : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={Math.max(0, (44 - size) / 2)}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        variant === "ghost" && { borderWidth: 1, borderColor: colors.line },
        variant === "primary" && styles.lifted,
      ]}
    >
      <Icon name={icon} size={Math.round(size * 0.42)} color={fg} />
    </Pressable>
  );
}

/** 선택형 필터 칩 */
export function Chip({ label, selected, onPress, icon }: { label: string; selected: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      {icon ? <Icon name={icon} size={13} color={selected ? "#FFFFFF" : colors.inkMuted} /> : null}
      <Text style={{ color: selected ? "#FFFFFF" : colors.ink, fontSize: 13, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

type PillTone = "primary" | "accent" | "sand" | "outline" | "solid";
const PILL: Record<PillTone, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.primaryTint, fg: colors.primary },
  accent: { bg: colors.accent, fg: colors.ink },
  sand: { bg: colors.sand, fg: colors.ink },
  outline: { bg: colors.surface, fg: colors.inkMuted, border: colors.line },
  solid: { bg: colors.primary, fg: "#FFFFFF" },
};

/** 읽기 전용 상태 표시 (요금제·의도·매칭 상태) */
export function Pill({ label, tone = "primary", style }: { label: string; tone?: PillTone; style?: StyleProp<TextStyle> }) {
  const p = PILL[tone];
  return (
    <Text
      style={[
        styles.pill,
        { backgroundColor: p.bg, color: p.fg },
        p.border ? { borderWidth: 1, borderColor: p.border } : null,
        style,
      ]}
    >
      {label}
    </Text>
  );
}

export function VerifiedBadge({ label, onDark }: { label: string; onDark?: boolean }) {
  return (
    <View style={[styles.badge, onDark && { backgroundColor: colors.surface }]}>
      <Icon name="verified" size={13} color={colors.verified} />
      <Text style={{ color: colors.verified, fontSize: 12, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionLabel({ children }: PropsWithChildren) {
  return <Text style={[type.label, { marginBottom: space.sm }]}>{children}</Text>;
}

/** 아래에서 올라오는 시트. 배경을 누르거나 뒤로가기로 닫힌다 */
export function Sheet({ visible, onClose, title, children }: PropsWithChildren<{ visible: boolean; onClose: () => void; title: string }>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.sheetRoot}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={title} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) + space.sm }]} accessibilityViewIsModal>
          <View style={styles.handle} />
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: space.lg, paddingTop: space.xl - 4, paddingBottom: 40, gap: space.lg - 2 },
  header: { flexDirection: "row", alignItems: "flex-end", gap: space.md },
  button: {
    minHeight: 50,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl - 4,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: space.sm,
  },
  buttonSm: { minHeight: 40, paddingHorizontal: space.md + 2 },
  buttonLabel: { fontSize: 15, fontWeight: "700" },
  lifted: { shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 11, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  chip: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
  },
  pill: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: "700",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.primaryTint,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: colors.line },
  sheetRoot: { flex: 1, justifyContent: "flex-end", backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: space.xl - 4,
    paddingTop: space.sm + 2,
    gap: space.md + 2,
  },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line },
});
