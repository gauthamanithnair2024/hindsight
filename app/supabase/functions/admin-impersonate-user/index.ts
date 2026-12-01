import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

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
    const { userId } = await req.json();
    
    if (!userId) {
      return new Response(
        JSON.stringify({ error: 'User ID is required' }),
        { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Create admin supabase client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Check if the requesting user is an admin
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);
    
    if (userError || !user) {
      console.error('Error getting user:', userError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { 
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Verify admin status
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single();

    if (profileError || !profile?.is_admin) {
      console.error('Not an admin:', profileError);
      return new Response(
        JSON.stringify({ error: 'Admin access required' }),
        { 
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Get the target user's email and profile
    const { data: targetUser, error: targetUserError } = await supabaseAdmin.auth.admin.getUserById(userId);
    
    if (targetUserError || !targetUser.user) {
      console.error('Error getting target user:', targetUserError);
      return new Response(
        JSON.stringify({ error: 'Target user not found' }),
        { 
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Get the target user's profile to check their origin
    const { data: targetProfile, error: targetProfileError } = await supabaseAdmin
      .from('profiles')
      .select('origin')
      .eq('id', userId)
      .single();

    let redirectUrl = 'https://hindsight.social/dashboard';
    let whitelabelConfig = null;

    // If user has an origin, check for whitelabel configuration
    if (targetProfile?.origin) {
      const { data: configData } = await supabaseAdmin
        .from('whitelabel_configs')
        .select('subdomain_prefix, domain, deployment_url')
        .eq('origin', targetProfile.origin)
        .eq('is_active', true)
        .single();

      whitelabelConfig = configData;

      if (whitelabelConfig) {
        // Use deployment URL first, then custom domain, then subdomain
        if (whitelabelConfig.deployment_url) {
          redirectUrl = `${whitelabelConfig.deployment_url}/dashboard`;
        } else if (whitelabelConfig.domain) {
          redirectUrl = `https://${whitelabelConfig.domain}/dashboard`;
        } else if (whitelabelConfig.subdomain_prefix) {
          redirectUrl = `https://${whitelabelConfig.subdomain_prefix}.hindsight.social/dashboard`;
        }
      }
    }

    // Generate a magic link for the target user with correct redirect URL
    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: targetUser.user.email!,
      options: {
        redirectTo: redirectUrl
      }
    });

    console.log(`Generated magic link with redirect URL: ${redirectUrl}`);

    if (linkError) {
      console.error('Error generating magic link:', linkError);
      return new Response(
        JSON.stringify({ error: 'Failed to create impersonation session' }),
        { 
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Log the impersonation action
    console.log(`Admin ${user.email} impersonating user ${targetUser.user.email}`);

    return new Response(
      JSON.stringify({ 
        token: linkData.properties.action_link,
        targetDomain: whitelabelConfig ? redirectUrl : null,
        hasWhitelabel: !!whitelabelConfig,
        success: true 
      }),
      { 
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );

  } catch (error) {
    console.error('Error in admin-impersonate-user:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});