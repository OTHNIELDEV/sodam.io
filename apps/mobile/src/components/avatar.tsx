import { Text, View, type ViewStyle } from "react-native";
import { AVATAR_TONES } from "@/lib/theme";

/** 사용자 id 로 고정되는 바탕색 — 같은 사람은 어느 화면에서나 같은 색 */
export function toneFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(h) % AVATAR_TONES.length];
}

export function initialOf(name: string): string {
  return Array.from(name.trim())[0]?.toUpperCase() ?? "?";
}

/** 사진 검수 전·사진 없음일 때의 모노그램 아바타 (장식이므로 스크린리더에서 숨김) */
export function Avatar({ seed, name, size = 48, style }: { seed: string; name: string; size?: number; style?: ViewStyle }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: toneFor(seed), alignItems: "center", justifyContent: "center" },
        style,
      ]}
    >
      <Text style={{ color: "#FFFFFF", fontSize: Math.round(size * 0.4), fontWeight: "700" }}>{initialOf(name)}</Text>
    </View>
  );
}
