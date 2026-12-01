import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { username } = await req.json();
    
    if (!username) {
      return new Response(
        JSON.stringify({ error: 'Username is required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    const youtubeApiKey = Deno.env.get('YOUTUBE_API_KEY');
    if (!youtubeApiKey) {
      console.error('YOUTUBE_API_KEY not found in environment variables');
      return new Response(
        JSON.stringify({ error: 'YouTube API key not configured' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    const baseUrl = Deno.env.get("YOUTUBE_SERVICE_URL") ?? "http://localhost:8080";
    
    // Start the background analysis task without awaiting
    console.log(`Starting background analysis for YouTube channel: ${username}...`);
    
    // Fire and forget request to the YouTube analysis service
    fetch(`${baseUrl}/analyse/@${username}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${youtubeApiKey}`,
        'Content-Type': 'application/json',
      },
    }).then(async (response) => {
      if (response.ok) {
        const result = await response.json();
        console.log(`YouTube analysis completed for ${username}:`, result);
      } else {
        console.error(`YouTube analysis failed for ${username}: ${response.status}`);
        const errorText = await response.text();
        console.error('Error response:', errorText);
      }
    }).catch(error => {
      console.error(`Error in background YouTube analysis for ${username}:`, error);
    });

    return new Response(
      JSON.stringify({ 
        success: true,
        message: `YouTube analysis started for ${username}` 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Error in analyze-youtube-account function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error'
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        details: errorMessage 
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});