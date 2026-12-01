import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

    if (!RESEND_API_KEY) {
      return new Response(
        JSON.stringify({ error: "RESEND_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify user
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(
      authHeader.replace("Bearer ", "")
    );
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claimsData.claims.sub;

    const { account_username, platform, recipient_email } = await req.json();

    if (!account_username || !recipient_email) {
      return new Response(
        JSON.stringify({ error: "Missing account_username or recipient_email" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch account data using service role
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);

    // Get the social account to verify ownership
    const { data: account } = await serviceClient
      .from("social_accounts")
      .select("platform_user_id")
      .eq("client_id", userId)
      .eq("username", account_username)
      .eq("platform", platform || "instagram")
      .maybeSingle();

    if (!account) {
      return new Response(
        JSON.stringify({ error: "Account not found or not owned by user" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch latest account data
    const { data: accountData } = await serviceClient
      .from("instagram_account_data")
      .select("*")
      .eq("platform_user_id", account.platform_user_id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!accountData) {
      return new Response(
        JSON.stringify({ error: "No account data found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build HTML email
    const aiSummary = accountData.ai_summary as any;
    const html = buildReportEmail(account_username, accountData, aiSummary);

    // Send via Resend
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Hindsight <noreply@hindsight.social>",
        to: [recipient_email],
        subject: `Instagram Report: @${account_username}`,
        html,
      }),
    });

    const resData = await res.json();
    if (!res.ok) {
      console.error("Resend error:", resData);
      return new Response(
        JSON.stringify({ error: "Failed to send email", details: resData }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("send-report-email error:", error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function buildReportEmail(username: string, data: any, aiSummary: any): string {
  const fmt = (n: number | null | undefined) =>
    n != null ? n.toLocaleString() : "N/A";
  const pct = (n: number | null | undefined) =>
    n != null ? (n * 100).toFixed(1) + "%" : "N/A";

  let sections = "";

  if (aiSummary?.account_overview?.summary) {
    sections += `
      <tr><td style="padding:16px 24px;">
        <h2 style="color:#8b5cf6;margin:0 0 8px;">Account Overview</h2>
        <p style="color:#e2e8f0;margin:0;">${aiSummary.account_overview.summary}</p>
      </td></tr>`;
  }

  if (aiSummary?.content_strategy) {
    const cs = aiSummary.content_strategy;
    sections += `
      <tr><td style="padding:16px 24px;">
        <h2 style="color:#06b6d4;margin:0 0 8px;">Content Strategy</h2>
        ${cs.optimal_posting ? `<p style="color:#e2e8f0;margin:4px 0;"><strong>Optimal Posting:</strong> ${cs.optimal_posting}</p>` : ""}
        ${cs.content_recommendations ? `<p style="color:#e2e8f0;margin:4px 0;"><strong>Recommendations:</strong> ${cs.content_recommendations}</p>` : ""}
      </td></tr>`;
  }

  if (aiSummary?.performance_metrics) {
    const pm = aiSummary.performance_metrics;
    sections += `
      <tr><td style="padding:16px 24px;">
        <h2 style="color:#22c55e;margin:0 0 8px;">Performance</h2>
        ${pm.engagement_trends ? `<p style="color:#e2e8f0;margin:4px 0;"><strong>Engagement Trends:</strong> ${pm.engagement_trends}</p>` : ""}
        ${pm.growth_indicators ? `<p style="color:#e2e8f0;margin:4px 0;"><strong>Growth:</strong> ${pm.growth_indicators}</p>` : ""}
      </td></tr>`;
  }

  if (aiSummary?.action_items?.length) {
    sections += `
      <tr><td style="padding:16px 24px;">
        <h2 style="color:#eab308;margin:0 0 8px;">Action Items</h2>
        <ol style="color:#e2e8f0;margin:0;padding-left:20px;">
          ${aiSummary.action_items.map((i: string) => `<li style="margin:4px 0;">${i}</li>`).join("")}
        </ol>
      </td></tr>`;
  }

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0f172a;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#1e293b;border-radius:8px;overflow:hidden;">
    <tr><td style="padding:24px;background:linear-gradient(135deg,#7c3aed,#06b6d4);text-align:center;">
      <h1 style="color:white;margin:0;font-size:24px;">📊 Instagram Report</h1>
      <p style="color:rgba(255,255,255,0.8);margin:8px 0 0;">@${username}</p>
    </td></tr>
    <tr><td style="padding:16px 24px;">
      <table width="100%" cellpadding="8" cellspacing="0">
        <tr>
          <td style="background:#334155;border-radius:8px;text-align:center;width:33%;">
            <div style="color:#94a3b8;font-size:12px;">Followers</div>
            <div style="color:white;font-size:18px;font-weight:bold;">${fmt(data.followers_count)}</div>
          </td>
          <td style="background:#334155;border-radius:8px;text-align:center;width:33%;">
            <div style="color:#94a3b8;font-size:12px;">Posts</div>
            <div style="color:white;font-size:18px;font-weight:bold;">${fmt(data.total_posts)}</div>
          </td>
          <td style="background:#334155;border-radius:8px;text-align:center;width:33%;">
            <div style="color:#94a3b8;font-size:12px;">Engagement</div>
            <div style="color:white;font-size:18px;font-weight:bold;">${pct(data.engagement_rate)}</div>
          </td>
        </tr>
      </table>
    </td></tr>
    ${sections}
    <tr><td style="padding:16px 24px;text-align:center;color:#64748b;font-size:12px;">
      Generated by Hindsight · ${new Date().toLocaleDateString()}
    </td></tr>
  </table>
</body>
</html>`;
}
