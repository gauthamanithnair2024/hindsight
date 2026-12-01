export type ApiKeyAuthResult =
  | { ok: true; userId: string; apiKeyId: string }
  | { ok: false; status: number; error: string };

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", enc);
  return toHex(digest);
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.get("Authorization") ?? req.headers.get("authorization");
  if (!auth) return null;
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

export function isLikelyApiKey(token: string): boolean {
  return token.startsWith("hs_live_") || token.startsWith("hs_test_");
}

export function isLikelyJwt(token: string): boolean {
  // Very lightweight check; full verification is done via Supabase auth.getUser()
  return token.split(".").length === 3 && token.length > 40;
}

export async function verifyApiKey(
  supabase: any,
  rawToken: string,
): Promise<ApiKeyAuthResult> {
  if (!rawToken || !isLikelyApiKey(rawToken)) {
    return { ok: false, status: 401, error: "Missing or invalid API key" };
  }

  const keyHash = await sha256Hex(rawToken);
  const { data, error } = await supabase
    .from("api_keys")
    .select("id, user_id, revoked_at")
    .eq("key_hash", keyHash)
    .limit(1)
    .maybeSingle();

  if (error) {
    return { ok: false, status: 500, error: "Failed to verify API key" };
  }
  if (!data || data.revoked_at) {
    return { ok: false, status: 401, error: "Invalid API key" };
  }

  // Best-effort update of last_used_at (ignore errors)
  await supabase
    .from("api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", data.id);

  return { ok: true, apiKeyId: data.id as string, userId: data.user_id as string };
}

