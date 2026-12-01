import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-RAZORPAY-PAYMENT] ${step}${detailsStr}`);
};

// Server-side plan definitions for secure price lookup
const PLAN_PRICES: Record<string, { priceINR: number; name: string; maxInfluencers: number }> = {
  starter: { priceINR: 159900, name: "Starter", maxInfluencers: 5 },
  pro: { priceINR: 409900, name: "Pro", maxInfluencers: 25 },
  agency: { priceINR: 829900, name: "Agency", maxInfluencers: 100 },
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

    const { planId, subscriptionMonths, subdomainPrefix } = await req.json();
    
    if (!planId || !PLAN_PRICES[planId]) {
      throw new Error("Invalid planId. Must be one of: starter, pro, agency");
    }

    if (!subscriptionMonths || ![1, 3, 6, 12].includes(subscriptionMonths)) {
      throw new Error("Invalid subscription months. Must be 1, 3, 6, or 12");
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw userError;
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated");

    logStep("User authenticated", { userId: user.id, email: user.email });

    const plan = PLAN_PRICES[planId];
    let planPrice = plan.priceINR;

    // Check whitelabel override
    if (subdomainPrefix) {
      logStep("Looking up whitelabel pricing", { subdomainPrefix });
      const { data: whitelabelConfig } = await supabaseClient
        .from('whitelabel_configs')
        .select('price_per_account')
        .eq('subdomain_prefix', subdomainPrefix)
        .eq('is_active', true)
        .maybeSingle();
      
      if (whitelabelConfig?.price_per_account) {
        planPrice = whitelabelConfig.price_per_account;
        logStep("Using whitelabel pricing override", { subdomainPrefix, planPrice });
      }
    }

    const totalAmount = planPrice * subscriptionMonths;
    const accountsCount = plan.maxInfluencers;
    logStep("Plan-based pricing", { planId, planPrice, subscriptionMonths, totalAmount });

    // Create Razorpay order
    const razorpayKeyId = Deno.env.get("RAZORPAY_KEY_ID");
    const razorpayKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    
    if (!razorpayKeyId || !razorpayKeySecret) {
      throw new Error("Razorpay credentials not configured");
    }

    const auth = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
    const receiptId = `r${Date.now().toString().slice(-6)}`;
    
    const orderData = {
      amount: totalAmount,
      currency: "INR",
      receipt: receiptId,
      notes: {
        user_id: user.id,
        email: user.email,
        accounts: accountsCount.toString(),
        subscription_months: subscriptionMonths.toString(),
        plan_id: planId,
      },
    };
    
    const orderResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(orderData),
    });

    if (!orderResponse.ok) {
      const errorData = await orderResponse.text();
      logStep("Razorpay order creation failed", { status: orderResponse.status, error: errorData });
      throw new Error(`Failed to create Razorpay order: ${errorData}`);
    }

    const order = await orderResponse.json();
    logStep("Razorpay order created", { orderId: order.id, amount: order.amount });

    // Store payment record
    const { data: paymentData, error: paymentError } = await supabaseClient
      .from("razorpay_payments")
      .insert({
        user_id: user.id,
        razorpay_order_id: order.id,
        amount: totalAmount,
        currency: "INR",
        status: "created",
        subscription_months: subscriptionMonths,
        accounts_count: accountsCount,
        plan_id: planId,
      })
      .select()
      .single();

    if (paymentError) {
      throw new Error(`Failed to store payment: ${paymentError.message}`);
    }

    logStep("Payment record created", { paymentId: paymentData.id });

    return new Response(JSON.stringify({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: razorpayKeyId,
      accounts: accountsCount,
      subscriptionMonths,
      planId,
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
