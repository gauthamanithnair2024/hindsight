import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { requireCronSecret } from "../_shared/internalAuth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = requireCronSecret(req, corsHeaders);
  if (denied) return denied;

  try {
    const hindsightApiKey = Deno.env.get("HINDSIGHT_API_KEY");
    if (!hindsightApiKey) {
      return new Response(
        JSON.stringify({ error: "HINDSIGHT_API_KEY not configured" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const response = await fetch(
      `${Deno.env.get("INSTAGRAM_SERVICE_URL") ?? "http://localhost:8080"}/ingest/queue`,
      { headers: { "X-API-Key": hindsightApiKey } }
    );

    if (!response.ok) {
      console.error("Hindsight API error:", response.status, await response.text());
      return new Response(
        JSON.stringify({ queue_size: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    return new Response(
      JSON.stringify({ queue_size: data.queue_size ?? 0 }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error checking ingest queue:", error);
    return new Response(
      JSON.stringify({ queue_size: 0 }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
