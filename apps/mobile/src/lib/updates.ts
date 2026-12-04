import Constants from "expo-constants";
import { usePathname } from "expo-router";
import * as Updates from "expo-updates";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { colors } from "@/lib/theme";

/**
 * OTA 업데이트(EAS Update)를 언제 적용할지 — 빌드 프로필의 channel 로 나눈다 (apps/mobile/eas.json).
 *  - preview (내부 테스트): 내려받는 즉시 앱을 다시 시작한다. 수정 사항을 바로 확인하기 위해서
 *  - production 등 그 밖: 내려받아 두고 다음 실행 때 적용한다. 대화 중에 앱이 갑자기 재시작되지 않게.
 *    단 '긴급' 업데이트는 아래 조건에서 바로 적용한다 (isCritical · SAFE_WINDOW_MS)
 * 실행할 때 확인하는 것은 기본 동작(checkAutomatically: ON_LOAD)이 맡고,
 * 여기서는 앱이 다시 앞으로 올 때도 확인해서, 며칠씩 종료하지 않고 쓰는 사람도 업데이트를 받게 한다.
 * 개발 빌드·Expo Go·웹에서는 expo-updates 가 꺼져 있어 아무것도 하지 않는다.
 */
const APPLY_IMMEDIATELY = Updates.channel === "preview";

/** Expo 업데이트 서버는 요청 수 제한이 있다. 앞으로 올 때마다가 아니라 이 간격으로만 확인 */
const CHECK_INTERVAL_MS = 10 * 60 * 1000;

/**
 * 긴급 업데이트를 적용해도 되는 시간: 앱을 막 열었거나, 백그라운드에 1분 넘게 있다가 막 돌아온 뒤 15초.
 * 탭 화면이라도 인사 메시지 작성 시트·사진 올리기처럼 진행 중인 일이 있을 수 있어,
 * 사용자가 아직 아무것도 시작하지 않았을 이 순간에만 재시작한다. 놓치면 다음 기회(또는 다음 실행)를 기다린다.
 */
const SAFE_WINDOW_MS = 15 * 1000;
const AWAY_MS = 60 * 1000;

/** 재시작하면 하던 일을 잃는 화면: 대화방(작성 중 메시지) · 로그인(인증 코드) · 가입(본인인증·프로필 입력) */
function isSafeRoute(pathname: string) {
  return !pathname.startsWith("/chat/") && !pathname.startsWith("/onboarding") && pathname !== "/sign-in";
}

const launchedAt = Date.now();
let lastCheck = launchedAt; // 실행 직후는 기본 동작이 이미 확인 중

/**
 * 긴급 표시: 업데이트를 올릴 때 app.json 의 extra.criticalIndex 를 1 올린다 (`pnpm ota --critical`, scripts/publish-update.mjs).
 * 받은 업데이트의 값이 지금 실행 중인 버전보다 크면 긴급. 숫자를 비교하므로
 * 긴급(1) 다음에 일반 업데이트(그대로 1)가 나와도, 둘 다 못 받은 기기는 0 < 1 로 긴급임을 안다.
 * extra 는 런타임 버전 계산에서 빠져 있어(fingerprint.config.js) 이 값을 올려도 기존 빌드로 업데이트가 간다.
 */
type ManifestWithExtra = { extra?: { expoClient?: { extra?: { criticalIndex?: unknown } } } };

function criticalIndexOf(manifest: unknown): number | undefined {
  const value = (manifest as ManifestWithExtra | undefined)?.extra?.expoClient?.extra?.criticalIndex;
  return typeof value === "number" ? value : undefined;
}

const embeddedCriticalIndex = typeof Constants.expoConfig?.extra?.criticalIndex === "number" ? Constants.expoConfig.extra.criticalIndex : 0;

async function fetchIfAvailable() {
  if (Date.now() - lastCheck < CHECK_INTERVAL_MS) return;
  lastCheck = Date.now();
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (isAvailable) await Updates.fetchUpdateAsync(); // 끝나면 useUpdates 의 isUpdatePending 이 true 가 된다
  } catch {
    // 오프라인·서버 오류: 다음 기회에 다시 확인
  }
}

function reload() {
  // 스플래시와 같은 바탕색으로 잠깐 덮고 다시 시작
  return Updates.reloadAsync({ reloadScreenOptions: { backgroundColor: colors.cream, fade: true, spinner: { enabled: true, color: colors.primary, size: "small" } } }).catch(() => {});
}

export function useOtaUpdates() {
  const { isUpdatePending, currentlyRunning, downloadedUpdate } = Updates.useUpdates();
  const pathname = usePathname();
  const safeUntil = useRef(launchedAt + SAFE_WINDOW_MS);
  const backgroundAt = useRef<number | null>(null);

  useEffect(() => {
    if (!Updates.isEnabled) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        backgroundAt.current = Date.now();
      } else if (state === "active") {
        if (backgroundAt.current !== null && Date.now() - backgroundAt.current >= AWAY_MS) safeUntil.current = Date.now() + SAFE_WINDOW_MS;
        backgroundAt.current = null;
        void fetchIfAvailable();
      }
    });
    return () => sub.remove();
  }, []);

  const runningIndex = criticalIndexOf(currentlyRunning.manifest) ?? embeddedCriticalIndex;
  const isCritical = isUpdatePending && (criticalIndexOf(downloadedUpdate?.manifest) ?? 0) > runningIndex;

  useEffect(() => {
    if (!Updates.isEnabled || !isUpdatePending) return;
    if (APPLY_IMMEDIATELY) {
      void reload();
      return;
    }
    if (isCritical && Date.now() < safeUntil.current && isSafeRoute(pathname)) void reload();
  }, [isUpdatePending, isCritical, pathname]);
}
