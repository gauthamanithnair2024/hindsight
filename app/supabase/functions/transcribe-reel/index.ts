import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const ASSEMBLYAI_API = "https://api.assemblyai.com/v2";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("ASSEMBLYAI_API_KEY");
    if (!apiKey) {
      console.error("ASSEMBLYAI_API_KEY not set");
      return new Response(
        JSON.stringify({ error: "Transcription service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const { cdn_link: audioUrl, instagram_post_id: instagramPostId } = body as {
      cdn_link?: string;
      instagram_post_id?: string;
    };

    if (!audioUrl || typeof audioUrl !== "string") {
      return new Response(
        JSON.stringify({ error: "cdn_link is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const submitRes = await fetch(`${ASSEMBLYAI_API}/transcript`, {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        audio_url: audioUrl,
        language_detection: true,
        speech_models: ["universal-2"],
      }),
    });

    if (!submitRes.ok) {
      const errText = await submitRes.text();
      console.error("AssemblyAI submit error", submitRes.status, errText);
      return new Response(
        JSON.stringify({
          error: "Failed to submit for transcription",
          details: errText,
        }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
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
    let result: { text?: string; error?: string } = submitData;
    const maxPolls = 60;
    const pollIntervalMs = 3000;

    for (let i = 0; i < maxPolls; i++) {
      if (status === "completed") {
        break;
      }
      if (status === "error") {
        return new Response(
          JSON.stringify({
            error: "Transcription failed",
            details: result.error || "Unknown error",
          }),
          {
            status: 502,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      await new Promise((r) => setTimeout(r, pollIntervalMs));
      const pollRes = await fetch(`${ASSEMBLYAI_API}/transcript/${transcriptId}`, {
        headers: { Authorization: apiKey },
      });
      if (!pollRes.ok) {
        const errText = await pollRes.text();
        console.error("AssemblyAI poll error", pollRes.status, errText);
        return new Response(
          JSON.stringify({ error: "Failed to get transcript status" }),
          {
            status: 502,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      result = await pollRes.json();
      status = (result as { status?: string }).status ?? status;
    }

    if (status !== "completed" || !result.text) {
      return new Response(
        JSON.stringify({
          error: "Transcription timed out or incomplete",
          status,
        }),
        {
          status: 504,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const transcriptText = result.text as string;

    if (instagramPostId && typeof instagramPostId === "string") {
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (serviceKey) {
        const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        });
        const { error: updateError } = await supabaseAdmin
          .from("instagram_posts")
          .update({ transcript: transcriptText })
          .eq("id", instagramPostId);
        if (updateError) {
          console.error("Failed to save transcript to instagram_posts", updateError);
        }
      }
    }

    return new Response(
      JSON.stringify({ text: transcriptText }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("transcribe-reel error", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: "Internal server error", details: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
