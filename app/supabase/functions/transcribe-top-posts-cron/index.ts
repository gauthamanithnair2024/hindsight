import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { requireCronSecret } from "../_shared/internalAuth.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ASSEMBLYAI_API = "https://api.assemblyai.com/v2";
const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 60;

/**
 * Cron: processes exactly 1 top untranscribed reel per run.
 * Run every 10 min = ~6/hour, ~25 posts in ~4 hours. Spaced out, low load.
 */
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = requireCronSecret(req, corsHeaders);
  if (denied) return denied;

  try {
    const apiKey = Deno.env.get("ASSEMBLYAI_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "ASSEMBLYAI_API_KEY not set" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    if (!serviceKey || !supabaseUrl) {
      return new Response(
        JSON.stringify({ error: "Service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: activeAccounts } = await supabase
      .from("social_accounts")
      .select("platform_user_id")
      .eq("status", "active")
      .not("platform_user_id", "is", null);
    const platformUserIds = (activeAccounts ?? [])
      .map((a) => (a as { platform_user_id: string }).platform_user_id)
      .filter(Boolean);
    if (platformUserIds.length === 0) {
      return new Response(
        JSON.stringify({ processed: 0, reason: "No active accounts" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: posts } = await supabase
      .from("instagram_posts")
      .select("id, cdn_link, views")
      .in("platform_user_id", platformUserIds)
      .eq("is_video_post", true)
      .not("cdn_link", "is", null)
      .is("transcript", null)
      .order("views", { ascending: false })
      .limit(1);

    if (!posts || posts.length === 0) {
      return new Response(
        JSON.stringify({ processed: 0, reason: "No untranscribed reels" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const post = posts[0];
    const cdnLink = post.cdn_link as string;
    const postId = post.id as string;

    const submitRes = await fetch(`${ASSEMBLYAI_API}/transcript`, {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        audio_url: cdnLink,
        language_detection: true,
        speech_models: ["universal-2"],
      }),
    });

    if (!submitRes.ok) {
      const errText = await submitRes.text();
      console.error("AssemblyAI submit error", submitRes.status, errText);
      return new Response(
        JSON.stringify({ error: "AssemblyAI submit failed", details: errText }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const submitData = await submitRes.json();
    const transcriptId = submitData.id;
    if (!transcriptId) {
      return new Response(
        JSON.stringify({ error: "No transcript id from AssemblyAI" }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let status = submitData.status;
    let result: { text?: string; status?: string; error?: string } = submitData;

    for (let i = 0; i < MAX_POLLS; i++) {
      if (status === "completed") break;
      if (status === "error") {
        return new Response(
          JSON.stringify({ error: "Transcription failed", details: result.error }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      const pollRes = await fetch(`${ASSEMBLYAI_API}/transcript/${transcriptId}`, {
        headers: { Authorization: apiKey },
      });
      if (!pollRes.ok) {
        const errText = await pollRes.text();
        return new Response(
          JSON.stringify({ error: "Poll failed", details: errText }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      result = await pollRes.json();
      status = (result as { status?: string }).status ?? status;
    }

    if (status !== "completed" || !result.text) {
      return new Response(
        JSON.stringify({ error: "Transcription timeout", status }),
        { status: 504, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { error: updateErr } = await supabase
      .from("instagram_posts")
      .update({ transcript: result.text })
      .eq("id", postId);

    if (updateErr) {
      console.error("Failed to save transcript", updateErr);
      return new Response(
        JSON.stringify({ error: "Failed to save transcript", details: updateErr.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("transcribe-top-posts-cron: processed post", postId);
    return new Response(
      JSON.stringify({ processed: 1, postId }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("transcribe-top-posts-cron error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error", details: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
