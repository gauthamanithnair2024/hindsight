import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[VERIFY-RAZORPAY-PAYMENT] ${step}${detailsStr}`);
};

async function verifyPaymentSignature(orderId: string, paymentId: string, signature: string, secret: string): Promise<boolean> {
  try {
    const body = orderId + "|" + paymentId;
    logStep("Verifying signature", { body, receivedSignature: signature });
    
    const encoder = new TextEncoder();
    const keyBytes = encoder.encode(secret);
    const messageBytes = encoder.encode(body);
    
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    
    const signatureBytes = await crypto.subtle.sign("HMAC", cryptoKey, messageBytes);
    const expectedSignature = Array.from(new Uint8Array(signatureBytes))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    
    logStep("Signature comparison", { expected: expectedSignature, received: signature });
    return signature === expectedSignature;
  } catch (error) {
    logStep("Signature verification error", error);
    return false;
  }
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
    logStep("Payment verification started");

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
    
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new Error("Missing required payment details");
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw userError;
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated");

    logStep("User authenticated", { userId: user.id, orderId: razorpay_order_id });

    // Verify payment signature
    const razorpayKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!razorpayKeySecret) {
      throw new Error("Razorpay secret key not configured");
    }

    const isValidSignature = await verifyPaymentSignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      razorpayKeySecret
    );

    if (!isValidSignature) {
      logStep("Invalid payment signature");
      throw new Error("Invalid payment signature");
    }

    logStep("Payment signature verified");

    // Update payment record
    const { data: paymentData, error: updateError } = await supabaseClient
      .from("razorpay_payments")
      .update({
        razorpay_payment_id,
        status: "paid",
        payment_completed_at: new Date().toISOString(),
      })
      .eq("razorpay_order_id", razorpay_order_id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (updateError || !paymentData) {
      logStep("Failed to update payment", updateError);
      throw new Error("Payment record not found or update failed");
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

    return new Response(JSON.stringify({
      success: true,
      message: "Payment verified and subscription activated",
      subscription: {
        id: subscriptionData.id,
        accountsCount: subscriptionData.accounts_count,
        subscriptionEnd: subscriptionData.subscription_end,
      },
    }), {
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