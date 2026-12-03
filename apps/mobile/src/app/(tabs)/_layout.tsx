import { Tabs } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ColorValue } from "react-native";
import { t } from "@/lib/i18n";
import { colors } from "@/lib/theme";

type IconName = SymbolViewProps["name"];

function icon(name: IconName) {
  function TabIcon({ color }: { color: ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  }
  return TabIcon;
}

/** 화면 구성(탭 5개) — 제안서 5장: 오늘 · 탐색 · 대화 · 좋아요 · 내 정보 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("tabs.today"), tabBarIcon: icon({ ios: "sun.max", android: "wb_sunny", web: "wb_sunny" }) }} />
      <Tabs.Screen name="explore" options={{ title: t("tabs.explore"), tabBarIcon: icon({ ios: "globe.asia.australia", android: "travel_explore", web: "travel_explore" }) }} />
      <Tabs.Screen name="chats" options={{ title: t("tabs.chats"), tabBarIcon: icon({ ios: "bubble.left.and.bubble.right", android: "forum", web: "forum" }) }} />
      <Tabs.Screen name="likes" options={{ title: t("tabs.likes"), tabBarIcon: icon({ ios: "heart", android: "favorite", web: "favorite" }) }} />
      <Tabs.Screen name="me" options={{ title: t("tabs.me"), tabBarIcon: icon({ ios: "person.crop.circle", android: "person", web: "person" }) }} />
    </Tabs>
  );
}
