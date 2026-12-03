"use server";

import { createClient } from "@supabase/supabase-js";
import { INTENTS, isUiLocale } from "@sodam/shared";

export type WaitlistState = {
  status: "idle" | "success" | "invalid" | "error" | "unconfigured";
};

const COUNTRIES = ["KR", "VN"] as const; // 1차 시장
const GENDERS = ["female", "male", "nonbinary"] as const;

function pick<T extends string>(value: FormDataEntryValue | null, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/**
 * 사전 신청 — publishable(anon) 키로 insert 만 한다. 조회는 RLS 로 막혀 있다.
 * 서버 액션이라 키는 브라우저 번들에 들어가지 않지만, 들어가도 insert 외 권한은 없다.
 */
export async function joinWaitlist(_prev: WaitlistState, form: FormData): Promise<WaitlistState> {
  // 봇 차단용 숨은 필드
  if (form.get("company")) return { status: "success" };

  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const locale = String(form.get("locale") ?? "ko");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254 || form.get("consent") !== "on") {
    return { status: "invalid" };
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { status: "unconfigured" };

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await supabase.from("waitlist").insert({
    email,
    locale: isUiLocale(locale) ? locale : "ko",
    country: pick(form.get("country"), COUNTRIES),
    intent: pick(form.get("intent"), INTENTS),
    gender: pick(form.get("gender"), GENDERS),
    referrer: typeof form.get("ref") === "string" ? String(form.get("ref")).slice(0, 200) || null : null,
  });

  // 중복 이메일도 성공으로 응답: 특정 이메일의 신청 여부를 외부에서 알 수 없게 한다
  if (!error || error.code === "23505") return { status: "success" };
  console.error("waitlist insert failed", error.code);
  return { status: "error" };
}
