import { brand } from "@sodam/shared";
import { StyleSheet } from "react-native";

export const colors = brand.colors;
export const radius = brand.radius;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const type = StyleSheet.create({
  h1: { fontSize: 26, fontWeight: "700", color: colors.primary, letterSpacing: -0.3 },
  h2: { fontSize: 20, fontWeight: "700", color: colors.ink },
  body: { fontSize: 16, lineHeight: 23, color: colors.ink },
  muted: { fontSize: 14, lineHeight: 20, color: colors.inkMuted },
  small: { fontSize: 12, color: colors.inkMuted },
});
