import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[UPDATE-INACTIVE-ACCOUNTS] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    // Create Supabase client with service role for admin operations
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    
    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase configuration");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false }
    });

    logStep("Supabase client initialized");

    // Get all users without active subscriptions
    const { data: usersWithoutSubs, error: subsError } = await supabase
      .from('profiles')
      .select('id')
      .not('subscription_status', 'eq', 'active')
      .or('subscription_end_date.is.null,subscription_end_date.lt.now()');

    if (subsError) {
      logStep("Error fetching users without subscriptions", { error: subsError });
      throw subsError;
    }

    logStep("Found users without active subscriptions", { count: usersWithoutSubs?.length || 0 });

    if (!usersWithoutSubs || usersWithoutSubs.length === 0) {
      return new Response(JSON.stringify({ 
        message: "No users without subscriptions found",
        updated: 0 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Get user IDs without subscriptions
    const userIdsWithoutSubs = usersWithoutSubs.map(user => user.id);

    // Update social accounts to inactive for users without subscriptions
    const { data: updatedAccounts, error: updateError } = await supabase
      .from('social_accounts')
      .update({ status: 'inactive' })
      .in('client_id', userIdsWithoutSubs)
      .neq('status', 'inactive') // Only update accounts that aren't already inactive
      .select(); // Add select() to get the updated records

    if (updateError) {
      logStep("Error updating accounts to inactive", { error: updateError });
      throw updateError;
    }

    const updatedCount = updatedAccounts ? updatedAccounts.length : 0;

    logStep("Successfully updated accounts to inactive", { 
      usersProcessed: userIdsWithoutSubs.length,
      accountsUpdated: updatedCount 
    });

    return new Response(JSON.stringify({ 
      message: "Successfully updated accounts for users without subscriptions",
      usersProcessed: userIdsWithoutSubs.length,
      accountsUpdated: updatedCount
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in update-inactive-accounts", { message: errorMessage });
    
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});