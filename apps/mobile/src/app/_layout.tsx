import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SessionProvider, useAccount } from "@/lib/session";
import { colors } from "@/lib/theme";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </SessionProvider>
  );
}

/**
 * 가입 퍼널 = 제안서 5장 MVP 한 줄기의 앞부분
 *   로그인 → 본인인증(성인·중복가입 확인) → 프로필 → 메인 탭
 * "인증 전에는 프로필 열람도 불가" — 화면 가드와 RLS 가 같은 조건을 본다.
 */
function RootNavigator() {
  const { session, user, profile, loading } = useAccount();

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);
  if (loading) return null;

  const signedIn = !!session;
  // 정지(미성년 확인 등)·영구정지 계정은 정지 안내만 본다. 본인인증을 다시 하게 두지 않는다
  const suspended = user?.status === "suspended" || user?.status === "banned";
  const verified = !!user?.adult_verified_at && user.status === "active";
  const ready = signedIn && verified && !!profile;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream } }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && suspended}>
        <Stack.Screen name="suspended" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !suspended && !verified}>
        <Stack.Screen name="onboarding/verify" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && verified && !profile}>
        <Stack.Screen name="onboarding/profile" />
      </Stack.Protected>
      <Stack.Protected guard={ready}>
        <Stack.Screen name="(tabs)" />
        {/* 대화방은 자체 헤더(상대 · 현지 시각 · 번역 토글 · 신고)를 그린다 */}
        <Stack.Screen name="chat/[id]" />
        {/* 운영자 사진 검수 — 진입 버튼은 운영자에게만 보이고, 데이터 접근은 DB 가 운영자인지 확인한다 */}
        <Stack.Screen name="admin/photos" />
        <Stack.Screen name="admin/accounts" />
        <Stack.Screen name="admin/pricing" />
      </Stack.Protected>
    </Stack>
  );
}
