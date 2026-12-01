
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { username } = await req.json();
    
    if (!username) {
      return new Response(
        JSON.stringify({ error: 'Username is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const hindsightApiKey = Deno.env.get('HINDSIGHT_API_KEY');
    if (!hindsightApiKey) {
      console.error('HINDSIGHT_API_KEY not found in environment variables');
      return new Response(
        JSON.stringify({ error: 'API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const baseUrl = Deno.env.get("INSTAGRAM_SERVICE_URL") ?? "http://localhost:8080";
    
    // Queue the full ingest via POST /ingest/{username}
    console.log(`Queuing ingest for @${username}...`);
    const ingestResponse = await fetch(`${baseUrl}/ingest/${encodeURIComponent(username)}`, {
      method: 'POST',
      headers: {
        'X-API-Key': hindsightApiKey,
      },
    });

    if (!ingestResponse.ok) {
      const errorText = await ingestResponse.text();
      console.error(`Ingest request failed: ${ingestResponse.status}`, errorText);
      
      let detail = 'Failed to queue ingest';
      try {
        const parsed = JSON.parse(errorText);
        detail = parsed.detail || detail;
      } catch {}

      return new Response(
        JSON.stringify({ error: detail, details: errorText }),
        { status: ingestResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const ingestResult = await ingestResponse.json();
    console.log(`[ingest] ${ingestResponse.status} → ${JSON.stringify(ingestResult)}`);

    return new Response(
      JSON.stringify({ 
        success: true,
        status: ingestResult.status,
        queue_size: ingestResult.queue_size,
        message: `Ingest queued for @${username}` 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in analyze-instagram-account function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
