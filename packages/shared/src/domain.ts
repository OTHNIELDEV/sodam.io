/**
 * DB enum과 1:1로 맞춘 도메인 상수. (supabase/migrations 의 create type 과 동기화)
 */
export const INTENTS = ["language_exchange", "friendship", "dating"] as const;
export type Intent = (typeof INTENTS)[number];

export const INTENT_LABELS: Record<Intent, { ko: string; vi: string; en: string }> = {
  language_exchange: { ko: "언어 교환", vi: "Trao đổi ngôn ngữ", en: "Language exchange" },
  friendship: { ko: "친구", vi: "Bạn bè", en: "Friendship" },
  dating: { ko: "연애", vi: "Hẹn hò", en: "Dating" },
};

export const MESSAGE_TYPES = ["text", "image", "voice", "system"] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

export const SAFETY_FLAGS = ["money_request", "external_messenger", "sexual_coercion"] as const;
export type SafetyFlag = (typeof SAFETY_FLAGS)[number];

export const REPORT_REASONS = [
  "spam",
  "scam",
  "sexual",
  "harassment",
  "underage",
  "fake_profile",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** 제재 단계: 경고 → 7일 정지 → 영구 정지 (제안서 8장) */
export const SANCTION_TYPES = ["warning", "suspend_7d", "permanent_ban"] as const;
export type SanctionType = (typeof SANCTION_TYPES)[number];

/** 안전 경고 배너 문구 (제안서 11장 '말투와 문구') */
export const SAFETY_WARNINGS: Record<SafetyFlag, { ko: string; vi: string; en: string }> = {
  money_request: {
    ko: "상대가 송금을 요청했어요. 만난 적 없는 사람에게는 돈을 보내지 마세요.",
    vi: "Đối phương đang yêu cầu chuyển tiền. Đừng gửi tiền cho người bạn chưa từng gặp.",
    en: "This person asked for money. Never send money to someone you haven't met.",
  },
  external_messenger: {
    ko: "외부 메신저로 옮기자는 요청이 있어요. 소담 밖에서는 신고와 보호가 어려워요.",
    vi: "Có yêu cầu chuyển sang ứng dụng nhắn tin khác. Bên ngoài SODAM, chúng tôi khó bảo vệ bạn.",
    en: "They asked to move to another messenger. We can't protect you outside SODAM.",
  },
  sexual_coercion: {
    ko: "불편한 요구를 받았다면 언제든 차단하고 신고할 수 있어요.",
    vi: "Nếu bạn nhận được yêu cầu khiến bạn khó chịu, hãy chặn và báo cáo bất cứ lúc nào.",
    en: "If something makes you uncomfortable, you can block and report at any time.",
  },
};
