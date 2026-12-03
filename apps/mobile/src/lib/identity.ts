import { callFunction } from "./supabase";

export type IdentityMethod = "kr_phone" | "passport_ekyc";

/**
 * 본인확인 사업자 연동 지점. 사업자(국내 휴대폰 본인확인 / 베트남 eKYC)가 정해지면
 * 사업자 SDK 또는 WebView 흐름에서 받은 일회용 토큰을 반환하도록 구현한다.
 * 개발 빌드에서는 Edge Function 의 mock 사업자 형식("국가:생년월일:식별자")을 쓴다.
 */
async function obtainProviderToken(method: IdentityMethod): Promise<string> {
  if (__DEV__) {
    const country = method === "kr_phone" ? "KR" : "VN";
    return `${country}:1996-05-20:dev-${Math.random().toString(36).slice(2, 10)}`;
  }
  throw new Error("identity_provider_not_configured");
}

export async function verifyIdentity(method: IdentityMethod) {
  const token = await obtainProviderToken(method);
  return await callFunction<{ verified: boolean; country: string }>("verify-identity", { method, token });
}
