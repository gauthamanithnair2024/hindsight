import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
// Updated crypto import for Deno
import { crypto } from "https://deno.land/std@0.190.0/crypto/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-razorpay-signature",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[RAZORPAY-WEBHOOK] ${step}${detailsStr}`);
};

async function verifyWebhookSignature(body: string, signature: string, secret: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  
  const expectedSignature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const expectedHex = Array.from(new Uint8Array(expectedSignature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  
  return signature === expectedHex;
}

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
    logStep("Webhook received");

    const body = await req.text();
    const signature = req.headers.get("x-razorpay-signature");
    const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");

    if (!signature) {
      throw new Error("Missing webhook signature");
    }

    // Verify webhook signature if secret is configured
    if (webhookSecret) {
      const isValid = await verifyWebhookSignature(body, signature, webhookSecret);
      if (!isValid) {
        logStep("Invalid webhook signature");
        throw new Error("Invalid webhook signature");
      }
      logStep("Webhook signature verified");
    }

    const event = JSON.parse(body);
    logStep("Processing event", { event: event.event, entity: event.payload?.payment?.entity || "unknown" });

    if (event.event === "payment.captured") {
      const payment = event.payload.payment.entity;
      const orderId = payment.order_id;
      const paymentId = payment.id;
      const status = payment.status;

      logStep("Payment captured", { orderId, paymentId, status });

      // Update payment record
      const { data: paymentData, error: updateError } = await supabaseClient
        .from("razorpay_payments")
        .update({
          razorpay_payment_id: paymentId,
          status: "paid",
          payment_completed_at: new Date().toISOString(),
        })
        .eq("razorpay_order_id", orderId)
        .select()
        .single();

      if (updateError) {
        logStep("Failed to update payment", updateError);
        throw new Error(`Failed to update payment: ${updateError.message}`);
      }

      if (!paymentData) {
        logStep("Payment record not found", { orderId });
        throw new Error("Payment record not found");
      }

      logStep("Payment updated", { paymentId: paymentData.id });

      // Create subscription
      const subscriptionStart = new Date();
      const subscriptionEnd = new Date();
      subscriptionEnd.setMonth(subscriptionEnd.getMonth() + paymentData.subscription_months);

      const planId = paymentData.plan_id || null;

      const { data: subscriptionData, error: subscriptionError } = await supabaseClient
        .from("user_subscriptions")
        .insert({
          user_id: paymentData.user_id,
          payment_id: paymentData.id,
          accounts_count: paymentData.accounts_count,
          subscription_start: subscriptionStart.toISOString(),
          subscription_end: subscriptionEnd.toISOString(),
          status: "active",
          plan_id: planId,
        })
        .select()
        .single();

      if (subscriptionError) {
        logStep("Failed to create subscription", subscriptionError);
        throw new Error(`Failed to create subscription: ${subscriptionError.message}`);
      }

      logStep("Subscription created", { subscriptionId: subscriptionData.id, planId });

      // Update user profile
      const { error: profileError } = await supabaseClient
        .from("profiles")
        .update({
          current_subscription_id: subscriptionData.id,
          subscription_accounts: paymentData.accounts_count,
          subscription_status: "active",
          subscription_start_date: subscriptionStart.toISOString(),
          subscription_end_date: subscriptionEnd.toISOString(),
          plan_id: planId,
        })
        .eq("id", paymentData.user_id);

      if (profileError) {
        logStep("Failed to update profile", profileError);
        // Don't throw error here, subscription is already created
      } else {
        logStep("Profile updated");
      }
    } else if (event.event === "payment.failed") {
      const payment = event.payload.payment.entity;
      const orderId = payment.order_id;

      logStep("Payment failed", { orderId });

      // Update payment status to failed
      await supabaseClient
        .from("razorpay_payments")
        .update({ status: "failed" })
        .eq("razorpay_order_id", orderId);
    }

    return new Response(JSON.stringify({ status: "ok" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});