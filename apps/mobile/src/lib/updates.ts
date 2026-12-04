import * as Updates from "expo-updates";
import { useEffect } from "react";
import { AppState } from "react-native";

/**
 * OTA 업데이트(EAS Update)를 언제 적용할지 — 빌드 프로필의 channel 로 나눈다 (apps/mobile/eas.json).
 *  - preview (내부 테스트): 내려받는 즉시 앱을 다시 시작한다. 수정 사항을 바로 확인하기 위해서
 *  - production 등 그 밖: 내려받아 두기만 하고 다음 실행 때 적용한다. 대화 중에 앱이 갑자기 재시작되지 않게
 * 실행할 때 확인하는 것은 기본 동작(checkAutomatically: ON_LOAD)이 맡고,
 * 여기서는 앱이 다시 앞으로 올 때도 확인해서, 며칠씩 종료하지 않고 쓰는 사람도 업데이트를 받게 한다.
 * 개발 빌드·Expo Go·웹에서는 expo-updates 가 꺼져 있어 아무것도 하지 않는다.
 */
const APPLY_IMMEDIATELY = Updates.channel === "preview";

/** Expo 업데이트 서버는 요청 수 제한이 있다. 앞으로 올 때마다가 아니라 이 간격으로만 확인 */
const CHECK_INTERVAL_MS = 10 * 60 * 1000;

let lastCheck = Date.now(); // 실행 직후는 기본 동작이 이미 확인 중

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

export function useOtaUpdates() {
  const { isUpdatePending } = Updates.useUpdates();

  useEffect(() => {
    if (!Updates.isEnabled) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void fetchIfAvailable();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (Updates.isEnabled && APPLY_IMMEDIATELY && isUpdatePending) void Updates.reloadAsync();
  }, [isUpdatePending]);
}
