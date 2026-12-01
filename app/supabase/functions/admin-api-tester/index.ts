import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify the caller is an admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userId = user.id;

    // Check admin status via profiles table
    const adminClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } }
    );

    const { data: profile } = await adminClient
      .from('profiles')
      .select('is_admin')
      .eq('id', userId)
      .single();

    if (!profile?.is_admin) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { endpoint, method = 'GET', username } = await req.json();

    const baseUrl = Deno.env.get("INSTAGRAM_SERVICE_URL") ?? "http://localhost:8080";

    // Build the target URL based on the endpoint requested
    let targetUrl: string;
    switch (endpoint) {
      case 'health':
        targetUrl = `${baseUrl}/health`;
        break;
      case 'health-full':
        targetUrl = `${baseUrl}/`;
        break;
      case 'queue':
        targetUrl = `${baseUrl}/ingest/queue`;
        break;
      case 'combined':
        if (!username) {
          return new Response(JSON.stringify({ error: 'Username required for combined endpoint' }), {
            status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        targetUrl = `${baseUrl}/combined/${encodeURIComponent(username)}`;
        break;
      case 'summary':
        if (!username) {
          return new Response(JSON.stringify({ error: 'Username required for summary endpoint' }), {
            status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        targetUrl = `${baseUrl}/summary/${encodeURIComponent(username)}`;
        break;
      case 'ingest':
        if (!username) {
          return new Response(JSON.stringify({ error: 'Username required for ingest endpoint' }), {
            status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        targetUrl = `${baseUrl}/ingest/${encodeURIComponent(username)}`;
        break;
      case 'daily-update-api':
        targetUrl = `${baseUrl}/daily-update`;
        break;
      case 'update-inactive':
        // Trigger the update-inactive-accounts edge function internally
        const updateResult = await adminClient.functions.invoke('update-inactive-accounts', {
          body: {}
        });
        return new Response(JSON.stringify({
          endpoint: 'update-inactive (update-inactive-accounts)',
          status: updateResult.error ? 'error' : 'success',
          data: updateResult.data,
          error: updateResult.error?.message || null,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      case 'process-queue':
        // Trigger the process-account-queue edge function internally
        const processResult = await adminClient.functions.invoke('process-account-queue', {
          body: {}
        });
        return new Response(JSON.stringify({
          endpoint: 'process-queue (process-account-queue)',
          status: processResult.error ? 'error' : 'success',
          data: processResult.data,
          error: processResult.error?.message || null,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      default:
        return new Response(JSON.stringify({ error: `Unknown endpoint: ${endpoint}` }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }

    // Make the external API call
    const hindsightApiKey = Deno.env.get('HINDSIGHT_API_KEY');
    if (!hindsightApiKey) {
      return new Response(JSON.stringify({ error: 'HINDSIGHT_API_KEY not configured' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const startTime = Date.now();
    const apiMethod = (endpoint === 'ingest' || endpoint === 'daily-update-api') ? 'POST' : (method || 'GET');

    console.log(`[admin-api-tester] ${apiMethod} ${targetUrl}`);

    const response = await fetch(targetUrl, {
      method: apiMethod,
      headers: { 'X-API-Key': hindsightApiKey },
    });

    const elapsed = Date.now() - startTime;
    const responseText = await response.text();

    let responseData;
    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = responseText;
    }

    return new Response(JSON.stringify({
      endpoint,
      url: targetUrl,
      method: apiMethod,
      http_status: response.status,
      response_time_ms: elapsed,
      data: responseData,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('[admin-api-tester] Error:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Internal server error',
    }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
