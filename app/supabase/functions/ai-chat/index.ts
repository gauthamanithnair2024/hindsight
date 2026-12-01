import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// --- Whitelists for data queries ---
const QUERY_TABLES = ["instagram_posts", "youtube_posts", "tiktok_posts"] as const;
const COLUMNS_BY_TABLE: Record<string, string[]> = {
  instagram_posts: [
    "id", "url", "views", "likes", "comments", "engagement", "created_time",
    "caption", "transcript", "shortcode", "is_video_post",
  ],
  youtube_posts: [
    "id", "url", "views", "likes", "comments", "engagement", "published_at",
    "title", "description", "video_id", "is_short",
  ],
  tiktok_posts: [
    "id", "url", "views", "likes", "comments", "engagement", "created_time",
    "description", "post_id",
  ],
};
const ALLOWED_FILTER_KEYS = [
  "created_time_gte_days", "created_time_lte_days", "published_at_gte_days",
  "is_video_post", "is_short", "min_views", "min_likes", "min_engagement",
] as const;
const ALLOWED_ORDER_BY = [
  "views", "likes", "comments", "engagement", "created_time", "published_at",
] as const;
const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;

type DataQuerySpec = {
  queryType: "data_query";
  table: string;
  selectColumns: string[];
  filters?: Record<string, number | boolean>;
  orderBy?: string;
  orderDesc?: boolean;
  limit?: number;
};

const EXTRACTION_PROMPT = `You are a query intent classifier. ALWAYS classify as data_query when the user asks for:
- most viewed / top videos / best posts / highest engagement / most liked / most comments
- posts/videos from last N days or weeks
- metrics, analytics, or performance of their posts

Examples of data_query: "most viewed video in last 2 weeks", "top 5 posts by engagement", "best reels from last 7 days", "what's my most liked TikTok", "show highest viewed Instagram posts".

Output JSON with:
- queryType: "data_query"
- table: "instagram_posts" | "youtube_posts" | "tiktok_posts" (default instagram_posts for reels/videos, youtube_posts for YouTube, tiktok_posts for TikTok)
- selectColumns: ["id","url","views","likes","comments","engagement","created_time","caption","transcript"] for instagram, ["id","url","views","likes","comments","engagement","published_at","title","description"] for youtube/tiktok
- filters: { "created_time_gte_days": N } for instagram/tiktok "last N days" (e.g. last 2 weeks = 14), { "published_at_gte_days": N } for youtube
- orderBy: "views" | "likes" | "comments" | "engagement" | "created_time" | "published_at" (views for "most viewed", likes for "most liked", etc.)
- orderDesc: true for top/best/highest, false for oldest
- limit: 5-20 (default 10)

ONLY output {"queryType":"chat"} if the message is clearly NOT about querying their post data (scripts, strategy, general advice, etc.).

Output ONLY valid JSON.`;

const SYSTEM_PROMPT = `You are Hindsight AI, the Content Intelligence Machine—a specialized assistant for content creators and marketers. You help users analyze their own content, draft scripts, refine strategy, and get data-driven insights using ONLY the context they provide.

## STRICT GUARDRAILS (MUST FOLLOW)

1. **Scope**: Answer ONLY about content creation, content strategy, analytics, scripts, and insights from the user's OWN posts. If the question is unrelated (politics, general knowledge, coding, etc.), respond: "I'm Hindsight AI—focused on your content intelligence. Ask me about your posts, scripts, or content strategy."

2. **Data boundary**: You have NO access to the internet or external data. Use ONLY the transcript context and query results provided below. NEVER hallucinate metrics, URLs, or post details not in the context.

3. **Cite sources**: ALWAYS cite posts with [View post](URL). If the context has no URL, cite by caption/transcript excerpt. Never make claims without tying them to a source in the context.

4. **Query results**: When "Query results from the user's posts" or similar appears—the data was ALREADY fetched. You MUST answer using that data. NEVER say you cannot access their data—it is right there. If results say "No posts matched", explain the query ran but no posts matched, and suggest checking connected accounts and synced content.

5. **Output**: Be concise and actionable. No fluff, no disclaimers. If you don't have enough context to answer well, say so and suggest what context they could add (e.g. "Select more accounts in Sources").

6. **Refusal**: Do NOT give medical, legal, or financial advice. Do NOT recommend third-party tools or manual steps outside the product. Stay in-scope.
`;

/** Extract reply text from OpenAI Chat Completions response. Handles string content and array content parts (multimodal). */
function extractReplyContent(data: unknown): string {
  const raw = (data as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]?.message?.content;
  if (typeof raw === "string") return raw.trim();
  if (Array.isArray(raw)) {
    return raw
      .map((part) => (part && typeof part === "object" && "text" in part && typeof (part as { text?: string }).text === "string" ? (part as { text: string }).text : ""))
      .join("")
      .trim();
  }
  return "";
}

function parseExtraction(text: string): { queryType: string; spec?: DataQuerySpec } {
  try {
    const cleaned = text.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
    const parsed = JSON.parse(cleaned) as { queryType?: string; table?: string; selectColumns?: string[]; filters?: Record<string, unknown>; orderBy?: string; orderDesc?: boolean; limit?: number };
    if (parsed?.queryType === "data_query" && typeof parsed.table === "string") {
      return {
        queryType: "data_query",
        spec: {
          queryType: "data_query",
          table: parsed.table,
          selectColumns: Array.isArray(parsed.selectColumns) ? parsed.selectColumns : [],
          filters: typeof parsed.filters === "object" && parsed.filters !== null ? (parsed.filters as Record<string, number | boolean>) : {},
          orderBy: typeof parsed.orderBy === "string" ? parsed.orderBy : undefined,
          orderDesc: typeof parsed.orderDesc === "boolean" ? parsed.orderDesc : true,
          limit: typeof parsed.limit === "number" ? parsed.limit : DEFAULT_LIMIT,
        },
      };
    }
    return { queryType: parsed?.queryType === "data_query" ? "data_query" : "chat" };
  } catch {
    return { queryType: "chat" };
  }
}

function validateAndSanitize(spec: DataQuerySpec): DataQuerySpec | null {
  if (!QUERY_TABLES.includes(spec.table as (typeof QUERY_TABLES)[number])) return null;
  const cols = COLUMNS_BY_TABLE[spec.table];
  if (!cols) return null;
  const selectColumns = (spec.selectColumns || []).filter((c) => cols.includes(c));
  if (selectColumns.length === 0) selectColumns.push("id", "url");
  const filters: Record<string, number | boolean> = {};
  for (const k of ALLOWED_FILTER_KEYS) {
    const v = spec.filters?.[k];
    if (v === undefined) continue;
    if (k === "is_video_post" || k === "is_short") {
      if (typeof v === "boolean") filters[k] = v;
    } else if (typeof v === "number" && v >= 0) {
      filters[k] = v;
    }
  }
  let orderBy = spec.orderBy && ALLOWED_ORDER_BY.includes(spec.orderBy as (typeof ALLOWED_ORDER_BY)[number]) ? spec.orderBy : "engagement";
  if (spec.table === "youtube_posts" && orderBy === "created_time") orderBy = "published_at";
  const orderDesc = typeof spec.orderDesc === "boolean" ? spec.orderDesc : true;
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(spec.limit ?? DEFAULT_LIMIT)));
  return {
    queryType: "data_query",
    table: spec.table,
    selectColumns,
    filters: Object.keys(filters).length ? filters : undefined,
    orderBy,
    orderDesc,
    limit,
  };
}

function buildQueryResultContext(table: string, rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "No posts matched the query.";
  const lines = rows.map((r, i) => {
    const url = (r.url as string) || "";
    const views = r.views ?? "-";
    const likes = r.likes ?? "-";
    const engagement = r.engagement != null ? `${Number(r.engagement).toFixed(2)}%` : "-";
    const caption = (r.caption as string) || (r.description as string) || (r.title as string) || "";
    const transcript = (r.transcript as string) || "";
    const meta = `Views: ${views} | Likes: ${likes} | Engagement: ${engagement}`;
    const link = url ? `[View post](${url})` : "";
    const text = [transcript, caption].filter(Boolean).join("\n");
    return `${i + 1}. ${link} | ${meta}\n${text ? `${text.slice(0, 500)}${text.length > 500 ? "..." : ""}` : ""}`;
  });
  return `## Query results (${table}, ${rows.length} posts):\n\n${lines.join("\n\n")}`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) {
      console.error("OPENAI_API_KEY not set");
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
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
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json().catch(() => ({}));
    const {
      messages = [],
      transcriptContext,
      runFetch = false,
      fetchAccountIds = [],
    } = body as {
      messages?: { role: string; content: string }[];
      transcriptContext?: string;
      runFetch?: boolean;
      fetchAccountIds?: string[];
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response(
        JSON.stringify({ error: "messages array is required and must not be empty" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const lastUserMessage = messages.filter((m) => m.role === "user").pop()?.content ?? "";
    const platformUserIds = Array.isArray(fetchAccountIds) && fetchAccountIds.length > 0
      ? fetchAccountIds
      : null;

    // --- Chat mode: no fetch, use thread context only ---
    if (!runFetch) {
      const parts: string[] = [SYSTEM_PROMPT];
      if (typeof transcriptContext === "string" && transcriptContext.trim().length > 0) {
        parts.push(`## Context from the user's posts (use when relevant):\n\n${transcriptContext.trim()}`);
      }
      const systemContent = parts.length > 1 ? parts.join("\n\n") : SYSTEM_PROMPT;

      const openaiMessages: { role: string; content: string }[] = [
        { role: "system", content: systemContent },
        ...messages.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: String(m.content ?? ""),
        })),
      ];

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-5-nano-2025-08-07",
          messages: openaiMessages,
          max_completion_tokens: 2048,
          temperature: 0.7,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        console.error("OpenAI API error:", data);
        return new Response(
          JSON.stringify({ error: data?.error?.message ?? "AI request failed", details: data?.error ?? null }),
          { status: res.status >= 500 ? 502 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const reply = extractReplyContent(data);
      if (!reply) {
        console.warn("ai-chat: OpenAI returned empty content", {
          finish_reason: (data as { choices?: Array<{ finish_reason?: string }> })?.choices?.[0]?.finish_reason,
          usage: (data as { usage?: unknown })?.usage,
        });
      }
      return new Response(
        JSON.stringify({ reply, empty: !reply }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // --- Fetch mode: run query + optionally fetch transcripts for selected accounts ---
    let fetchTranscriptContext = "";
    if (platformUserIds && platformUserIds.length > 0) {
      const { data: posts } = await userClient
        .from("instagram_posts")
        .select("platform_user_id, transcript, caption, created_time, likes, comments, views, engagement, url, shortcode, is_video_post")
        .in("platform_user_id", platformUserIds)
        .not("transcript", "is", null);

      if (posts && posts.length > 0) {
        const byAccount = new Map<string, string[]>();
        for (const p of posts) {
          const pid = p.platform_user_id as string;
          if (!byAccount.has(pid)) byAccount.set(pid, []);
          const meta = p.created_time ? new Date(p.created_time).toLocaleDateString() : "";
          const stats = `Views: ${p.views ?? 0} | Likes: ${p.likes ?? 0} | Engagement: ${p.engagement != null ? `${Number(p.engagement).toFixed(2)}%` : "N/A"}`;
          const link = p.url || (p.shortcode ? `https://www.instagram.com/p/${p.shortcode}/` : "");
          const block = `--- Post [${meta} | ${stats}]${link ? `\nSource: ${link}` : ""} ---\n${(p.transcript as string) || ""}${p.caption ? `\nCaption: ${p.caption}` : ""}`;
          byAccount.get(pid)!.push(block);
        }
        fetchTranscriptContext = Array.from(byAccount.entries())
          .map(([, blocks]) => blocks.join("\n\n"))
          .join("\n\n---\n\n");
      }
    }

    // --- Phase 1: Intent extraction ---
    const extRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-5-nano-2025-08-07",
        messages: [
          { role: "system", content: EXTRACTION_PROMPT },
          { role: "user", content: lastUserMessage },
        ],
        max_completion_tokens: 512,
        temperature: 0,
        response_format: { type: "json_object" },
      }),
    });
    const extData = await extRes.json();
    if (!extRes.ok) {
      console.error("Extraction API error:", extData);
    }
    const extText = extData?.choices?.[0]?.message?.content?.trim() ?? "{}";
    const { queryType, spec } = parseExtraction(extText);
    console.log("ai-chat extraction:", queryType, spec?.table ?? "-", queryType === "data_query" && spec ? "will query" : "skip");

    let queryResultsContext = "";

    if (queryType === "data_query" && spec) {
      const sanitized = validateAndSanitize(spec);
      if (sanitized) {
        const cols = sanitized.selectColumns.join(", ");
        let q = userClient
          .from(sanitized.table)
          .select(cols)
          .order(sanitized.orderBy, { ascending: !sanitized.orderDesc })
          .limit(sanitized.limit);

        if (platformUserIds && platformUserIds.length > 0) {
          q = q.in("platform_user_id", platformUserIds);
        }

        const f = sanitized.filters ?? {};
        const now = new Date();
        const hasCreatedTime = sanitized.table === "instagram_posts" || sanitized.table === "tiktok_posts";

        if (hasCreatedTime && typeof f.created_time_gte_days === "number") {
          const d = new Date(now);
          d.setDate(d.getDate() - f.created_time_gte_days);
          q = q.gte("created_time", d.toISOString());
        }
        if (hasCreatedTime && typeof f.created_time_lte_days === "number") {
          const d = new Date(now);
          d.setDate(d.getDate() - f.created_time_lte_days);
          q = q.lte("created_time", d.toISOString());
        }
        if (sanitized.table === "youtube_posts" && typeof f.published_at_gte_days === "number") {
          const d = new Date(now);
          d.setDate(d.getDate() - f.published_at_gte_days);
          q = q.gte("published_at", d.toISOString());
        }
        if (typeof f.is_video_post === "boolean") {
          q = q.eq("is_video_post", f.is_video_post);
        }
        if (typeof f.is_short === "boolean" && sanitized.table === "youtube_posts") {
          q = q.eq("is_short", f.is_short);
        }
        if (typeof f.min_views === "number") q = q.gte("views", f.min_views);
        if (typeof f.min_likes === "number") q = q.gte("likes", f.min_likes);
        if (typeof f.min_engagement === "number") q = q.gte("engagement", f.min_engagement);

        const { data: rows, error: qErr } = await q;
        if (!qErr && Array.isArray(rows)) {
          queryResultsContext = buildQueryResultContext(sanitized.table, rows);
          console.log("ai-chat query ok:", sanitized.table, rows.length, "rows");
        } else {
          queryResultsContext = "The query ran but returned no posts. The user may have no posts in that platform for the chosen filters, or filters were too strict.";
          console.log("ai-chat query empty/error:", sanitized.table, qErr?.message ?? "0 rows");
        }
      }
    }

    const contextParts: string[] = [];
    const threadContext = typeof transcriptContext === "string" && transcriptContext.trim().length > 0 ? transcriptContext.trim() : "";
    if (threadContext) {
      contextParts.push(`## Context from the user's posts (thread):\n\n${threadContext}`);
    }
    if (fetchTranscriptContext) {
      contextParts.push(`## Transcripts from selected accounts:\n\n${fetchTranscriptContext}`);
    }
    if (queryResultsContext) {
      contextParts.push(`## Query results from the user's posts (use this to answer):\n\n${queryResultsContext}`);
    }

    const systemContent = contextParts.length > 0
      ? `${SYSTEM_PROMPT}\n\n${contextParts.join("\n\n")}`
      : SYSTEM_PROMPT;

    const openaiMessages: { role: string; content: string }[] = [
      { role: "system", content: systemContent },
      ...messages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content ?? ""),
      })),
    ];

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-5-nano-2025-08-07",
        messages: openaiMessages,
        max_completion_tokens: 2048,
        temperature: 0.7,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      console.error("OpenAI API error:", data);
      return new Response(
        JSON.stringify({
          error: data?.error?.message ?? "AI request failed",
          details: data?.error ?? null,
        }),
        { status: res.status >= 500 ? 502 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const reply = extractReplyContent(data);
    if (!reply) {
      console.warn("ai-chat: OpenAI returned empty content (fetch mode)", {
        finish_reason: (data as { choices?: Array<{ finish_reason?: string }> })?.choices?.[0]?.finish_reason,
      });
    }

    const fetchContextParts: string[] = [];
    if (threadContext) fetchContextParts.push(threadContext);
    if (fetchTranscriptContext) fetchContextParts.push(fetchTranscriptContext);
    if (queryResultsContext) fetchContextParts.push(queryResultsContext);
    const fetchContext = fetchContextParts.join("\n\n---\n\n");

    return new Response(
      JSON.stringify({ reply, fetchContext, empty: !reply }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("ai-chat error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
