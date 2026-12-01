import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  extractBearerToken,
  isLikelyApiKey,
  verifyApiKey,
} from "../_shared/apiKeyAuth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(status: number, body: unknown, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      ...extraHeaders,
    },
  });
}

function stripFunctionPrefix(pathname: string): string {
  const marker = "/api-v1";
  const idx = pathname.indexOf(marker);
  if (idx === -1) return pathname || "/";
  const rest = pathname.slice(idx + marker.length);
  return rest.length ? rest : "/";
}

function parseCsvParam(v: string | null): string[] {
  if (!v) return [];
  return v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseNumberParam(v: string | null, fallback: number): number {
  if (v == null || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

const ANALYZE_FUNCTION_BY_PLATFORM: Record<string, string> = {
  instagram: "analyze-instagram-account",
  youtube: "analyze-youtube-account",
  tiktok: "analyze-tiktok-account",
};

/** Same as dashboard `AddAccountForm.triggerAnalysis` — queues scraping via platform Edge Functions. */
function triggerAnalyzeAccountEdgeFn(
  supabaseUrl: string,
  serviceRoleKey: string,
  platform: string,
  username: string,
): void {
  const fnName = ANALYZE_FUNCTION_BY_PLATFORM[platform];
  if (!fnName) return;

  const base = supabaseUrl.replace(/\/$/, "");
  const url = `${base}/functions/v1/${fnName}`;

  void fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username }),
  })
    .then(async (res) => {
      if (!res.ok) {
        const text = await res.text();
        console.error(`[api-v1] ${fnName} returned ${res.status}:`, text);
      }
    })
    .catch((err) => console.error(`[api-v1] ${fnName} invoke failed:`, err));
}

function base64Url(bytes: Uint8Array): string {
  const s = btoa(String.fromCharCode(...bytes));
  return s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function computeRange(params: URLSearchParams): { fromIso: string | null; toIso: string | null } {
  const from = params.get("from");
  const to = params.get("to");
  if (from && to) return { fromIso: new Date(from).toISOString(), toIso: new Date(to).toISOString() };

  const timePeriod = (params.get("timePeriod") || "all").toLowerCase();
  const now = new Date();
  const toIso = now.toISOString();
  let fromDate: Date | null = null;

  switch (timePeriod) {
    case "week":
      fromDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case "month":
      fromDate = new Date(now);
      fromDate.setMonth(fromDate.getMonth() - 1);
      break;
    case "3months":
      fromDate = new Date(now);
      fromDate.setMonth(fromDate.getMonth() - 3);
      break;
    case "6months":
      fromDate = new Date(now);
      fromDate.setMonth(fromDate.getMonth() - 6);
      break;
    case "year":
      fromDate = new Date(now);
      fromDate.setFullYear(fromDate.getFullYear() - 1);
      break;
    case "all":
    default:
      fromDate = null;
  }

  return { fromIso: fromDate ? fromDate.toISOString() : null, toIso };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey) {
    return json(500, { error: "Service not configured", details: "Missing SUPABASE_URL or SUPABASE_ANON_KEY" });
  }

  const url = new URL(req.url);
  let routePath = stripFunctionPrefix(url.pathname);
  let method = req.method;
  let invokePayload: Record<string, unknown> | null = null;

  // Support calling via supabase-js invoke() which posts to the function root.
  // Body: { path: "/keys", method: "GET"|"POST", payload?: {...} }
  if (routePath === "/" && req.method === "POST") {
    const maybe = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const p = maybe && typeof maybe === "object" && !Array.isArray(maybe) ? maybe : null;
    const path = typeof p?.path === "string" ? p.path : null;
    const m = typeof p?.method === "string" ? p.method.toUpperCase() : null;
    const payload = p?.payload;
    if (path && m) {
      routePath = path.startsWith("/") ? path : `/${path}`;
      method = m;
      invokePayload =
        payload && typeof payload === "object" && !Array.isArray(payload)
          ? (payload as Record<string, unknown>)
          : null;
    } else {
      // restore empty body for normal / POST routes
      invokePayload = p;
    }
  }

  // Auth: either JWT (for /keys management) or API key (for data endpoints)
  const token = extractBearerToken(req);
  const isApiKey = token ? isLikelyApiKey(token) : false;

  // Basic health endpoint
  if (method === "GET" && routePath === "/health") {
    return json(200, {
      ok: true,
      hasServiceRoleKey: !!serviceKey,
      routePath,
    });
  }

  // ---- Key management endpoints (JWT auth) ----
  if (routePath === "/keys" || routePath.startsWith("/keys/")) {
    if (!token || isApiKey) return json(401, { error: "Unauthorized" });

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authErr } = await userClient.auth.getUser();
    const user = authData?.user;
    if (authErr || !user) {
      return json(401, {
        error: "Unauthorized",
        details: authErr?.message ?? "Could not resolve user from JWT",
      });
    }

    if (method === "GET" && routePath === "/keys") {
      const { data, error } = await userClient
        .from("api_keys")
        .select("id, name, key_prefix, created_at, revoked_at, last_used_at")
        .order("created_at", { ascending: false });
      if (error) return json(500, { error: "Failed to list keys", details: error.message });
      return json(200, { keys: data ?? [] });
    }

    if (method === "POST" && routePath === "/keys") {
      const body = (invokePayload ?? (await req.json().catch(() => ({})))) as { name?: string };
      const raw = new Uint8Array(32);
      crypto.getRandomValues(raw);
      const apiKey = `hs_live_${base64Url(raw)}`;
      const keyPrefix = apiKey.slice(0, 12);

      // hash in Edge (SHA-256) using helper module via dynamic import to avoid circular deps
      const { sha256Hex } = await import("../_shared/apiKeyAuth.ts");
      const keyHash = await sha256Hex(apiKey);

      const { data, error } = await userClient
        .from("api_keys")
        .insert({
          user_id: user.id,
          name: body.name?.trim() ? body.name.trim().slice(0, 200) : null,
          key_prefix: keyPrefix,
          key_hash: keyHash,
        })
        .select("id, name, key_prefix, created_at")
        .single();

      if (error) {
        return json(500, {
          error: "Failed to create key",
          details: error.message,
          code: (error as any).code ?? null,
        });
      }
      return json(200, { key: apiKey, meta: data });
    }

    if (method === "POST" && routePath.startsWith("/keys/") && routePath.endsWith("/revoke")) {
      const keyId = routePath.replace("/keys/", "").replace("/revoke", "");
      if (!keyId) return json(400, { error: "Missing key id" });

      const { error } = await userClient
        .from("api_keys")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", keyId);
      if (error) return json(500, { error: "Failed to revoke key", details: error.message });
      return json(200, { ok: true });
    }

    return json(405, { error: "Method not allowed" });
  }

  if (!serviceKey) {
    return json(500, {
      error: "Service not configured",
      details: "Missing SUPABASE_SERVICE_ROLE_KEY (required for data endpoints)",
    });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // ---- Data endpoints (API key auth) ----
  const auth = token ? await verifyApiKey(admin, token) : { ok: false as const, status: 401, error: "Unauthorized" };
  if (!auth.ok) return json(auth.status, { error: auth.error });

  // Best-effort rate limiting: ~60 req/min per key (non-atomic; service role only)
  try {
    const now = new Date();
    const windowStart = new Date(now);
    windowStart.setSeconds(0, 0);
    const ws = windowStart.toISOString();
    const { data: bucket } = await admin
      .from("api_request_buckets")
      .select("request_count")
      .eq("api_key_id", auth.apiKeyId)
      .eq("window_start", ws)
      .maybeSingle();
    const next = (bucket?.request_count ?? 0) + 1;
    if (next > 60) return json(429, { error: "Rate limit exceeded" });
    if (!bucket) {
      await admin.from("api_request_buckets").insert({ api_key_id: auth.apiKeyId, window_start: ws, request_count: next });
    } else {
      await admin
        .from("api_request_buckets")
        .update({ request_count: next })
        .eq("api_key_id", auth.apiKeyId)
        .eq("window_start", ws);
    }
  } catch {
    // ignore rate-limit failures
  }

  // GET /accounts
  if (method === "GET" && routePath === "/accounts") {
    const { data, error } = await admin
      .from("v_account_summaries")
      .select("*")
      .eq("client_id", auth.userId)
      .order("account_created_at", { ascending: false });
    if (error) return json(500, { error: error.message });
    return json(200, { accounts: data ?? [] });
  }

  // POST /accounts
  if (method === "POST" && routePath === "/accounts") {
    const body = (invokePayload ?? (await req.json().catch(() => ({})))) as { platform?: string; username?: string };
    const platform = (body.platform ?? "").trim().toLowerCase();
    const username = (body.username ?? "").trim().replace(/^@+/, "").replace(/\s+/g, "");

    if (!platform || !["instagram", "youtube", "tiktok"].includes(platform)) {
      return json(400, { error: "platform must be one of instagram|youtube|tiktok" });
    }
    if (!username || username.length < 2) {
      return json(400, { error: "username is required" });
    }

    // Fetch user email (required by social_accounts schema)
    const { data: u, error: uerr } = await admin.auth.admin.getUserById(auth.userId);
    if (uerr || !u?.user?.email) return json(500, { error: "Could not resolve user email" });

    const { data, error } = await admin
      .from("social_accounts")
      .insert({
        username,
        platform,
        status: "active",
        client_id: auth.userId,
        client_email: u.user.email,
      })
      .select("id, username, platform, status, created_at")
      .single();
    if (error) return json(500, { error: error.message });

    triggerAnalyzeAccountEdgeFn(supabaseUrl, serviceKey, platform, username);

    return json(200, {
      account: data,
      analysis_triggered: true,
      analyze_function: ANALYZE_FUNCTION_BY_PLATFORM[platform],
    });
  }

  // GET /top-posts
  if (method === "GET" && routePath === "/top-posts") {
    const params = url.searchParams;
    const platforms = parseCsvParam(params.get("platforms"));
    const selectedPlatforms = platforms.length ? platforms.map((p) => p.toLowerCase()) : ["instagram", "youtube", "tiktok"];
    const accountIdsParam = new Set(parseCsvParam(params.get("accountIds")));
    const tagIds = parseCsvParam(params.get("tagIds"));
    const minViews = Math.max(0, parseNumberParam(params.get("minViews"), 0));
    const minLikes = Math.max(0, parseNumberParam(params.get("minLikes"), 0));
    const sortBy = (params.get("sortBy") ?? "views").toLowerCase();
    const sortOrder = (params.get("sortOrder") ?? "desc").toLowerCase() === "asc" ? "asc" : "desc";
    const limit = clamp(parseNumberParam(params.get("limit"), 10), 1, 100);

    const { fromIso, toIso } = computeRange(params);

    // Resolve allowed accounts for this user
    const { data: summaries, error: sumErr } = await admin
      .from("v_account_summaries")
      .select("account_id, username, platform, platform_user_id")
      .eq("client_id", auth.userId)
      .not("platform_user_id", "is", null);
    if (sumErr) return json(500, { error: sumErr.message });

    const allowed = (summaries ?? []) as Array<{ account_id: string; username: string; platform: string; platform_user_id: string }>;
    const allowedPlatformUserIds = new Set(allowed.map((a) => a.platform_user_id).filter(Boolean));
    const puidToUsername = new Map(allowed.map((a) => [a.platform_user_id, a.username]));

    // Apply accountIds filter (platform_user_id)
    let effectivePlatformUserIds = new Set<string>(
      accountIdsParam.size ? Array.from(accountIdsParam).filter((id) => allowedPlatformUserIds.has(id)) : Array.from(allowedPlatformUserIds),
    );

    // Apply tagIds filter
    if (tagIds.length > 0) {
      const { data: taggedAccounts, error: tagErr } = await admin
        .from("account_tags")
        .select("account_id")
        .in("tag_id", tagIds);
      if (tagErr) return json(500, { error: tagErr.message });

      const accountIds = (taggedAccounts ?? []).map((r: any) => r.account_id).filter(Boolean);
      if (accountIds.length === 0) return json(200, { posts: [] });

      const { data: socialAccounts, error: saErr } = await admin
        .from("social_accounts")
        .select("platform_user_id")
        .eq("client_id", auth.userId)
        .in("id", accountIds)
        .not("platform_user_id", "is", null);
      if (saErr) return json(500, { error: saErr.message });

      const tagPlatformUserIds = new Set((socialAccounts ?? []).map((r: any) => r.platform_user_id).filter(Boolean));
      effectivePlatformUserIds = new Set(Array.from(effectivePlatformUserIds).filter((id) => tagPlatformUserIds.has(id)));
      if (effectivePlatformUserIds.size === 0) return json(200, { posts: [] });
    }

    const puids = Array.from(effectivePlatformUserIds);
    const allPosts: any[] = [];

    // Instagram
    if (selectedPlatforms.includes("instagram")) {
      let q = admin
        .from("instagram_posts")
        .select("id, post_id, shortcode, platform_user_id, likes, comments, views, engagement, created_time, caption, is_video_post, url, cdn_link, transcript")
        .in("platform_user_id", puids);
      if (fromIso) q = q.gte("created_time", fromIso);
      if (toIso) q = q.lte("created_time", toIso);
      if (minViews > 0) q = q.gte("views", minViews);
      if (minLikes > 0) q = q.gte("likes", minLikes);
      q = q.order("views", { ascending: false }).limit(limit);

      const { data } = await q;
      (data ?? []).forEach((p: any) => {
        const puid = String(p.platform_user_id ?? "");
        allPosts.push({
          id: String(p.post_id ?? p.id),
          platform: "instagram",
          platform_user_id: puid,
          account_username: puidToUsername.get(puid) ?? "",
          shortcode: p.shortcode ?? null,
          url: p.url ?? (p.shortcode ? `https://www.instagram.com/p/${p.shortcode}/` : null),
          likes: Math.max(0, Number(p.likes) || 0),
          comments: Math.max(0, Number(p.comments) || 0),
          views: Math.max(0, Number(p.views) || 0),
          engagement: Math.max(0, Number(p.engagement) || 0),
          created_at: p.created_time ? new Date(p.created_time).toISOString() : null,
          caption: p.caption ?? null,
          is_video_post: !!p.is_video_post,
          cdn_link: p.cdn_link ?? null,
          transcript: p.transcript ?? null,
        });
      });
    }

    // YouTube
    if (selectedPlatforms.includes("youtube")) {
      let q = admin
        .from("youtube_posts")
        .select("id, video_id, platform_user_id, likes, comments, views, engagement, published_at, title, description, duration_seconds, is_short, url")
        .in("platform_user_id", puids);
      if (fromIso) q = q.gte("published_at", fromIso);
      if (toIso) q = q.lte("published_at", toIso);
      if (minViews > 0) q = q.gte("views", minViews);
      if (minLikes > 0) q = q.gte("likes", minLikes);
      q = q.order("views", { ascending: false }).limit(limit);

      const { data } = await q;
      (data ?? []).forEach((p: any) => {
        const puid = String(p.platform_user_id ?? "");
        allPosts.push({
          id: String(p.video_id ?? p.id),
          platform: "youtube",
          platform_user_id: puid,
          account_username: puidToUsername.get(puid) ?? "",
          video_id: p.video_id ?? null,
          url: p.url ?? (p.video_id ? `https://www.youtube.com/watch?v=${p.video_id}` : null),
          likes: Math.max(0, Number(p.likes) || 0),
          comments: Math.max(0, Number(p.comments) || 0),
          views: Math.max(0, Number(p.views) || 0),
          engagement: Math.max(0, Number(p.engagement) || 0),
          created_at: p.published_at ? new Date(p.published_at).toISOString() : null,
          title: p.title ?? null,
          description: p.description ?? null,
          caption: p.description ?? p.title ?? null,
          duration_seconds: Math.max(0, Number(p.duration_seconds) || 0),
          is_short: !!p.is_short,
        });
      });
    }

    // TikTok
    if (selectedPlatforms.includes("tiktok")) {
      let q = admin
        .from("tiktok_posts")
        .select("id, post_id, platform_user_id, likes, comments, shares, views, engagement, created_time, description, duration_seconds, url")
        .in("platform_user_id", puids);
      if (fromIso) q = q.gte("created_time", fromIso);
      if (toIso) q = q.lte("created_time", toIso);
      if (minViews > 0) q = q.gte("views", minViews);
      if (minLikes > 0) q = q.gte("likes", minLikes);
      q = q.order("views", { ascending: false }).limit(limit);

      const { data } = await q;
      (data ?? []).forEach((p: any) => {
        const puid = String(p.platform_user_id ?? "");
        const username = puidToUsername.get(puid) ?? "";
        const postId = String(p.post_id ?? p.id);
        allPosts.push({
          id: postId,
          platform: "tiktok",
          platform_user_id: puid,
          account_username: username,
          post_id: p.post_id ?? null,
          url: p.url ?? (username && p.post_id ? `https://www.tiktok.com/@${username}/video/${p.post_id}` : null),
          likes: Math.max(0, Number(p.likes) || 0),
          comments: Math.max(0, Number(p.comments) || 0),
          shares: Math.max(0, Number(p.shares) || 0),
          views: Math.max(0, Number(p.views) || 0),
          engagement: Math.max(0, Number(p.engagement) || 0),
          created_at: p.created_time ? new Date(p.created_time).toISOString() : null,
          caption: p.description ?? null,
          duration_seconds: Math.max(0, Number(p.duration_seconds) || 0),
        });
      });
    }

    const value = (post: any): number => {
      switch (sortBy) {
        case "likes":
          return Number(post.likes) || 0;
        case "comments":
          return Number(post.comments) || 0;
        case "engagement":
          return Number(post.engagement) || 0;
        case "date":
          return post.created_at ? new Date(post.created_at).getTime() : 0;
        case "views":
        default:
          return Number(post.views) || 0;
      }
    };

    allPosts.sort((a, b) => (sortOrder === "asc" ? value(a) - value(b) : value(b) - value(a)));
    return json(200, { posts: allPosts.slice(0, limit) });
  }

  return json(404, { error: "Not found" });
});

