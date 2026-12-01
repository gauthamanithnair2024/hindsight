import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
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
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token)
    
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Check if user is admin
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('is_admin, SUPER_ADMIN')
      .eq('id', user.id)
      .single()

    if (profileError || (!profile?.is_admin && !profile?.SUPER_ADMIN)) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { userIds } = await req.json()

    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return new Response(
        JSON.stringify({ error: 'User IDs array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`Starting bulk deletion of ${userIds.length} users`)

    const results = {
      deleted: [] as string[],
      failed: [] as { userId: string; error: string }[]
    }

    for (const userId of userIds) {
      try {
        console.log(`Deleting user: ${userId}`)

        // Get account IDs before deleting social accounts
        const { data: userAccounts } = await supabaseAdmin
          .from('social_accounts')
          .select('id, platform_user_id')
          .eq('client_id', userId)

        const accountIds = userAccounts?.map(a => a.id) || []
        const platformUserIds = userAccounts?.map(a => a.platform_user_id).filter(Boolean) || []

        // Delete account tags
        if (accountIds.length > 0) {
          await supabaseAdmin.from('account_tags').delete().in('account_id', accountIds)
        }

        // Delete platform-specific posts and data
        if (platformUserIds.length > 0) {
          // Delete posts first (they reference account_data)
          await supabaseAdmin.from('instagram_posts').delete().in('platform_user_id', platformUserIds)
          await supabaseAdmin.from('tiktok_posts').delete().in('platform_user_id', platformUserIds)
          await supabaseAdmin.from('youtube_posts').delete().in('platform_user_id', platformUserIds)
          
          // Delete account data
          await supabaseAdmin.from('instagram_account_data').delete().in('platform_user_id', platformUserIds)
          await supabaseAdmin.from('tiktok_account_data').delete().in('platform_user_id', platformUserIds)
          await supabaseAdmin.from('youtube_account_data').delete().in('platform_user_id', platformUserIds)
        }

        // Delete social accounts
        await supabaseAdmin.from('social_accounts').delete().eq('client_id', userId)

        // Delete account history
        await supabaseAdmin.from('account_history').delete().eq('user_id', userId)

        // Delete subscriptions
        await supabaseAdmin.from('user_subscriptions').delete().eq('user_id', userId)

        // Delete razorpay payments
        await supabaseAdmin.from('razorpay_payments').delete().eq('user_id', userId)

        // Delete referrals
        await supabaseAdmin.from('referrals').delete().eq('referee_user_id', userId)

        // Delete admin client tags
        await supabaseAdmin.from('admin_client_tags').delete().eq('client_id', userId)

        // Delete tags
        await supabaseAdmin.from('tags').delete().eq('user_id', userId)

        // Delete feedback
        await supabaseAdmin.from('feedback').delete().eq('user_id', userId)

        // Delete youtube discovery runs
        await supabaseAdmin.from('youtube_discovery_runs').delete().eq('user_id', userId)

        // Delete profile
        const { error: profileDeleteError } = await supabaseAdmin
          .from('profiles')
          .delete()
          .eq('id', userId)

        if (profileDeleteError) {
          throw profileDeleteError
        }

        // Delete auth user
        const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(userId)

        if (authDeleteError) {
          throw authDeleteError
        }

        results.deleted.push(userId)
        console.log(`Successfully deleted user: ${userId}`)

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        console.error(`Failed to delete user ${userId}:`, errorMessage)
        results.failed.push({ userId, error: errorMessage })
      }
    }

    console.log(`Bulk deletion complete. Deleted: ${results.deleted.length}, Failed: ${results.failed.length}`)

    return new Response(
      JSON.stringify({ 
        success: true, 
        deleted: results.deleted.length,
        failed: results.failed.length,
        details: results
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error in bulk-delete-users function:', error)
    const errorMessage = error instanceof Error ? error.message : 'Internal server error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
