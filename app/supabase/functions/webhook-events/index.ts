import { createClient } from "npm:@supabase/supabase-js@2.33.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") ?? "";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

function isRecord(x: unknown): x is Record<string, unknown> {
  return x !== null && typeof x === "object" && !Array.isArray(x);
}

Deno.serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    const incomingSecret = req.headers.get("x-webhook-secret") ?? "";
    if (WEBHOOK_SECRET) {
      if (!incomingSecret || incomingSecret !== WEBHOOK_SECRET) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    const contentType = req.headers.get("content-type") ?? "";
    let payload: unknown;
    if (contentType.includes("application/json")) {
      payload = await req.json();
    } else {
      const text = await req.text();
      try {
        payload = text ? JSON.parse(text) : {};
      } catch {
        payload = { raw: text };
      }
    }

    const p = isRecord(payload) ? payload : { _nonObject: payload };

    const source =
      (typeof p.source === "string" && p.source) ||
      (typeof p.origin === "string" && p.origin) ||
      (typeof p.app === "string" && p.app) ||
      (typeof p.service === "string" && p.service) ||
      null;

    const event_type =
      (typeof p.type === "string" && p.type) ||
      (typeof p.event === "string" && p.event) ||
      (typeof p.event_type === "string" && p.event_type) ||
      (typeof p.name === "string" && p.name) ||
      null;

    const { error } = await supabase.from("webhook_events").insert({
      source,
      event_type,
      payload: p,
    });

    if (error) {
      console.error("Insert error:", error);
      return new Response(JSON.stringify({ error: "DB insert failed", detail: error.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ status: "ok" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    console.error("Unhandled error:", err);
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
