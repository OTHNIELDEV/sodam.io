#!/usr/bin/env node
/**
 * OTA 업데이트 배포 (EAS Update). apps/mobile 에서 실행한다.
 *
 *   pnpm ota --channel preview --message "대화방 키보드 수정"
 *   pnpm ota --channel production --message "번역 표시 오류 수정" --critical
 *
 * --critical: app.json 의 extra.criticalIndex 를 1 올린 뒤 배포한다.
 *   운영 앱은 이 값이 실행 중인 버전보다 큰 업데이트를 '긴급'으로 보고 다음 실행을 기다리지 않고 적용한다
 *   (대화방 밖에서, 앱을 막 열거나 돌아온 순간에만 — src/lib/updates.ts).
 *   올린 값은 이후 빌드·업데이트의 기준이 되므로 배포 후 app.json 을 반드시 커밋한다.
 *   배포가 실패하면 값을 되돌린다.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    channel: { type: "string" },
    message: { type: "string" },
    critical: { type: "boolean", default: false },
  },
});

const CHANNELS = ["development", "preview", "production"];
if (!values.channel || !CHANNELS.includes(values.channel) || !values.message?.trim()) {
  console.error(`사용법: pnpm ota --channel <${CHANNELS.join("|")}> --message "<변경 내용>" [--critical]`);
  process.exit(1);
}

const appJsonPath = join(dirname(fileURLToPath(import.meta.url)), "..", "app.json");
const original = readFileSync(appJsonPath, "utf8");

let message = values.message.trim();
if (values.critical) {
  const config = JSON.parse(original);
  config.expo.extra ??= {};
  const next = (Number(config.expo.extra.criticalIndex) || 0) + 1;
  config.expo.extra.criticalIndex = next;
  writeFileSync(appJsonPath, `${JSON.stringify(config, null, 2)}\n`);
  message = `[긴급 #${next}] ${message}`;
  console.log(`긴급 업데이트: extra.criticalIndex → ${next}`);
}

const result = spawnSync("npx", ["eas-cli@latest", "update", "--channel", values.channel, "--message", message], {
  cwd: dirname(appJsonPath),
  stdio: "inherit",
});

if (result.status !== 0) {
  if (values.critical) {
    writeFileSync(appJsonPath, original);
    console.error("배포 실패: extra.criticalIndex 를 되돌렸습니다.");
  }
  process.exit(result.status ?? 1);
}

if (values.critical) {
  console.log("\n배포 완료. app.json 의 criticalIndex 변경을 커밋하세요:");
  console.log('  git add apps/mobile/app.json && git commit -m "긴급 업데이트 번호 올림"');
}
