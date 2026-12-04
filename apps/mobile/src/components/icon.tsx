import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ColorValue } from "react-native";

/** 앱 전체에서 쓰는 아이콘 — iOS 는 SF Symbols, Android·웹은 Material Symbols */
const ICONS = {
  heart: { ios: "heart.fill", android: "favorite", web: "favorite" },
  close: { ios: "xmark", android: "close", web: "close" },
  send: { ios: "paperplane", android: "send", web: "send" },
  arrowUp: { ios: "arrow.up", android: "arrow_upward", web: "arrow_upward" },
  arrowDown: { ios: "arrow.down", android: "arrow_downward", web: "arrow_downward" },
  back: { ios: "chevron.left", android: "arrow_back", web: "arrow_back" },
  chevron: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  more: { ios: "ellipsis", android: "more_vert", web: "more_vert" },
  translate: { ios: "character.bubble", android: "translate", web: "translate" },
  verified: { ios: "checkmark.shield.fill", android: "verified_user", web: "verified_user" },
  shieldAlert: { ios: "exclamationmark.shield", android: "gpp_maybe", web: "gpp_maybe" },
  alert: { ios: "exclamationmark.circle", android: "error", web: "error" },
  lock: { ios: "lock.fill", android: "lock", web: "lock" },
  globe: { ios: "globe", android: "language", web: "language" },
  bulb: { ios: "lightbulb", android: "lightbulb", web: "lightbulb" },
  sun: { ios: "sun.max", android: "wb_sunny", web: "wb_sunny" },
  check: { ios: "checkmark", android: "check", web: "check" },
  scale: { ios: "equal.circle", android: "balance", web: "balance" },
  chat: { ios: "bubble.left", android: "chat_bubble", web: "chat_bubble" },
} as const satisfies Record<string, SymbolViewProps["name"]>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: ColorValue }) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}
