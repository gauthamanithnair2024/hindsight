import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[MANAGE-SUBSCRIPTION] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    logStep("Function started");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw userError;
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated");

    logStep("User authenticated", { userId: user.id, email: user.email });

    const { action } = await req.json();

    if (action === "check") {
      // Check current subscription status (include cancelled but not expired)
      const { data: subscription, error: subError } = await supabaseClient
        .from("user_subscriptions")
        .select(`
          *,
          razorpay_payments!payment_id (
            amount,
            currency,
            subscription_months,
            accounts_count,
            created_at
          )
        `)
        .eq("user_id", user.id)
        .in("status", ["active", "cancelled"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (subError) {
        logStep("Failed to fetch subscription", subError);
        throw new Error(`Failed to fetch subscription: ${subError.message}`);
      }

      if (!subscription) {
        logStep("No active subscription found");
        return new Response(JSON.stringify({
          hasActiveSubscription: false,
          subscription: null,
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      // Check if subscription is expired
      const now = new Date();
      const subscriptionEnd = new Date(subscription.subscription_end);
      const isExpired = now > subscriptionEnd;

      if (isExpired) {
        // Mark subscription as expired (whether it was active or cancelled)
        await supabaseClient
          .from("user_subscriptions")
          .update({ status: "expired" })
          .eq("id", subscription.id);

        // Update profile
        await supabaseClient
          .from("profiles")
          .update({
            subscription_status: "expired",
            current_subscription_id: null,
          })
          .eq("id", user.id);

        logStep("Subscription marked as expired", { subscriptionId: subscription.id });

        return new Response(JSON.stringify({
          hasActiveSubscription: false,
          subscription: { ...subscription, status: "expired" },
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      logStep("Active subscription found", { 
        subscriptionId: subscription.id,
        accountsCount: subscription.accounts_count,
        endsAt: subscription.subscription_end
      });

      return new Response(JSON.stringify({
        hasActiveSubscription: true,
        subscription: {
          id: subscription.id,
          accountsCount: subscription.accounts_count,
          subscriptionStart: subscription.subscription_start,
          subscriptionEnd: subscription.subscription_end,
          status: subscription.status,
          planId: subscription.plan_id || null,
          paymentInfo: subscription.razorpay_payments,
        },
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    } else if (action === "cancel") {
      // First fetch the latest active subscription
      const { data: activeSub, error: fetchError } = await supabaseClient
        .from("user_subscriptions")
        .select()
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (fetchError) {
        logStep("Failed to fetch active subscription", fetchError);
        throw new Error(`Failed to fetch subscription: ${fetchError.message}`);
      }

      if (!activeSub) {
        throw new Error("No active subscription found to cancel");
      }

      // Cancel only that specific subscription
      const { data: subscription, error: subError } = await supabaseClient
        .from("user_subscriptions")
        .update({ status: "cancelled" })
        .eq("id", activeSub.id)
        .select()
        .single();

      if (subError) {
        logStep("Failed to cancel subscription", subError);
        throw new Error(`Failed to cancel subscription: ${subError.message}`);
      }

      // Update profile status but keep subscription_id to maintain access
      await supabaseClient
        .from("profiles")
        .update({
          subscription_status: "cancelled",
          // Keep current_subscription_id so user retains access until expiry
        })
        .eq("id", user.id);

      logStep("Subscription cancelled", { 
        subscriptionId: subscription.id,
        remainsActiveUntil: subscription.subscription_end
      });

      const subscriptionEnd = new Date(subscription.subscription_end);
      const formattedEndDate = subscriptionEnd.toLocaleDateString();

      return new Response(JSON.stringify({
        success: true,
        message: `Subscription cancelled successfully. You'll retain access until ${formattedEndDate}.`,
        subscription: {
          id: subscription.id,
          status: "cancelled",
          activeUntil: subscription.subscription_end
        }
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    } else {
      throw new Error("Invalid action. Supported actions: check, cancel");
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});