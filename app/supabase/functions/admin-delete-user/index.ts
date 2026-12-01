import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    // Initialize Supabase client with service role
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // Verify the requesting user is an admin
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { 
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Get the user from the auth header
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token)
    
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { 
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Check if user is admin
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single()

    if (profileError || !profile?.is_admin) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Admin access required' }),
        { 
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Parse request body
    const { userId } = await req.json()

    if (!userId) {
      return new Response(
        JSON.stringify({ error: 'User ID is required' }),
        { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // First get account IDs before deleting social accounts
    const { data: userAccounts } = await supabaseAdmin
      .from('social_accounts')
      .select('id')
      .eq('client_id', userId);

    const accountIds = userAccounts?.map(a => a.id) || [];

    // Delete account tags first (using the account IDs we just retrieved)
    if (accountIds.length > 0) {
      const { error: tagsError } = await supabaseAdmin
        .from('account_tags')
        .delete()
        .in('account_id', accountIds);

      if (tagsError) {
        console.error('Error deleting account tags:', tagsError);
      }
    }

    // Delete social accounts
    const { error: accountsError } = await supabaseAdmin
      .from('social_accounts')
      .delete()
      .eq('client_id', userId);

    if (accountsError) {
      console.error('Error deleting social accounts:', accountsError);
      throw accountsError;
    }

    // Delete account history
    const { error: historyError } = await supabaseAdmin
      .from('account_history')
      .delete()
      .eq('user_id', userId);

    // Delete subscriptions
    const { error: subscriptionsError } = await supabaseAdmin
      .from('user_subscriptions')
      .delete()
      .eq('user_id', userId);

    // Delete razorpay payments
    const { error: paymentsError } = await supabaseAdmin
      .from('razorpay_payments')
      .delete()
      .eq('user_id', userId);

    // Delete referrals
    const { error: referralsError } = await supabaseAdmin
      .from('referrals')
      .delete()
      .eq('referee_user_id', userId);

    // Delete tags
    const { error: userTagsError } = await supabaseAdmin
      .from('tags')
      .delete()
      .eq('user_id', userId);

    // Delete feedback
    const { error: feedbackError } = await supabaseAdmin
      .from('feedback')
      .delete()
      .eq('user_id', userId);

    // Delete profile
    const { error: profileDeleteError } = await supabaseAdmin
      .from('profiles')
      .delete()
      .eq('id', userId);

    if (profileDeleteError) {
      console.error('Error deleting profile:', profileDeleteError);
      throw profileDeleteError;
    }

    // Finally, delete the user from auth
    const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);

    if (authDeleteError) {
      console.error('Error deleting user from auth:', authDeleteError);
      throw authDeleteError;
    }

    return new Response(
      JSON.stringify({ success: true }),
      { 
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Error in admin-delete-user function:', error)
    const errorMessage = error instanceof Error ? error.message : 'Internal server error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})