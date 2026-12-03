/** 서비스 UI 언어. 1차 시장: 한국·베트남, 공용어: 영어. 2차: 일본어. */
export const UI_LOCALES = ["ko", "vi", "en"] as const;
export type UiLocale = (typeof UI_LOCALES)[number];
export const DEFAULT_LOCALE: UiLocale = "ko";

/** 대화·번역 대상 언어(ISO 639-1). 프로필의 사용 언어/학습 언어에 쓴다. */
export const CHAT_LANGUAGES = {
  ko: { native: "한국어", en: "Korean" },
  vi: { native: "Tiếng Việt", en: "Vietnamese" },
  en: { native: "English", en: "English" },
  ja: { native: "日本語", en: "Japanese" },
} as const;
export type ChatLanguage = keyof typeof CHAT_LANGUAGES;

export function isUiLocale(value: string | undefined | null): value is UiLocale {
  return !!value && (UI_LOCALES as readonly string[]).includes(value);
}
