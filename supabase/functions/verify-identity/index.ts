/**
 * verify-identity — 가입 3요건 중 '실명·성인 인증' (제안서 5·8장)
 *   한국: 휴대폰 본인확인(PASS 등)  /  베트남: 신분증·여권 eKYC + 셀카 대조
 * 원칙: 신분증·셀카 원본과 이름은 저장하지 않는다. 성인 여부와 중복가입 식별 해시만 남긴다.
 *   (2025년 Tea 앱: 인증 이미지 7.2만 장 유출 후 스토어 삭제)
 *
 * 사업자는 '결정 사항'으로 남아 있어 어댑터 인터페이스만 고정했다.
 * IDENTITY_PROVIDER=mock 은 로컬(Supabase CLI) 전용이며 원격 환경에서는 거부된다.
 */
import { optionalEnv, requireEnv } from "../_shared/env.ts";
import { corsHeaders, hmacHex, json } from "../_shared/http.ts";
import { adminClient, HttpError, requireUser } from "../_shared/supabase.ts";

type Method = "kr_phone" | "passport_ekyc";

interface ProviderResult {
  /** 사업자가 주는 사람 고유 식별자 (한국: CI, 베트남: 신분증 번호 등). 해시 입력으로만 사용 */
  personKey: string;
  birthDate: string; // YYYY-MM-DD
  country: string; // ISO 3166-1 alpha-2
  providerRef: string;
}

interface IdentityProvider {
  verify(method: Method, token: string): Promise<ProviderResult>;
}

const providers: Record<string, IdentityProvider> = {
  mock: {
    verify(_method, token) {
      const url = requireEnv("SUPABASE_URL");
      if (!/localhost|127\.0\.0\.1|kong/.test(url)) {
        throw new HttpError(500, "mock_provider_forbidden_in_remote_env");
      }
      // token 형식: "<country>:<birthDate>:<personKey>"  예) "VN:1998-04-02:079198000001"
      const [country, birthDate, personKey] = token.split(":");
      return Promise.resolve({ country, birthDate, personKey, providerRef: `mock-${crypto.randomUUID()}` });
    },
  },
  // kr_pass: { verify: ... }   — 국내 휴대폰 본인확인 사업자 계약 후 구현
  // vn_ekyc: { verify: ... }   — 베트남 eKYC 사업자 계약 후 구현
};

function ageOn(birthDate: string, today = new Date()): number {
  const b = new Date(`${birthDate}T00:00:00Z`);
  let age = today.getUTCFullYear() - b.getUTCFullYear();
  const m = today.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const user = await requireUser(req);
    const { method, token } = (await req.json()) as { method: Method; token: string };
    if (!["kr_phone", "passport_ekyc"].includes(method) || !token) throw new HttpError(400, "bad_request");

    const provider = providers[optionalEnv("IDENTITY_PROVIDER", "mock")];
    if (!provider) throw new HttpError(500, "provider_not_configured");
    const result = await provider.verify(method, token);
    const db = adminClient();

    // 1차 시장(KR·VN) 확인
    const { data: market } = await db.from("markets").select("enabled").eq("code", result.country).maybeSingle();
    if (!market?.enabled) throw new HttpError(403, "market_not_available");

    const dedupeHash = await hmacHex(requireEnv("IDENTITY_HASH_KEY"), `${result.country}:${result.personKey}`);

    const record = async (verdict: "passed" | "failed") =>
      await db.from("verifications").insert({
        user_id: user.id,
        method,
        dedupe_hash: dedupeHash,
        result: verdict,
        provider_ref: result.providerRef,
        verified_at: verdict === "passed" ? new Date().toISOString() : null,
      });

    if (ageOn(result.birthDate) < 19) {
      await record("failed");
      throw new HttpError(403, "adults_only");
    }

    // 중복 가입 / 영구 정지 후 재가입 차단
    const { data: prior } = await db
      .from("verifications")
      .select("user_id")
      .eq("dedupe_hash", dedupeHash)
      .eq("result", "passed")
      .neq("user_id", user.id)
      .limit(1);
    if (prior && prior.length > 0) {
      await record("failed");
      throw new HttpError(409, "already_registered");
    }

    const { error } = await record("passed");
    if (error) throw new HttpError(500, error.message);
    await db
      .from("users")
      .update({ adult_verified_at: new Date().toISOString(), country: result.country })
      .eq("id", user.id);

    return json({ verified: true, country: result.country });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "internal_error" }, 500);
  }
});
