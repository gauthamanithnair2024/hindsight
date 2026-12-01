// Guards for functions that must not be callable by the public.

const json = (body: unknown, status: number, corsHeaders: Record<string, string>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

/** Only other Edge Functions or the backend (holding the service-role key) may call this. */
export function requireServiceRole(req: Request, corsHeaders: Record<string, string>): Response | null {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const auth = req.headers.get("Authorization") ?? "";
  if (!serviceKey || auth !== `Bearer ${serviceKey}`) {
    return json({ error: "Unauthorized" }, 401, corsHeaders);
  }
  return null;
}

/**
 * Scheduled jobs. When CRON_SECRET is set, callers must send it in the x-cron-secret header
 * (add it to the pg_cron net.http_post headers). Unset keeps the old behaviour for existing deploys.
 */
export function requireCronSecret(req: Request, corsHeaders: Record<string, string>): Response | null {
  const secret = Deno.env.get("CRON_SECRET");
  if (secret && req.headers.get("x-cron-secret") !== secret) {
    return json({ error: "Unauthorized" }, 401, corsHeaders);
  }
  return null;
}
