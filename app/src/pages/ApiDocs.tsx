import { Link } from "react-router-dom";
import { SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { SUPABASE_URL } from "@/integrations/supabase/client";
import { BookOpen, Bot, Braces, Copy, ExternalLink, KeyRound } from "lucide-react";

const API_V1_BASE = `${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/api-v1`;

/** Single clipboard payload for AI assistants (Claude Cowork, etc.). No real secrets — use env placeholders. */
function buildAiIntegrationContext(): string {
  return `# HindSight HTTP API v1 — integration context for AI assistants

Use this API to read a user's tracked social accounts and top posts, add new accounts, and (with a user JWT) manage API keys. The product is **HindSight** (hindsight.social).

## Base URL (production)
\`${API_V1_BASE}\`
All paths below are appended to this base (no trailing slash on paths).

## Authentication
- **Data endpoints** (\`GET/POST /accounts\`, \`GET /top-posts\`): \`Authorization: Bearer <HS_API_KEY>\` where the key looks like \`hs_live_...\` (created in the HindSight app under Profile → API Keys).
- **Key management** (\`GET/POST /keys\`, \`POST /keys/:id/revoke\`): \`Authorization: Bearer <SUPABASE_JWT>\` — the logged-in user's Supabase **access token** (not the anon key, not \`hs_live_\`).
- **Health** (\`GET /health\`): no auth.
- Do not paste real API keys or JWTs into public chats; store them in environment variables (\`HS_API_KEY\`, \`SUPABASE_ACCESS_TOKEN\`).

## Rate limiting
API key requests are best-effort limited (on the order of ~60 requests per minute per key).

---

## Endpoints

### GET /health
Check that the Edge Function is up. Response includes \`hasServiceRoleKey\` (boolean).

\`\`\`bash
curl -sS "${API_V1_BASE}/health"
\`\`\`

### GET /keys (JWT)
List API keys (metadata only; never the secret).

\`\`\`bash
curl -sS "${API_V1_BASE}/keys" \\
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN"
\`\`\`

### POST /keys (JWT)
Create a key. Response returns \`key\` (shown once) and \`meta\`.

\`\`\`bash
curl -sS -X POST "${API_V1_BASE}/keys" \\
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"my-integration"}'
\`\`\`

### POST /keys/:id/revoke (JWT)
Revoke by key id from the list response.

\`\`\`bash
curl -sS -X POST "${API_V1_BASE}/keys/$API_KEY_ID/revoke" \\
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN"
\`\`\`

### GET /accounts (API key)
Returns \`{ "accounts": [ ... ] }\` — rows from \`v_account_summaries\` for the key owner (usernames, platform, \`platform_user_id\`, stats, etc.).

\`\`\`bash
curl -sS "${API_V1_BASE}/accounts" \\
  -H "Authorization: Bearer $HS_API_KEY"
\`\`\`

### POST /accounts (API key)
Body JSON: \`{ "platform": "instagram" | "youtube" | "tiktok", "username": "handle_without_at" }\`
Inserts a \`social_accounts\` row and **triggers the same analyze/scrape Edge Function as the dashboard** (\`analyze-instagram-account\`, \`analyze-youtube-account\`, or \`analyze-tiktok-account\`) in the background.
Response: \`{ "account": {...}, "analysis_triggered": true, "analyze_function": "..." }\`.

\`\`\`bash
curl -sS -X POST "${API_V1_BASE}/accounts" \\
  -H "Authorization: Bearer $HS_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"platform":"instagram","username":"example"}'
\`\`\`

### GET /top-posts (API key)
Query string parameters (all optional unless noted):
- \`platforms\` — CSV: \`instagram,youtube,tiktok\` (default: all three)
- \`accountIds\` — CSV of \`platform_user_id\` values (filter to those accounts)
- \`tagIds\` — CSV of tag UUIDs (HindSight tags)
- \`from\` / \`to\` — ISO timestamps
- \`timePeriod\` — \`week\` | \`month\` | \`3months\` | \`6months\` | \`year\` | \`all\`
- \`minViews\`, \`minLikes\` — numbers
- \`sortBy\` — \`views\` | \`likes\` | \`comments\` | \`engagement\` | \`date\` (default \`views\`)
- \`sortOrder\` — \`asc\` | \`desc\` (default \`desc\`)
- \`limit\` — 1–100 (default 10)

Returns \`{ "posts": [ ... ] }\` with merged posts across platforms, sorted per \`sortBy\`/\`sortOrder\`, capped at \`limit\`.

\`\`\`bash
curl -sS "${API_V1_BASE}/top-posts?platforms=instagram,youtube&timePeriod=month&limit=20&sortBy=views&sortOrder=desc" \\
  -H "Authorization: Bearer $HS_API_KEY"
\`\`\`

---

## Errors
- Missing or invalid API key on data routes: **401** with \`{ "error": "..." }\`.
- Invalid body on POST /accounts (e.g. wrong platform): **400**.
- Server misconfiguration: **500** (e.g. missing service role on the Edge Function for data routes).

## What you should do as the AI
1. Ask the human for \`HS_API_KEY\` (and \`SUPABASE_ACCESS_TOKEN\` only if they need /keys).
2. Use \`GET /accounts\` to discover \`platform_user_id\` values for filters.
3. Use \`GET /top-posts\` with appropriate query params for analytics-style questions.
4. Use \`POST /accounts\` to add tracking; warn that scraping/ingest is asynchronous.

---
Generated from HindSight in-app API reference. Base URL is fixed for this deployment.
`;
}

const SNIPPETS = {
  listKeys: `curl -sS "${API_V1_BASE}/keys" \\
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN"`,
  createKey: `curl -sS -X POST "${API_V1_BASE}/keys" \\
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"my-integration"}'`,
  revokeKey: `curl -sS -X POST "${API_V1_BASE}/keys/$API_KEY_ID/revoke" \\
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN"`,
  health: `curl -sS "${API_V1_BASE}/health"`,
  listAccounts: `curl -sS "${API_V1_BASE}/accounts" \\
  -H "Authorization: Bearer $HS_API_KEY"`,
  addAccount: `curl -sS -X POST "${API_V1_BASE}/accounts" \\
  -H "Authorization: Bearer $HS_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"platform":"instagram","username":"example"}'`,
  topPosts: `curl -sS "${API_V1_BASE}/top-posts?platforms=instagram,youtube&timePeriod=month&limit=20" \\
  -H "Authorization: Bearer $HS_API_KEY"`,
};

function CurlBlock({ label, code }: { label: string; code: string }) {
  const { toast } = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast({ title: "Copied", description: `${label} snippet is on the clipboard.` });
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <Button type="button" variant="outline" size="sm" className="border-2 border-foreground h-8" onClick={copy}>
          <Copy className="h-3.5 w-3.5 mr-1.5" />
          Copy
        </Button>
      </div>
      <pre className="text-xs font-mono whitespace-pre-wrap break-all border-2 border-foreground bg-background p-3 rounded-sm max-h-[280px] overflow-auto">
        {code}
      </pre>
    </div>
  );
}

export default function ApiDocs() {
  const { toast } = useToast();

  const copyAiContext = async () => {
    try {
      await navigator.clipboard.writeText(buildAiIntegrationContext());
      toast({
        title: "Copied for AI",
        description: "Full HindSight API context is on the clipboard. Paste into Claude Cowork or your agent.",
      });
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen flex w-full bg-background">
      <AppSidebar />
      <SidebarInset className="flex flex-col">
        <PageHeader
          title="API reference"
          description="HTTP API v1 — accounts, top posts, and API key management"
          icon={Braces}
          variant="sticky"
          actions={
            <Button asChild variant="outline" className="border-2 border-foreground shadow-brutal-sm">
              <Link to="/profile">
                <KeyRound className="h-4 w-4 mr-2" />
                Manage API keys
              </Link>
            </Button>
          }
        />
        <div className="flex-1 p-6">
          <div className="max-w-3xl mx-auto space-y-6">
            <Card className="border-2 border-foreground shadow-brutal-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BookOpen className="h-5 w-5 text-primary" />
                  Overview
                </CardTitle>
                <CardDescription>
                  All paths are relative to the Edge Function base URL. Create and revoke keys in{" "}
                  <Link to="/profile" className="underline font-medium text-foreground">
                    Profile
                  </Link>
                  .
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <p className="font-medium mb-1">Base URL</p>
                  <code className="text-xs font-mono block border-2 border-foreground bg-muted/50 p-2 rounded-sm break-all">
                    {API_V1_BASE}
                  </code>
                </div>
                <div className="space-y-2">
                  <p className="font-medium">Authentication</p>
                  <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                    <li>
                      <strong className="text-foreground">Data endpoints</strong> (
                      <code className="text-xs">/accounts</code>, <code className="text-xs">/top-posts</code>
                      ):{" "}
                      <code className="text-xs">Authorization: Bearer hs_live_…</code>
                    </li>
                    <li>
                      <strong className="text-foreground">Key management</strong> (<code className="text-xs">/keys</code>
                      ): Supabase user <strong className="text-foreground">JWT</strong> access token (same as the logged-in
                      app session).
                    </li>
                  </ul>
                </div>
                <p className="text-muted-foreground text-xs">
                  Full v1 is implemented as the <code className="font-mono">api-v1</code> Edge Function. Data routes need{" "}
                  <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> set on the function in the Supabase
                  dashboard.
                </p>
                           </CardContent>
            </Card>

            <Card className="border-2 border-foreground shadow-brutal-sm border-primary/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Bot className="h-5 w-5 text-primary" />
                  Copy to AI
                </CardTitle>
                <CardDescription>
                  One paste for Claude Cowork, ChatGPT, or other agents: base URL, auth rules, every endpoint, curl examples,
                  and behavioral notes (including that{" "}
                  <code className="font-mono text-xs">POST /accounts</code> starts the same scrape pipeline as the app). Uses{" "}
                  <code className="font-mono text-xs">$HS_API_KEY</code> /{" "}
                  <code className="font-mono text-xs">$SUPABASE_ACCESS_TOKEN</code> placeholders—no secrets embedded.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col sm:flex-row sm:items-center gap-3">
                <Button
                  type="button"
                  onClick={copyAiContext}
                  className="border-2 border-foreground shadow-brutal-sm hover:-translate-y-0.5 transition-all w-full sm:w-auto"
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy full context for AI assistants
                </Button>
                <p className="text-xs text-muted-foreground sm:max-w-md">
                  After pasting, tell the model your real key via env or a secure note—never commit secrets to a repo.
                </p>
              </CardContent>
            </Card>

            <Card className="border-2 border-foreground shadow-brutal-sm">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-lg">Health</CardTitle>
                  <Badge variant="secondary" className="border border-foreground">
                    GET
                  </Badge>
                  <code className="text-sm font-mono">/health</code>
                </div>
                <CardDescription>Optional check that the function is reachable (no auth).</CardDescription>
              </CardHeader>
              <CardContent>
                <CurlBlock label="curl" code={SNIPPETS.health} />
              </CardContent>
            </Card>

            <Card className="border-2 border-foreground shadow-brutal-sm">
              <CardHeader>
                <CardTitle className="text-lg">Key management (JWT)</CardTitle>
                <CardDescription>Use your Supabase access token, not an API key.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <Badge variant="secondary" className="border border-foreground">
                      GET
                    </Badge>
                    <code className="text-sm font-mono">/keys</code>
                    <span className="text-sm text-muted-foreground">List keys (metadata only; never the secret).</span>
                  </div>
                  <CurlBlock label="List keys" code={SNIPPETS.listKeys} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <Badge variant="secondary" className="border border-foreground">
                      POST
                    </Badge>
                    <code className="text-sm font-mono">/keys</code>
                    <span className="text-sm text-muted-foreground">Create key. Response includes the secret once.</span>
                  </div>
                  <CurlBlock label="Create key" code={SNIPPETS.createKey} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <Badge variant="secondary" className="border border-foreground">
                      POST
                    </Badge>
                    <code className="text-sm font-mono">/keys/:id/revoke</code>
                  </div>
                  <CurlBlock label="Revoke key" code={SNIPPETS.revokeKey} />
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-foreground shadow-brutal-sm">
              <CardHeader>
                <CardTitle className="text-lg">Accounts (API key)</CardTitle>
                <CardDescription>Read and add tracked accounts for the key owner.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <Badge variant="secondary" className="border border-foreground">
                      GET
                    </Badge>
                    <code className="text-sm font-mono">/accounts</code>
                  </div>
                  <CurlBlock label="List accounts" code={SNIPPETS.listAccounts} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <Badge variant="secondary" className="border border-foreground">
                      POST
                    </Badge>
                    <code className="text-sm font-mono">/accounts</code>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    Body: <code className="font-mono text-xs">platform</code> —{" "}
                    <code className="font-mono text-xs">instagram</code> | <code className="font-mono text-xs">youtube</code>{" "}
                    | <code className="font-mono text-xs">tiktok</code>; <code className="font-mono text-xs">username</code>{" "}
                    without <code className="font-mono text-xs">@</code>. After insert, the same analyze Edge Function as the
                    dashboard is invoked in the background (<code className="font-mono text-xs">analyze-*-account</code>).
                    Response includes <code className="font-mono text-xs">analysis_triggered</code> and{" "}
                    <code className="font-mono text-xs">analyze_function</code>.
                  </p>
                  <CurlBlock label="Add account" code={SNIPPETS.addAccount} />
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-foreground shadow-brutal-sm">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-lg">Top posts</CardTitle>
                  <Badge variant="secondary" className="border border-foreground">
                    GET
                  </Badge>
                  <code className="text-sm font-mono">/top-posts</code>
                </div>
                <CardDescription>Query parameters (all optional unless noted).</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1">
                  <li>
                    <code className="font-mono text-xs">platforms</code> — CSV:{" "}
                    <code className="font-mono text-xs">instagram,youtube,tiktok</code> (default: all)
                  </li>
                  <li>
                    <code className="font-mono text-xs">accountIds</code> — CSV of{" "}
                    <code className="font-mono text-xs">platform_user_id</code>
                  </li>
                  <li>
                    <code className="font-mono text-xs">tagIds</code> — CSV of tag UUIDs
                  </li>
                  <li>
                    <code className="font-mono text-xs">from</code> / <code className="font-mono text-xs">to</code> — ISO
                    timestamps
                  </li>
                  <li>
                    <code className="font-mono text-xs">timePeriod</code> —{" "}
                    <code className="font-mono text-xs">week|month|3months|6months|year|all</code>
                  </li>
                  <li>
                    <code className="font-mono text-xs">minViews</code>, <code className="font-mono text-xs">minLikes</code>
                  </li>
                  <li>
                    <code className="font-mono text-xs">sortBy</code> —{" "}
                    <code className="font-mono text-xs">views|likes|comments|engagement|date</code> (default{" "}
                    <code className="font-mono text-xs">views</code>)
                  </li>
                  <li>
                    <code className="font-mono text-xs">sortOrder</code> — <code className="font-mono text-xs">asc|desc</code>
                  </li>
                  <li>
                    <code className="font-mono text-xs">limit</code> — 1–100 (default 10)
                  </li>
                </ul>
                <CurlBlock label="Example" code={SNIPPETS.topPosts} />
              </CardContent>
            </Card>

            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              Developer copy also lives in the repository README under “Supabase Edge API (v1)”.
            </p>
          </div>
        </div>
      </SidebarInset>
    </div>
  );
}
