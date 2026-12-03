import type { PropsWithChildren } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, radius, space, type } from "@/lib/theme";

export function Screen({ children, scroll = true, title }: PropsWithChildren<{ scroll?: boolean; title?: string }>) {
  const body = (
    <>
      {title ? <Text style={[type.h1, { marginBottom: space.lg }]}>{title}</Text> : null}
      {children}
    </>
  );
  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      {scroll ? <ScrollView contentContainerStyle={styles.content}>{body}</ScrollView> : <View style={[styles.content, { flex: 1 }]}>{body}</View>}
    </SafeAreaView>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "accent" | "ghost";
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export function Button({ label, onPress, variant = "accent", loading, disabled, style }: ButtonProps) {
  const bg = variant === "primary" ? colors.primary : variant === "accent" ? colors.accent : "transparent";
  const fg = variant === "primary" ? colors.cream : variant === "accent" ? colors.ink : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        variant === "ghost" && { borderWidth: 1, borderColor: colors.line },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonLabel, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      <Text style={{ color: selected ? colors.cream : colors.ink, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function VerifiedBadge({ label }: { label: string }) {
  return (
    <View style={styles.badge}>
      <Text style={{ color: colors.verified, fontSize: 12, fontWeight: "600" }}>✓ {label}</Text>
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { padding: space.xl, paddingBottom: 120 },
  button: { borderRadius: radius.md, paddingVertical: 15, paddingHorizontal: space.xl, alignItems: "center" },
  buttonLabel: { fontSize: 16, fontWeight: "600" },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  badge: { flexDirection: "row", alignItems: "center", backgroundColor: "#E6F2EE", borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: colors.line },
});
