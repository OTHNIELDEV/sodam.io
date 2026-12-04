import { decidePhoto, type PhotoVerdict, sniffImageType } from "./photo-policy.ts";

function eq(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}
const v = (decision: PhotoVerdict["decision"], labels: PhotoVerdict["labels"] = []): PhotoVerdict => ({
  decision,
  labels,
  summary: "",
});

Deno.test("깨끗한 사진은 자동 승인", () => {
  eq(decidePhoto(v("approve"), true), { status: "approved", reason: null, queue: null, priority: 5 });
});
Deno.test("판정 없음(거절·오류)은 운영자에게", () => {
  eq(decidePhoto(null, false).status, "pending");
  eq(decidePhoto(null, false).queue, "open");
});
Deno.test("미성년 의심은 AI 가 승인해도 사람이 본다 (우선순위 1)", () => {
  eq(decidePhoto(v("approve", ["possible_minor"]), false), { status: "pending", reason: null, queue: "open", priority: 1 });
  eq(decidePhoto(v("reject", ["possible_minor", "nudity"]), false).status, "pending");
});
Deno.test("타인·연예인 사진 의심은 자동 반려하지 않는다", () => {
  eq(decidePhoto(v("reject", ["different_person"]), false).status, "pending");
  eq(decidePhoto(v("approve", ["celebrity_or_stock"]), false).status, "pending");
});
Deno.test("노출·연락처는 자동 반려 + 감사 기록", () => {
  eq(decidePhoto(v("reject", ["nudity"]), false), { status: "rejected", reason: "explicit", queue: "audit", priority: 3 });
  eq(decidePhoto(v("approve", ["contact_info"]), false).reason, "contact_info");
  eq(decidePhoto(v("reject", ["hate_symbol", "contact_info"]), false).reason, "violent_or_hateful");
});
Deno.test("위반 라벨이어도 AI 가 확신 없으면(review) 사람에게", () => {
  eq(decidePhoto(v("review", ["sexual"]), false).status, "pending");
});
Deno.test("대표 사진은 얼굴이 보여야 한다", () => {
  eq(decidePhoto(v("approve", ["no_person"]), true).status, "pending");
  eq(decidePhoto(v("approve", ["no_person"]), false).status, "approved");
  eq(decidePhoto(v("approve", ["multiple_people"]), false).status, "approved");
});
Deno.test("위반 라벨 없는 reject 는 사람에게", () => {
  eq(decidePhoto(v("reject"), false).status, "pending");
});
Deno.test("모르는 라벨은 무시", () => {
  eq(decidePhoto({ decision: "approve", labels: ["whatever" as never], summary: "" }, false).status, "approved");
});
Deno.test("파일 형식은 앞부분으로 판별", () => {
  eq(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  eq(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  eq(sniffImageType(new TextEncoder().encode("RIFF0000WEBPVP8 ")), "image/webp");
  eq(sniffImageType(new TextEncoder().encode("<svg></svg>")), null);
});
