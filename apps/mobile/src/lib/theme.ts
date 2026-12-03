import { brand } from "@sodam/shared";
import { StyleSheet } from "react-native";

/**
 * 브랜드 토큰(@sodam/shared) + 앱 화면용 보조색.
 * 보조색은 디자인 캔버스 목업(소담 채팅앱 인터랙티브 목업)과 같은 값 — 대비 4.5:1 이상으로 고른 것.
 */
export const colors = {
  ...brand.colors,
  primaryTint: "#E4EDE9", // 번역 블록·의도 칩 배경
  primaryTintLine: "#CFE0D9",
  accentTint: "#FCE9D9", // 문화 노트·공통 관심사
  accentInk: "#8A3B12", // 살구 배경 위 강조 글자
  noteInk: "#5C2A0E",
  sand: "#F1EADC", // 보조 칩·날짜 구분
  sandSoft: "#F4EEE2", // 덜 중요한 목록 행
  bubbleTheirs: "#F3F1EC", // 흰 대화방 위 상대 말풍선
  dashed: "#D8CDB8",
  warningLine: "#F4C38F",
  onPrimaryMuted: "#CFE0D9", // 딥그린 위 보조 글자
  onPrimaryFaint: "#BFD3CB",
  scrim: "rgba(28, 28, 28, 0.45)",
} as const;

export const radius = brand.radius;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** 사진이 없을 때 쓰는 프로필 바탕색 — 흰 글자 대비 4.5:1 이상 */
export const AVATAR_TONES = ["#B8563A", "#7A5C99", "#2F6F8F", "#8A6B2E", "#5E7D3A", "#2C5D7C", "#6B4E3D", "#4A6B5D", "#7B4B6A", "#3F5B8A"] as const;

export const type = StyleSheet.create({
  eyebrow: { fontSize: 12, fontWeight: "700", letterSpacing: 0.7, color: colors.primary },
  h1: { fontSize: 26, lineHeight: 32, fontWeight: "700", color: colors.ink, letterSpacing: -0.3 },
  h2: { fontSize: 20, fontWeight: "700", color: colors.ink },
  h3: { fontSize: 15, fontWeight: "700", color: colors.ink },
  body: { fontSize: 16, lineHeight: 23, color: colors.ink },
  muted: { fontSize: 14, lineHeight: 20, color: colors.inkMuted },
  small: { fontSize: 12, color: colors.inkMuted },
  label: { fontSize: 13, fontWeight: "700", color: colors.inkMuted },
});
