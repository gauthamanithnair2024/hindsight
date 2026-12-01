import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireCronSecret } from "../_shared/internalAuth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = requireCronSecret(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const supabase = createClient(supabaseUrl, serviceKey);

    // Find all due scheduled reports
    const { data: dueReports, error: fetchErr } = await supabase
      .from("scheduled_report_settings")
      .select("*, social_accounts!inner(username, platform, platform_user_id, client_id)")
      .eq("is_active", true)
      .lte("next_send_at", new Date().toISOString());

    if (fetchErr) throw fetchErr;
    if (!dueReports || dueReports.length === 0) {
      return new Response(
        JSON.stringify({ status: "ok", message: "No reports due", count: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Processing ${dueReports.length} scheduled reports`);
    let sent = 0;
    let failed = 0;

    for (const report of dueReports) {
      try {
        const account = report.social_accounts;
        const platform = account.platform || "instagram";
        const platformUserId = account.platform_user_id;

        // Get account data based on platform
        let accountData: any = null;
        if (platform === "instagram" && platformUserId) {
          const { data } = await supabase
            .from("instagram_account_data")
            .select("*")
            .eq("platform_user_id", platformUserId)
            .order("created_at", { ascending: false })
            .limit(1)
            .single();
          accountData = data;
        } else if (platform === "youtube" && platformUserId) {
          const { data } = await supabase
            .from("youtube_account_data")
            .select("*")
            .eq("platform_user_id", platformUserId)
            .order("created_at", { ascending: false })
            .limit(1)
            .single();
          accountData = data;
        } else if (platform === "tiktok" && platformUserId) {
          const { data } = await supabase
            .from("tiktok_account_data")
            .select("*")
            .eq("platform_user_id", platformUserId)
            .order("created_at", { ascending: false })
            .limit(1)
            .single();
          accountData = data;
        }

        if (!accountData) {
          console.log(`No data for @${account.username}, skipping`);
          continue;
        }

        // Get user email
        let toEmail = report.notify_email;
        if (!toEmail) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("email")
            .eq("id", report.user_id)
            .single();
          toEmail = profile?.email;
        }
        if (!toEmail) {
          console.log(`No email for user ${report.user_id}, skipping`);
          continue;
        }

        // Build email HTML
        const frequencyMap: Record<string, string> = {
          daily: "Daily",
          weekly: "Weekly",
          biweekly: "Biweekly",
          monthly: "Monthly",
        };
        const frequencyLabel = frequencyMap[report.frequency] || report.frequency;

        const followers = accountData.followers_count ?? accountData.subscriber_count ?? accountData.follower_count ?? 0;
        const engRate = accountData.engagement_rate ?? 0;

        let sections = "";

        if (report.include_growth) {
          sections += `
            <tr><td style="padding:16px 24px;">
              <h3 style="color:#6d28d9;margin:0 0 8px;">📈 Growth Overview</h3>
              <table style="width:100%;border-collapse:collapse;">
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;"><strong>Followers</strong></td>
                  <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:right;">${followers.toLocaleString()}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;"><strong>Total Posts</strong></td>
                  <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:right;">${(accountData.total_posts ?? 0).toLocaleString()}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;"><strong>Total Views</strong></td>
                  <td style="padding:8px 0;text-align:right;">${(accountData.total_views ?? 0).toLocaleString()}</td>
                </tr>
              </table>
            </td></tr>`;
        }

        if (report.include_engagement) {
          sections += `
            <tr><td style="padding:16px 24px;">
              <h3 style="color:#6d28d9;margin:0 0 8px;">⚡ Engagement</h3>
              <table style="width:100%;border-collapse:collapse;">
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;"><strong>Engagement Rate</strong></td>
                  <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:right;">${engRate.toFixed(2)}%</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;"><strong>Avg Likes</strong></td>
                  <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:right;">${Math.round(accountData.avg_likes ?? 0).toLocaleString()}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;"><strong>Avg Comments</strong></td>
                  <td style="padding:8px 0;text-align:right;">${Math.round(accountData.avg_comments ?? 0).toLocaleString()}</td>
                </tr>
              </table>
            </td></tr>`;
        }

        if (report.include_top_posts && accountData.top_posts) {
          const topPosts = Array.isArray(accountData.top_posts) 
            ? accountData.top_posts.slice(0, 3) 
            : [];
          if (topPosts.length > 0) {
            let postsHtml = topPosts.map((p: any, i: number) => `
              <tr>
                <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;">#${i + 1}</td>
                <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;">${(p.likes ?? 0).toLocaleString()} likes</td>
                <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;">${(p.views ?? 0).toLocaleString()} views</td>
                <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;">
                  ${p.url ? `<a href="${p.url}" style="color:#6d28d9;">View</a>` : '-'}
                </td>
              </tr>`).join('');
            sections += `
              <tr><td style="padding:16px 24px;">
                <h3 style="color:#6d28d9;margin:0 0 8px;">🏆 Top Posts</h3>
                <table style="width:100%;border-collapse:collapse;">${postsHtml}</table>
              </td></tr>`;
          }
        }

        if (report.include_posting_times && accountData.best_posting_times) {
          const times = Array.isArray(accountData.best_posting_times) 
            ? accountData.best_posting_times.slice(0, 3)
            : [];
          if (times.length > 0) {
            const timesHtml = times.map((t: any) => 
              `<li>${t.weekday ?? 'Unknown'} at ${t.hour ?? 0}:00 (${t.post_count ?? 0} posts)</li>`
            ).join('');
            sections += `
              <tr><td style="padding:16px 24px;">
                <h3 style="color:#6d28d9;margin:0 0 8px;">🕐 Best Posting Times</h3>
                <ul style="margin:0;padding-left:20px;">${timesHtml}</ul>
              </td></tr>`;
          }
        }

        const emailHtml = `
          <div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;">
            <table style="width:100%;border-collapse:collapse;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.1);">
              <tr><td style="background:#6d28d9;padding:24px;text-align:center;">
                <h1 style="color:#ffffff;margin:0;font-size:22px;">${frequencyLabel} Report</h1>
                <p style="color:#e9d5ff;margin:8px 0 0;font-size:14px;">@${account.username} · ${platform}</p>
              </td></tr>
              ${sections}
              <tr><td style="padding:16px 24px;text-align:center;border-top:1px solid #e5e7eb;">
                <p style="color:#9ca3af;font-size:12px;margin:0;">
                  Sent by Hindsight · <a href="https://hindsight.social" style="color:#6d28d9;">Manage settings</a>
                </p>
              </td></tr>
            </table>
          </div>`;

        // Send email via Resend
        if (resendApiKey) {
          const emailRes = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${resendApiKey}`,
            },
            body: JSON.stringify({
              from: "reports@hindsight.social",
              to: [toEmail],
              subject: `${frequencyLabel} Report: @${account.username}`,
              html: emailHtml,
            }),
          });

          if (!emailRes.ok) {
            const errText = await emailRes.text();
            console.error(`Resend error for @${account.username}:`, errText);
            failed++;
            continue;
          }
        } else {
          console.log(`No RESEND_API_KEY, would send to ${toEmail}`);
        }

        // Update last_sent_at (trigger auto-computes next_send_at)
        await supabase
          .from("scheduled_report_settings")
          .update({ last_sent_at: new Date().toISOString() })
          .eq("id", report.id);

        sent++;
        console.log(`Sent ${frequencyLabel} report for @${account.username} to ${toEmail}`);
      } catch (err) {
        console.error(`Error processing report ${report.id}:`, err);
        failed++;
      }
    }

    return new Response(
      JSON.stringify({ status: "ok", sent, failed, total: dueReports.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("send-scheduled-reports error:", err);
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
