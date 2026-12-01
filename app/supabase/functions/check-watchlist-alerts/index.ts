import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { requireCronSecret } from "../_shared/internalAuth.ts";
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

  const denied = requireCronSecret(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const supabase = createClient(supabaseUrl, serviceKey);

    if (!RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: "RESEND_API_KEY not set" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get all active alert settings
    const { data: settings, error: settingsErr } = await supabase
      .from("watchlist_alert_settings")
      .select("*, social_accounts!inner(username, platform, platform_user_id)")
      .eq("is_active", true)
      .eq("email_enabled", true);

    if (settingsErr) {
      console.error("Error fetching settings:", settingsErr);
      return new Response(JSON.stringify({ error: settingsErr.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!settings || settings.length === 0) {
      return new Response(JSON.stringify({ message: "No active alert settings", alerts_sent: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let alertsSent = 0;
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    for (const setting of settings) {
      // Anti-spam: skip if alerted within 24h
      if (setting.last_alerted_at && setting.last_alerted_at > twentyFourHoursAgo) {
        continue;
      }

      const account = (setting as any).social_accounts;
      if (!account?.platform_user_id) continue;

      // Get email: use notify_email or fetch user email
      let email = setting.notify_email;
      if (!email) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("email")
          .eq("id", setting.user_id)
          .maybeSingle();
        email = profile?.email;
      }
      if (!email) continue;

      // Get two most recent snapshots
      const { data: snapshots } = await supabase
        .from("instagram_account_data")
        .select("followers_count, engagement_rate, new_posts_number, created_at")
        .eq("platform_user_id", account.platform_user_id)
        .order("created_at", { ascending: false })
        .limit(2);

      if (!snapshots || snapshots.length < 2) continue;

      const [current, previous] = snapshots;
      const alerts: Array<{ type: string; data: any }> = [];

      // Check follower change
      if (
        setting.alert_on_follower_change &&
        current.followers_count != null &&
        previous.followers_count != null &&
        previous.followers_count > 0
      ) {
        const pctChange =
          ((current.followers_count - previous.followers_count) / previous.followers_count) * 100;
        if (Math.abs(pctChange) >= (setting.follower_change_threshold || 5)) {
          alerts.push({
            type: "follower_change",
            data: {
              old_value: previous.followers_count,
              new_value: current.followers_count,
              delta_pct: parseFloat(pctChange.toFixed(2)),
            },
          });
        }
      }

      // Check engagement spike
      if (
        setting.alert_on_engagement_spike &&
        current.engagement_rate != null &&
        previous.engagement_rate != null &&
        previous.engagement_rate > 0
      ) {
        const engChange =
          ((current.engagement_rate - previous.engagement_rate) / previous.engagement_rate) * 100;
        if (Math.abs(engChange) >= 20) {
          alerts.push({
            type: "engagement_spike",
            data: {
              old_value: previous.engagement_rate,
              new_value: current.engagement_rate,
              delta_pct: parseFloat(engChange.toFixed(2)),
            },
          });
        }
      }

      // Check new posts
      if (setting.alert_on_new_posts && current.new_posts_number && current.new_posts_number > 0) {
        alerts.push({
          type: "new_posts",
          data: { new_posts: current.new_posts_number },
        });
      }

      if (alerts.length === 0) continue;

      // Build and send email
      const html = buildAlertEmail(account.username, alerts);

      const emailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: "Hindsight Alerts <alerts@hindsight.social>",
          to: [email],
          subject: `🔔 Alert: @${account.username} - ${alerts.map((a) => a.type.replace("_", " ")).join(", ")}`,
          html,
        }),
      });

      const emailSent = emailRes.ok;
      await emailRes.text(); // consume body

      // Log each alert
      for (const alert of alerts) {
        await supabase.from("watchlist_alert_logs").insert({
          user_id: setting.user_id,
          account_id: setting.account_id,
          alert_type: alert.type,
          alert_data: alert.data,
          email_sent: emailSent,
        });
      }

      // Update last_alerted_at
      await supabase
        .from("watchlist_alert_settings")
        .update({ last_alerted_at: new Date().toISOString() })
        .eq("id", setting.id);

      alertsSent += alerts.length;
    }

    return new Response(
      JSON.stringify({ success: true, alerts_sent: alertsSent }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("check-watchlist-alerts error:", error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function buildAlertEmail(username: string, alerts: Array<{ type: string; data: any }>): string {
  const alertRows = alerts
    .map((alert) => {
      let icon = "📊";
      let title = "";
      let detail = "";

      if (alert.type === "follower_change") {
        const dir = alert.data.delta_pct > 0 ? "gained" : "lost";
        icon = alert.data.delta_pct > 0 ? "📈" : "📉";
        title = "Follower Change";
        detail = `@${username} ${dir} ${Math.abs(alert.data.delta_pct)}% followers (${alert.data.old_value.toLocaleString()} → ${alert.data.new_value.toLocaleString()})`;
      } else if (alert.type === "engagement_spike") {
        icon = alert.data.delta_pct > 0 ? "🔥" : "⚠️";
        title = "Engagement Change";
        detail = `Engagement rate changed by ${alert.data.delta_pct > 0 ? "+" : ""}${alert.data.delta_pct}%`;
      } else if (alert.type === "new_posts") {
        icon = "📝";
        title = "New Posts Detected";
        detail = `${alert.data.new_posts} new post(s) detected`;
      }

      return `<tr><td style="padding:12px 24px;border-bottom:1px solid #334155;">
        <div style="font-size:18px;margin-bottom:4px;">${icon} <strong style="color:white;">${title}</strong></div>
        <div style="color:#94a3b8;">${detail}</div>
      </td></tr>`;
    })
    .join("");

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0f172a;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#1e293b;border-radius:8px;overflow:hidden;">
    <tr><td style="padding:24px;background:linear-gradient(135deg,#dc2626,#f97316);text-align:center;">
      <h1 style="color:white;margin:0;font-size:24px;">🔔 Watchlist Alert</h1>
      <p style="color:rgba(255,255,255,0.8);margin:8px 0 0;">@${username}</p>
    </td></tr>
    ${alertRows}
    <tr><td style="padding:16px 24px;text-align:center;color:#64748b;font-size:12px;">
      Hindsight Watchlist Alerts · ${new Date().toLocaleDateString()}
    </td></tr>
  </table>
</body>
</html>`;
}
