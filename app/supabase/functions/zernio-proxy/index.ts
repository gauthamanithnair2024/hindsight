import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const ZERNIO_BASE = Deno.env.get("ZERNIO_API_BASE") ?? "https://zernio.com/api/v1";

type Action =
  | "createProfile"
  | "connectUrl"
  | "listAccounts"
  | "analytics"
  | "inboxConversations"
  | "inboxMessages"
  | "inboxSendMessage"
  | "createPost";

function extractProfileId(data: Record<string, unknown>): string | null {
  const profile = data.profile as Record<string, unknown> | undefined;
  const fromNested = profile?._id ?? profile?.id;
  if (typeof fromNested === "string") return fromNested;
  const top = data._id ?? data.id;
  if (typeof top === "string") return top;
  return null;
}

/** Pull account objects out of provider list-accounts JSON (shape varies by version). */
function extractAccountsArray(parsed: unknown): Record<string, unknown>[] {
  if (Array.isArray(parsed)) {
    return parsed.filter((x): x is Record<string, unknown> => x !== null && typeof x === "object");
  }
  if (!parsed || typeof parsed !== "object") return [];
  const o = parsed as Record<string, unknown>;
  const directKeys = ["accounts", "items", "results", "data"] as const;
  for (const key of directKeys) {
    const v = o[key];
    if (Array.isArray(v)) {
      return v.filter((x): x is Record<string, unknown> => x !== null && typeof x === "object");
    }
  }
  if (o.data !== undefined && typeof o.data === "object") {
    return extractAccountsArray(o.data);
  }
  return [];
}

function accountBelongsToProfile(account: Record<string, unknown>, profileId: string): boolean {
  const pid = account.profileId ?? account.profile_id;
  if (typeof pid === "string" && pid === profileId) return true;
  const prof = account.profile;
  if (prof && typeof prof === "object" && !Array.isArray(prof)) {
    const p = prof as Record<string, unknown>;
    const id = p._id ?? p.id;
    if (typeof id === "string" && id === profileId) return true;
  }
  return false;
}

function accountHasProfileField(account: Record<string, unknown>): boolean {
  return (
    typeof account.profileId === "string" ||
    typeof account.profile_id === "string" ||
    (account.profile !== undefined && account.profile !== null)
  );
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const zernioKey = Deno.env.get("ZERNIO_API_KEY");
    if (!zernioKey) {
      return new Response(
        JSON.stringify({
          error: "Social connections are not configured (missing server credentials).",
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json().catch(() => ({}))) as {
      action?: Action;
      name?: string;
      description?: string;
      platform?: string;
      zernioProfileId?: string;
      /** Where the provider sends the user after OAuth (required for connection to finalize in many setups). */
      redirectUrl?: string;
      fromDate?: string;
      toDate?: string;
      /** Optional connected-account id for scoped analytics */
      accountId?: string;
      /** Inbox: platform conversation id from list conversations */
      conversationId?: string;
      /** Inbox: outgoing text */
      message?: string;
      status?: string;
      sortOrder?: string;
      limit?: number;
      cursor?: string;
      /** Create post: JSON body forwarded to provider POST /posts */
      postPayload?: Record<string, unknown>;
      /** Inbox comments: post id (path) */
      postId?: string;
      /** Reply to a specific comment */
      parentCommentId?: string;
      /** Public reply text on a post/comment thread */
      replyMessage?: string;
    };

    const action = body.action;
    if (!action) {
      return new Response(JSON.stringify({ error: "Missing action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const zernioHeaders = {
      Authorization: `Bearer ${zernioKey}`,
      "Content-Type": "application/json",
    };

    async function assertOwnsProfile(zernioProfileId: string) {
      const { data: rows, error } = await userClient
        .from("zernio_user_profiles")
        .select("id")
        .eq("zernio_profile_id", zernioProfileId)
        .limit(1);
      if (error || !rows || rows.length === 0) {
        return new Response(
          JSON.stringify({ error: "Unknown workspace or access denied" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return null;
    }

    if (action === "createProfile") {
      const name = (body.name?.trim() || "My workspace").slice(0, 200);
      const description = body.description?.trim()?.slice(0, 2000);
      const res = await fetch(`${ZERNIO_BASE}/profiles`, {
        method: "POST",
        headers: zernioHeaders,
        body: JSON.stringify({
          name,
          ...(description ? { description } : {}),
        }),
      });
      const text = await res.text();
      let json: Record<string, unknown> = {};
      try {
        json = JSON.parse(text) as Record<string, unknown>;
      } catch {
        /* ignore */
      }
      if (!res.ok) {
        return new Response(
          JSON.stringify({
            error: "Could not create workspace",
            status: res.status,
            details: json.error ?? text.slice(0, 500),
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const zernioProfileId = extractProfileId(json);
      if (!zernioProfileId) {
        return new Response(
          JSON.stringify({ error: "Unexpected response from connection provider", raw: json }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ zernioProfileId, displayName: name, zernioResponse: json }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const zernioProfileId = body.zernioProfileId?.trim();
    if (!zernioProfileId) {
      return new Response(JSON.stringify({ error: "Workspace id is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const denied = await assertOwnsProfile(zernioProfileId);
    if (denied) return denied;

    if (action === "connectUrl") {
      const platform = body.platform?.trim().toLowerCase();
      if (!platform) {
        return new Response(JSON.stringify({ error: "platform is required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const q = new URLSearchParams({ profileId: zernioProfileId });
      const redir = body.redirectUrl?.trim();
      if (redir) {
        q.set("redirect_url", redir);
      }
      const url = `${ZERNIO_BASE}/connect/${encodeURIComponent(platform)}?${q.toString()}`;
      const res = await fetch(url, { method: "GET", headers: { Authorization: `Bearer ${zernioKey}` } });
      const text = await res.text();
      let json: Record<string, unknown> = {};
      try {
        json = JSON.parse(text) as Record<string, unknown>;
      } catch {
        /* ignore */
      }
      if (!res.ok) {
        return new Response(
          JSON.stringify({
            error: "Could not start connection",
            status: res.status,
            details: json.error ?? text.slice(0, 500),
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const authUrl =
        (typeof json.authUrl === "string" && json.authUrl) ||
        (typeof json.url === "string" && json.url) ||
        (typeof json.data === "object" &&
          json.data &&
          typeof (json.data as Record<string, unknown>).authUrl === "string" &&
          ((json.data as Record<string, unknown>).authUrl as string)) ||
        null;
      return new Response(
        JSON.stringify({ authUrl, zernioResponse: json }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (action === "listAccounts") {
      const scopedUrls = [
        `${ZERNIO_BASE}/accounts?profileId=${encodeURIComponent(zernioProfileId)}`,
        `${ZERNIO_BASE}/accounts?profile_id=${encodeURIComponent(zernioProfileId)}`,
      ];

      let lastText = "";
      let lastStatus = 0;

      const respondWithAccountsPayload = (accounts: Record<string, unknown>[]) =>
        new Response(JSON.stringify({ data: { accounts } }), {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
        });

      for (const u of scopedUrls) {
        const res = await fetch(u, { headers: { Authorization: `Bearer ${zernioKey}` } });
        lastStatus = res.status;
        lastText = await res.text();
        if (!res.ok) continue;
        try {
          const parsed = JSON.parse(lastText) as unknown;
          const accounts = extractAccountsArray(parsed);
          if (accounts.length === 0) continue;
          const filtered = accounts.filter((a) => accountBelongsToProfile(a, zernioProfileId));
          const anyMeta = accounts.some(accountHasProfileField);
          // Scoped endpoint path:
          // - If provider includes profile metadata, enforce exact profile match.
          // - If provider omits profile metadata entirely, trust the scoped endpoint response.
          const use = filtered.length > 0 ? filtered : (anyMeta ? [] : accounts);
          return respondWithAccountsPayload(use);
        } catch {
          /* try next URL */
        }
      }

      // Scoped responses were empty or failed — fetch all accounts and filter by profile (provider may lag on ?profileId=)
      const allRes = await fetch(`${ZERNIO_BASE}/accounts`, {
        headers: { Authorization: `Bearer ${zernioKey}` },
      });
      lastStatus = allRes.status;
      lastText = await allRes.text();
      if (allRes.ok) {
        try {
          const parsed = JSON.parse(lastText) as unknown;
          const all = extractAccountsArray(parsed);
          const filtered = all.filter((a) => accountBelongsToProfile(a, zernioProfileId));
          // Strict scoping: never return unfiltered accounts from the all-accounts fallback.
          // If profile metadata is missing and we cannot prove ownership, return [].
          return respondWithAccountsPayload(filtered);
        } catch {
          return new Response(JSON.stringify({ data: lastText }), {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        }
      }

      return new Response(
        JSON.stringify({
          error: "Could not load connected accounts",
          status: lastStatus,
          details: lastText.slice(0, 500),
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (action === "analytics") {
      const platform = body.platform?.trim().toLowerCase();
      if (!platform || !body.fromDate || !body.toDate) {
        return new Response(
          JSON.stringify({ error: "platform, fromDate, and toDate are required (YYYY-MM-DD)" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const q = new URLSearchParams({
        platform,
        fromDate: body.fromDate,
        toDate: body.toDate,
        profileId: zernioProfileId,
      });
      const aid = body.accountId?.trim();
      if (aid) q.set("accountId", aid);
      const res = await fetch(`${ZERNIO_BASE}/analytics?${q.toString()}`, {
        headers: { Authorization: `Bearer ${zernioKey}` },
      });
      const text = await res.text();
      let json: unknown = text;
      try {
        json = JSON.parse(text) as unknown;
      } catch {
        /* raw text */
      }
      if (!res.ok) {
        return new Response(
          JSON.stringify({
            error: "Could not load analytics",
            status: res.status,
            details: json,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ data: json }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "inboxConversations") {
      const platform = body.platform?.trim().toLowerCase();
      const accountId = body.accountId?.trim();
      if (!platform || !accountId) {
        return new Response(JSON.stringify({ error: "platform and accountId are required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const q = new URLSearchParams({
        profileId: zernioProfileId,
        platform,
        accountId,
      });
      const st = body.status?.trim();
      if (st) q.set("status", st);
      const so = body.sortOrder?.trim();
      if (so) q.set("sortOrder", so);
      const lim = typeof body.limit === "number" && Number.isFinite(body.limit)
        ? Math.min(100, Math.max(1, Math.floor(body.limit)))
        : 50;
      q.set("limit", String(lim));
      const cur = body.cursor?.trim();
      if (cur) q.set("cursor", cur);

      const res = await fetch(`${ZERNIO_BASE}/inbox/conversations?${q.toString()}`, {
        headers: { Authorization: `Bearer ${zernioKey}` },
      });
      const text = await res.text();
      let json: unknown = text;
      try {
        json = JSON.parse(text) as unknown;
      } catch {
        /* raw */
      }
      if (!res.ok) {
        return new Response(
          JSON.stringify({
            error: "Could not load conversations",
            status: res.status,
            details: json,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ data: json }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    }

    if (action === "inboxMessages") {
      const conversationId = body.conversationId?.trim();
      const accountId = body.accountId?.trim();
      if (!conversationId || !accountId) {
        return new Response(JSON.stringify({ error: "conversationId and accountId are required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const q = new URLSearchParams({ accountId });
      const res = await fetch(
        `${ZERNIO_BASE}/inbox/conversations/${encodeURIComponent(conversationId)}/messages?${q.toString()}`,
        { headers: { Authorization: `Bearer ${zernioKey}` } },
      );
      const text = await res.text();
      let json: unknown = text;
      try {
        json = JSON.parse(text) as unknown;
      } catch {
        /* raw */
      }
      if (!res.ok) {
        return new Response(
          JSON.stringify({
            error: "Could not load messages",
            status: res.status,
            details: json,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ data: json }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    }

    if (action === "inboxSendMessage") {
      const conversationId = body.conversationId?.trim();
      const accountId = body.accountId?.trim();
      const message = body.message?.trim();
      if (!conversationId || !accountId) {
        return new Response(JSON.stringify({ error: "conversationId and accountId are required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!message) {
        return new Response(JSON.stringify({ error: "message is required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const res = await fetch(
        `${ZERNIO_BASE}/inbox/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: "POST",
          headers: zernioHeaders,
          body: JSON.stringify({ accountId, message }),
        },
      );
      const text = await res.text();
      let json: unknown = text;
      try {
        json = JSON.parse(text) as unknown;
      } catch {
        /* raw */
      }
      if (!res.ok) {
        return new Response(
          JSON.stringify({
            error: "Could not send message",
            status: res.status,
            details: json,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      // Provider sometimes returns HTTP 200 with { success: false, error, code } — treat as failure
      if (
        json &&
        typeof json === "object" &&
        !Array.isArray(json) &&
        "success" in json &&
        (json as Record<string, unknown>).success === false
      ) {
        return new Response(
          JSON.stringify({
            error: "Could not send message",
            status: res.status,
            details: json,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ data: json }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    }

    if (action === "createPost") {
      const postPayload = body.postPayload;
      if (
        !postPayload ||
        typeof postPayload !== "object" ||
        Array.isArray(postPayload)
      ) {
        return new Response(JSON.stringify({ error: "postPayload object is required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const res = await fetch(`${ZERNIO_BASE}/posts`, {
        method: "POST",
        headers: zernioHeaders,
        body: JSON.stringify(postPayload),
      });
      const text = await res.text();
      let json: unknown = text;
      try {
        json = JSON.parse(text) as unknown;
      } catch {
        /* raw */
      }
      if (!res.ok) {
        return new Response(
          JSON.stringify({
            error: "Could not create post",
            status: res.status,
            details: json,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (
        json &&
        typeof json === "object" &&
        !Array.isArray(json) &&
        "success" in json &&
        (json as Record<string, unknown>).success === false
      ) {
        return new Response(
          JSON.stringify({
            error: "Could not create post",
            status: res.status,
            details: json,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ data: json }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("social-connection-proxy error", err);
    const message = err instanceof Error ? err.message : "Internal error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
