/**
 * 런타임 버전(fingerprint) 계산 설정 — app.json 의 runtimeVersion.policy = "fingerprint".
 *
 * 기본 프리셋 'balanced' 의 제외 항목에 ExpoConfigExtraSection 을 더한다.
 * app.json 의 extra 는 JS 에서만 읽는 값(projectId · criticalIndex)이라 네이티브 코드와 무관하다.
 * 이것을 빼지 않으면 긴급 업데이트 표시(extra.criticalIndex)를 올릴 때마다 런타임 버전이 바뀌어,
 * 정작 그 업데이트가 이미 설치된 앱에 전달되지 않는다.
 * (sourceSkips 를 지정하면 프리셋 값을 대체하므로 balanced 항목을 그대로 적어 둔다)
 *
 * @type {import('expo/fingerprint').Config}
 */
module.exports = {
  sourceSkips: [
    // balanced 프리셋 기본값
    "PackageJsonAndroidAndIosScriptsIfNotContainRun",
    "ExpoConfigVersions",
    "ExpoConfigRuntimeVersionIfString",
    "EasJson",
    "Easignore",
    "AutolinkingConfigPaths",
    // 추가
    "ExpoConfigExtraSection",
  ],
};
