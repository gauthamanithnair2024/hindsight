import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { username } = await req.json();
    
    if (!username) {
      throw new Error('Username is required');
    }

    console.log(`Starting TikTok analysis for: ${username}`);
    
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get the account from social_accounts table
    const { data: socialAccount, error: socialAccountError } = await supabase
      .from('social_accounts')
      .select('*')
      .eq('username', username)
      .eq('platform', 'tiktok')
      .single();

    if (socialAccountError) {
      console.error('Error fetching social account:', socialAccountError);
      throw new Error(`Account not found: ${username}`);
    }

    console.log('Social account found:', socialAccount);

    // Make API call to TikTok analysis server
    const tiktokApiUrl = `${Deno.env.get('TIKTOK_SERVICE_URL') ?? 'http://localhost:8000'}/add-account`;
    
    const requestBody = {
      username: username,
      action: socialAccount.platform_user_id ? 'update' : 'initialize'
    };

    console.log('Making TikTok API request:', requestBody);

    const tiktokResponse = await fetch(tiktokApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });

    if (!tiktokResponse.ok) {
      throw new Error(`TikTok API error: ${tiktokResponse.status} ${tiktokResponse.statusText}`);
    }

    const tiktokData = await tiktokResponse.json();
    console.log('TikTok API response:', tiktokData);

    // Update social_accounts with platform_user_id if received
    if (tiktokData.platform_user_id && !socialAccount.platform_user_id) {
      const { error: updateError } = await supabase
        .from('social_accounts')
        .update({ platform_user_id: tiktokData.platform_user_id })
        .eq('id', socialAccount.id);

      if (updateError) {
        console.error('Error updating social account with platform_user_id:', updateError);
      } else {
        console.log('Updated social account with platform_user_id:', tiktokData.platform_user_id);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `TikTok analysis ${tiktokData.action} for @${username}`,
        data: tiktokData
      }),
      { 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );

  } catch (error) {
    console.error('TikTok analysis error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error'
    
    return new Response(
      JSON.stringify({
        success: false,
        error: errorMessage
      }),
      {
        status: 500,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );
  }
});