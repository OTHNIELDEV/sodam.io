/**
 * 사진 검수 규칙 — AI 판정을 받아 최종 상태를 정한다. AI 가 'approve' 라고 해도 여기서 막을 수 있다.
 *   · 자동 반려: 노출·성적·폭력·혐오 상징·연락처/QR (명백한 정책 위반, 사용자가 다른 사진으로 바꾸면 됨)
 *   · 사람만 판단: 미성년 의심 · 타인/연예인/스톡 사진 의심 — AI 가 혼자 반려하지 않는다
 *   · 대표 사진(맨 앞)은 본인 얼굴이 보여야 하므로 얼굴 없음·여러 명이면 사람 확인
 */
export const PHOTO_LABELS = [
  "nudity",
  "sexual",
  "violence_gore",
  "hate_symbol",
  "contact_info",
  "possible_minor",
  "different_person",
  "celebrity_or_stock",
  "screenshot_or_generated",
  "no_person",
  "face_not_visible",
  "multiple_people",
] as const;
export type PhotoLabel = (typeof PHOTO_LABELS)[number];

export interface PhotoVerdict {
  decision: "approve" | "reject" | "review";
  labels: PhotoLabel[];
  /** 운영자용 한국어 한 문장 */
  summary: string;
}

/** 사용자에게 보여 줄 반려 사유 (photos.rejection_reason). 'policy' 는 공통 안내 */
export type RejectionReason =
  | "explicit"
  | "violent_or_hateful"
  | "contact_info"
  | "face_not_visible"
  | "multiple_people"
  | "screenshot_or_generated"
  | "policy";

export interface PhotoOutcome {
  status: "approved" | "rejected" | "pending";
  /** status 가 rejected 일 때만 */
  reason: RejectionReason | null;
  /** 대기열에 남길지: 'open' = 운영자가 볼 것, 'audit' = 자동 반려 기록(처리 완료), null = 남기지 않음 */
  queue: "open" | "audit" | null;
  /** 1(긴급) ~ 5 */
  priority: number;
}

const AUTO_REJECT: ReadonlySet<PhotoLabel> = new Set(["nudity", "sexual", "violence_gore", "hate_symbol", "contact_info"]);
const MAIN_NEEDS_FACE: ReadonlySet<PhotoLabel> = new Set(["no_person", "face_not_visible", "multiple_people"]);

export function decidePhoto(verdict: PhotoVerdict | null, isMain: boolean): PhotoOutcome {
  // 판정 없음(거절·오류) → 사람이 본다
  if (!verdict) return { status: "pending", reason: null, queue: "open", priority: 2 };
  const labels = new Set(verdict.labels.filter((l) => (PHOTO_LABELS as readonly string[]).includes(l)));

  const review = (priority: number): PhotoOutcome => ({ status: "pending", reason: null, queue: "open", priority });

  if (labels.has("possible_minor")) return review(1);
  if (labels.has("different_person") || labels.has("celebrity_or_stock")) return review(2);
  if ([...labels].some((l) => AUTO_REJECT.has(l))) {
    // 노출이 있어도 AI 가 확신하지 못하면(review) 사람에게
    if (verdict.decision === "review") return review(2);
    return { status: "rejected", reason: autoRejectReason(labels), queue: "audit", priority: 3 };
  }
  if (labels.has("screenshot_or_generated")) return review(3);
  if (isMain && [...labels].some((l) => MAIN_NEEDS_FACE.has(l))) return review(4);
  if (verdict.decision === "approve") return { status: "approved", reason: null, queue: null, priority: 5 };
  // 위반 라벨 없이 reject/review → 확신이 없으니 사람에게
  return review(3);
}

function autoRejectReason(labels: Set<PhotoLabel>): RejectionReason {
  if (labels.has("nudity") || labels.has("sexual")) return "explicit";
  if (labels.has("violence_gore") || labels.has("hate_symbol")) return "violent_or_hateful";
  return "contact_info";
}

/** 파일 앞부분으로 이미지 형식 확인 (Content-Type 은 클라이언트가 정하므로 믿지 않는다) */
export function sniffImageType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}
