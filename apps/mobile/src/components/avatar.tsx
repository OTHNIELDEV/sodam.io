import { Image } from "expo-image";
import { Text, View, type ViewStyle } from "react-native";
import { usePhoto } from "@/lib/photos";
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

/**
 * 프로필 아바타. seed 는 사용자 id: 볼 수 있는 대표 사진이 있으면 사진, 없으면(검수 전·사진 없음) 모노그램.
 * 이름이 바로 옆에 있으므로 장식으로 보고 스크린리더에서 숨긴다.
 */
export function Avatar({ seed, name, size = 48, style }: { seed: string; name: string; size?: number; style?: ViewStyle }) {
  const photo = usePhoto(seed);
  if (photo) {
    return (
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={style}>
        <Image
          source={{ uri: photo }}
          contentFit="cover"
          transition={150}
          style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: toneFor(seed) }}
        />
      </View>
    );
  }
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
