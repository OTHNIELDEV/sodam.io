/**
 * 소담(SODAM) 브랜드 토큰 — 제안서 11장 '시각 아이덴티티' 기준.
 * 웹(Tailwind)과 앱(React Native StyleSheet)이 같은 값을 쓰도록 한 곳에서 관리한다.
 */
export const brand = {
  name: { ko: "소담", latin: "SODAM" },
  colors: {
    /** 주색: 딥 그린 — 데이팅 앱의 핑크·레드와 구분, 신뢰감 */
    primary: "#1F4D45",
    primaryHover: "#173B35",
    /** 보조색: 살구 — 주요 버튼 강조 */
    accent: "#F4A261",
    accentHover: "#E98F4A",
    /** 바탕·글자 — 긴 대화 화면의 눈 피로를 줄이는 크림/잉크 */
    cream: "#FAF5EC",
    ink: "#1C1C1C",
    inkMuted: "#5B5B57",
    line: "#E6DECF",
    surface: "#FFFFFF",
    danger: "#B42318",
    warningBg: "#FFF4E5",
    verified: "#2E7D6B",
  },
  fonts: {
    ko: "Pretendard",
    vi: "Be Vietnam Pro",
    ja: "Noto Sans JP",
  },
  radius: { sm: 8, md: 14, lg: 22, pill: 999 },
} as const;

export type BrandColor = keyof typeof brand.colors;
