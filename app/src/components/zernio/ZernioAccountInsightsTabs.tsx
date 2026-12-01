import { useCallback, useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatNumber } from "@/utils/accountUtils";
import type {
  ZernioAnalyticsOverviewMeta,
  ZernioPeriodAnalytics,
  ZernioPostTableRow,
} from "@/utils/parseZernioAnalytics";
import {
  buildZernioDailySeries,
  countZernioPostsByMediaType,
  pickTopZernioPosts,
  sumZernioPostMetrics,
  zernioWeightedAvgEngagement,
} from "@/utils/parseZernioAnalytics";
import {
  isZernioInstagramUserPlaceholder,
  parseZernioInboxConversationsResponse,
  parseZernioInboxMessagesResponse,
  zernioInboxPlatformFilter,
  type ZernioInboxConversation,
} from "@/utils/zernioInbox";
import {
  BarChart3,
  Bookmark,
  BookmarkCheck,
  Link as LinkIcon,
  ChevronDown,
  ExternalLink,
  Eye,
  Heart,
  Image,
  Inbox,
  Loader2,
  PenLine,
  Send,
  MessageCircle,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import { SocialComposePostPanel } from "@/components/zernio/SocialComposePostPanel";

export type ZernioAccountInsightsTabsProps = {
  platform: string;
  username: string;
  externalProfileUrl?: string | null;
  isYouTube: boolean;
  fromDate: string;
  toDate: string;
  /** Label for the preset chosen in the page header (e.g. "3 months"). */
  rangePresetLabel: string;
  analyticsLoading: boolean;
  analyticsIsError: boolean;
  period: ZernioPeriodAnalytics | null;
  overviewMeta: ZernioAnalyticsOverviewMeta | null;
  postRows: ZernioPostTableRow[];
  totalFollowers: number;
  /** Workspace id for the social connection (required for inbox API). */
  workspaceId: string;
  /** Connected social account id — required for inbox. */
  accountId: string;
  /** Client tag id from URL (required for comment automation DB rules). */
  clientTagId: string;
  invokeConnection: (body: Record<string, unknown>) => Promise<Record<string, unknown>>;
};

function ZernioLiveInboxPanel({
  workspaceId,
  accountId,
  platform,
  clientTagId,
  invokeConnection,
}: {
  workspaceId: string;
  accountId: string;
  platform: string;
  clientTagId: string;
  invokeConnection: (body: Record<string, unknown>) => Promise<Record<string, unknown>>;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const inboxFilter = zernioInboxPlatformFilter(platform);
  const [selected, setSelected] = useState<ZernioInboxConversation | null>(null);
  const [draft, setDraft] = useState("");
  const [starredFeatureAvailable, setStarredFeatureAvailable] = useState(true);

  const isMissingTableError = (error: unknown) => {
    const msg = error instanceof Error ? error.message : String(error);
    return msg.includes("does not exist") || msg.includes("relation") || msg.includes("42P01");
  };

  const collectorQuery = useQuery({
    queryKey: ["zernio-collector-account", clientTagId],
    enabled: !!clientTagId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("zernio_collector_accounts")
        .select("*")
        .eq("client_tag_id", clientTagId)
        .maybeSingle();
      if (error) {
        if (isMissingTableError(error)) {
          setStarredFeatureAvailable(false);
          return null;
        }
        throw error;
      }
      return data as { account_id: string; platform: string; enabled: boolean } | null;
    },
  });

  const starredQuery = useQuery({
    queryKey: ["zernio-starred-posts", clientTagId],
    enabled: !!clientTagId,
    queryFn: async () => {
      if (!starredFeatureAvailable) return [];
      const { data, error } = await (supabase as any)
        .from("zernio_starred_posts")
        .select("*")
        .eq("client_tag_id", clientTagId)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) {
        if (isMissingTableError(error)) {
          setStarredFeatureAvailable(false);
          return [];
        }
        throw error;
      }
      return (data ?? []) as Array<{
        id: string;
        post_url: string;
        submitted_by: string | null;
        created_at: string;
        post_code: string | null;
      }>;
    },
  });

  useEffect(() => {
    setSelected(null);
    setDraft("");
  }, [workspaceId, accountId, inboxFilter]);

  /** Each thread is tied to the account id on its row; must match for load/send. */
  const threadAccountId = useMemo(() => {
    if (!selected) return accountId;
    const fromConv = selected.accountId?.trim();
    return fromConv || accountId;
  }, [selected, accountId]);

  const conversationsQuery = useInfiniteQuery({
    queryKey: ["social-inbox-conversations", workspaceId, accountId, inboxFilter],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const body: Record<string, unknown> = {
        action: "inboxConversations",
        zernioProfileId: workspaceId,
        accountId,
        platform: inboxFilter as string,
        limit: 30,
      };
      if (pageParam) body.cursor = pageParam;
      const res = await invokeConnection(body);
      return parseZernioInboxConversationsResponse(res.data ?? res);
    },
    enabled: !!inboxFilter && !!workspaceId && !!accountId,
    getNextPageParam: (last) => (last.hasMore && last.nextCursor ? last.nextCursor : undefined),
  });

  const flatConversations = useMemo(
    () => conversationsQuery.data?.pages.flatMap((p) => p.conversations) ?? [],
    [conversationsQuery.data],
  );

  const visibleConversations = useMemo(
    () => flatConversations.filter((c) => !isZernioInstagramUserPlaceholder(c.participantName)),
    [flatConversations],
  );

  useEffect(() => {
    if (!selected) return;
    if (!visibleConversations.some((c) => c.id === selected.id)) {
      setSelected(null);
    }
  }, [selected, visibleConversations]);

  const messagesQuery = useQuery({
    queryKey: ["social-inbox-messages", workspaceId, threadAccountId, selected?.id],
    queryFn: async () => {
      const res = await invokeConnection({
        action: "inboxMessages",
        zernioProfileId: workspaceId,
        accountId: threadAccountId,
        conversationId: selected!.id,
      });
      return parseZernioInboxMessagesResponse(res.data ?? res);
    },
    enabled: !!selected?.id && !!threadAccountId && !!workspaceId,
  });

  const sortedMessages = useMemo(() => {
    const list = messagesQuery.data ?? [];
    return [...list].sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return ta - tb;
    });
  }, [messagesQuery.data]);

  type SendMessageVars = {
    text: string;
    conversationId: string;
    accountId: string;
  };

  const sendMutation = useMutation({
    mutationFn: async (vars: SendMessageVars) => {
      await invokeConnection({
        action: "inboxSendMessage",
        zernioProfileId: workspaceId,
        accountId: vars.accountId,
        conversationId: vars.conversationId,
        message: vars.text,
      });
    },
    onSuccess: (_data, vars) => {
      setDraft("");
      void queryClient.invalidateQueries({
        queryKey: ["social-inbox-messages", workspaceId, vars.accountId, vars.conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["social-inbox-conversations", workspaceId, accountId, inboxFilter],
      });
    },
    onError: (err: unknown) => {
      toast({
        title: "Could not send",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    },
  });

  const setCollectorMutation = useMutation({
    mutationFn: async () => {
      if (!starredFeatureAvailable) throw new Error("Starred posts feature is not enabled in DB yet");
      if (!clientTagId) throw new Error("Missing client");
      const payload = {
        client_tag_id: clientTagId,
        zernio_profile_id: workspaceId,
        account_id: accountId,
        platform: inboxFilter ?? platform.toLowerCase(),
        enabled: true,
      };
      const { error } = await (supabase as any)
        .from("zernio_collector_accounts")
        .upsert(payload, { onConflict: "client_tag_id" });
      if (error) {
        if (isMissingTableError(error)) {
          setStarredFeatureAvailable(false);
          throw new Error("Run latest Supabase migrations to enable starred posts");
        }
        throw error;
      }
    },
    onSuccess: () => {
      toast({ title: "Collector account updated" });
      void queryClient.invalidateQueries({ queryKey: ["zernio-collector-account", clientTagId] });
    },
    onError: (err: unknown) =>
      toast({
        title: "Could not set collector account",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      }),
  });

  function extractInstagramLinks(text: string): Array<{ url: string; code: string | null }> {
    const urls = text.match(/https?:\/\/[^\s]+/gi) ?? [];
    const out: Array<{ url: string; code: string | null }> = [];
    for (const raw of urls) {
      try {
        const u = new URL(raw);
        const host = u.hostname.toLowerCase();
        if (!host.includes("instagram.com")) continue;
        const parts = u.pathname.split("/").filter(Boolean);
        if (parts.length < 2) continue;
        const bucket = parts[0].toLowerCase();
        if (bucket !== "p" && bucket !== "reel" && bucket !== "tv") continue;
        const code = parts[1];
        if (!code) continue;
        const canonical = `https://www.instagram.com/${bucket}/${code}`;
        out.push({ url: canonical, code });
      } catch {
        // ignore malformed urls
      }
    }
    return out;
  }

  const ingestMutation = useMutation({
    mutationFn: async () => {
      if (!starredFeatureAvailable) throw new Error("Starred posts feature is not enabled in DB yet");
      if (!clientTagId) throw new Error("Missing client");
      if (!selected) throw new Error("Select a conversation first");
      const inboundMessages = sortedMessages.filter((m) => (m.direction ?? "").toLowerCase() !== "outgoing");

      const candidates = inboundMessages.flatMap((m) =>
        extractInstagramLinks(m.message ?? "").map((x) => ({
          source_message_id: m.id ?? null,
          sender_name: m.senderName ?? null,
          message_text: m.message ?? "",
          post_url: x.url,
          post_code: x.code,
          raw_message: m as unknown as Record<string, unknown>,
        })),
      );

      if (candidates.length === 0) throw new Error("No Instagram post links found in incoming messages");

      const inboxRows = candidates.map((c) => ({
        client_tag_id: clientTagId,
        zernio_profile_id: workspaceId,
        collector_account_id: accountId,
        conversation_id: selected.id,
        source_message_id: c.source_message_id,
        sender_name: c.sender_name,
        message_text: c.message_text,
        extracted_urls: [c.post_url],
        raw_message: c.raw_message,
      }));

      const { data: insertedInbox, error: inboxErr } = await (supabase as any)
        .from("zernio_starred_posts_inbox")
        .insert(inboxRows)
        .select("id");
      if (inboxErr) {
        if (isMissingTableError(inboxErr)) {
          setStarredFeatureAvailable(false);
          throw new Error("Run latest Supabase migrations to enable starred posts");
        }
        throw inboxErr;
      }

      const starredRows = candidates.map((c, i) => ({
        client_tag_id: clientTagId,
        zernio_profile_id: workspaceId,
        collector_account_id: accountId,
        platform: "instagram",
        post_url: c.post_url,
        post_code: c.post_code,
        submitted_by: c.sender_name,
        source_inbox_id: insertedInbox?.[i]?.id ?? null,
        metadata: {
          detector: "inbox_link_parser",
          conversation_id: selected.id,
        },
      }));

      const { error: starErr } = await (supabase as any)
        .from("zernio_starred_posts")
        .upsert(starredRows, { onConflict: "client_tag_id,post_url" });
      if (starErr) {
        if (isMissingTableError(starErr)) {
          setStarredFeatureAvailable(false);
          throw new Error("Run latest Supabase migrations to enable starred posts");
        }
        throw starErr;
      }

      return candidates.length;
    },
    onSuccess: (count) => {
      toast({ title: "Starred posts imported", description: `${count} links indexed from this conversation.` });
      void queryClient.invalidateQueries({ queryKey: ["zernio-starred-posts", clientTagId] });
    },
    onError: (err: unknown) =>
      toast({
        title: "Import failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      }),
  });

  const flushSend = useCallback(
    (rawText: string) => {
      const t = rawText.trim();
      if (!t || sendMutation.isPending || !selected) return;
      sendMutation.mutate({
        text: t,
        conversationId: selected.id,
        accountId: threadAccountId,
      });
    },
    [selected, threadAccountId, sendMutation],
  );

  const sendDisabled =
    !draft.trim() || sendMutation.isPending || !selected || conversationsQuery.isError;

  return (
    <Card className="flex h-[min(70dvh,640px)] max-h-[min(90dvh,800px)] min-h-[360px] flex-col overflow-hidden border-2 border-foreground shadow-brutal-sm rounded-none">
      <CardHeader className="shrink-0 space-y-1 border-b-2 border-foreground bg-muted/30 px-4 py-3 sm:px-5">
        <CardTitle className="flex items-center gap-2 text-base font-black tracking-tight sm:text-lg">
          <Inbox className="h-5 w-5 shrink-0" aria-hidden />
          Direct messages
        </CardTitle>
        <CardDescription className="text-xs leading-relaxed sm:text-sm">
          Direct message threads for this connected account ({inboxFilter ?? platform}). What you can send depends on the
          network — limits and attachments vary by platform.
        </CardDescription>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-2 border-foreground rounded-none font-bold"
            onClick={() => setCollectorMutation.mutate()}
            disabled={setCollectorMutation.isPending || !starredFeatureAvailable}
          >
            <Bookmark className="h-3.5 w-3.5 mr-1.5" />
            Use this account as collector
          </Button>
          <Button
            type="button"
            size="sm"
            className="border-2 border-foreground rounded-none font-bold"
            onClick={() => ingestMutation.mutate()}
            disabled={!selected || ingestMutation.isPending || !starredFeatureAvailable}
          >
            <LinkIcon className="h-3.5 w-3.5 mr-1.5" />
            Import links from selected chat
          </Button>
          {collectorQuery.data?.enabled ? (
            <Badge variant="secondary" className="border border-foreground/40 rounded-none">
              Collector: {collectorQuery.data.account_id === accountId ? "This account" : collectorQuery.data.account_id}
            </Badge>
          ) : null}
          {!starredFeatureAvailable ? (
            <Badge variant="destructive" className="rounded-none">
              Starred posts DB migration not applied
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col p-0">
        <div className="flex min-h-0 flex-1 flex-col border-t-2 border-foreground/10 md:grid md:grid-cols-[minmax(252px,300px)_minmax(0,1fr)] md:grid-rows-1 md:items-stretch">
          {/* Conversation list — capped height on narrow screens, fills column on md+ */}
          <div className="flex min-h-0 max-h-[min(38dvh,260px)] shrink-0 flex-col border-b-2 border-foreground md:max-h-none md:min-h-0 md:h-full md:border-b-0 md:border-r-2">
            <div className="shrink-0 border-b-2 border-foreground bg-muted/20 px-3 py-2 sm:px-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Conversations</p>
            </div>
            {conversationsQuery.isLoading ? (
              <div className="flex flex-1 items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
                <Loader2 className="h-6 w-6 shrink-0 animate-spin" aria-hidden />
                Loading…
              </div>
            ) : conversationsQuery.isError ? (
              <div className="overflow-y-auto p-4 text-sm text-destructive">
                {(conversationsQuery.error as Error)?.message ?? "Could not load inbox."}
              </div>
            ) : flatConversations.length === 0 ? (
              <div className="flex flex-1 items-center p-6 text-center text-sm text-muted-foreground">
                No conversations for this account yet.
              </div>
            ) : visibleConversations.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
                <p>No replyable conversations in this batch.</p>
                <p className="text-xs max-w-[240px]">
                  Threads labeled <span className="font-bold text-foreground">Instagram User</span> are hidden — they
                  usually can&apos;t be answered from here.
                </p>
              </div>
            ) : (
              <ul
                className="min-h-0 flex-1 list-none space-y-1 overflow-y-auto overscroll-y-contain px-2 py-2 sm:px-3 scroll-smooth [scrollbar-gutter:stable]"
                role="listbox"
                aria-label="Conversations"
              >
                {visibleConversations.map((c) => {
                  const active = selected?.id === c.id;
                  const title =
                    c.participantName || (c.id.length > 14 ? `${c.id.slice(0, 12)}…` : c.id);
                  return (
                    <li key={c.id} role="none">
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => setSelected(c)}
                        className={`w-full rounded-none border-2 px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                          active
                            ? "border-foreground bg-background shadow-brutal-sm"
                            : "border-transparent hover:border-foreground/30 hover:bg-muted/50"
                        }`}
                      >
                        <div className="flex gap-3">
                          {c.participantPicture ? (
                            <img
                              src={c.participantPicture}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-full border border-foreground object-cover"
                            />
                          ) : (
                            <div className="h-10 w-10 shrink-0 rounded-full border-2 border-foreground bg-muted" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-black sm:text-sm">{title}</p>
                            {c.lastMessage ? (
                              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                                {c.lastMessage}
                              </p>
                            ) : null}
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                              {c.updatedTime ? (
                                <span className="tabular-nums">
                                  {new Date(c.updatedTime).toLocaleString(undefined, {
                                    month: "short",
                                    day: "numeric",
                                    hour: "numeric",
                                    minute: "2-digit",
                                  })}
                                </span>
                              ) : null}
                              {typeof c.unreadCount === "number" && c.unreadCount > 0 ? (
                                <Badge className="h-5 border border-foreground px-1.5 text-[10px] font-bold rounded-none">
                                  {c.unreadCount}
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {conversationsQuery.hasNextPage ? (
              <div className="shrink-0 border-t-2 border-foreground p-2 sm:p-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 w-full rounded-none border-2 border-foreground text-xs font-bold sm:h-10 sm:text-sm"
                  disabled={conversationsQuery.isFetchingNextPage}
                  onClick={() => void conversationsQuery.fetchNextPage()}
                >
                  {conversationsQuery.isFetchingNextPage ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" aria-hidden />
                      Loading…
                    </>
                  ) : (
                    "Load more"
                  )}
                </Button>
              </div>
            ) : null}
          </div>

          {/* Thread + composer */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {!selected ? (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground sm:p-8">
                <MessageCircle className="mb-1 h-10 w-10 shrink-0 opacity-40" aria-hidden />
                <p className="max-w-sm leading-relaxed">
                  Select a conversation to read messages and reply. Use{" "}
                  <kbd className="pointer-events-none hidden rounded border border-foreground bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold sm:inline">
                    Enter
                  </kbd>
                  <span className="hidden sm:inline"> to send,</span>
                  <kbd className="pointer-events-none ml-1 hidden rounded border border-foreground bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold sm:inline">
                    Shift+Enter
                  </kbd>
                  <span className="hidden sm:inline"> for a new line.</span>
                </p>
              </div>
            ) : (
              <>
                <div className="shrink-0 border-b-2 border-foreground bg-muted/15 px-3 py-2.5 sm:px-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black sm:text-base">
                      {selected.participantName || "Conversation"}
                    </p>
                    <p className="truncate font-mono text-[10px] text-muted-foreground sm:text-xs" title={selected.id}>
                      {selected.id}
                    </p>
                  </div>
                </div>
                <div
                  className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3 py-3 sm:px-4 scroll-smooth [scrollbar-gutter:stable]"
                  role="log"
                  aria-live="polite"
                  aria-relevant="additions"
                  aria-label="Message thread"
                >
                  {messagesQuery.isLoading ? (
                    <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
                      <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden />
                    </div>
                  ) : messagesQuery.isError ? (
                    <p className="text-sm text-destructive">
                      {(messagesQuery.error as Error)?.message ?? "Could not load messages."}
                    </p>
                  ) : sortedMessages.length === 0 ? (
                    <p className="py-12 text-center text-sm text-muted-foreground">No messages in this thread.</p>
                  ) : (
                    <ul className="space-y-3 pb-1">
                      {sortedMessages.map((m, idx) => {
                        const outgoing = m.direction === "outgoing";
                        return (
                          <li
                            key={m.id || `m-${idx}`}
                            className={`flex ${outgoing ? "justify-end" : "justify-start"}`}
                          >
                            <div
                              className={`max-w-[min(100%,32rem)] border-2 border-foreground px-3 py-2 text-sm leading-relaxed shadow-brutal-sm sm:px-3.5 sm:py-2.5 ${
                                outgoing ? "bg-primary text-primary-foreground" : "bg-card"
                              }`}
                            >
                              {!outgoing && m.senderName ? (
                                <p className="mb-1 text-[10px] font-bold uppercase tracking-wide opacity-80">
                                  {m.senderName}
                                </p>
                              ) : null}
                              <p className="whitespace-pre-wrap break-words">{m.message || "—"}</p>
                              {m.createdAt ? (
                                <p
                                  className={`mt-1.5 text-[10px] tabular-nums ${outgoing ? "opacity-80" : "text-muted-foreground"}`}
                                >
                                  {new Date(m.createdAt).toLocaleString(undefined, {
                                    month: "short",
                                    day: "numeric",
                                    hour: "numeric",
                                    minute: "2-digit",
                                  })}
                                </p>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                <div className="shrink-0 space-y-2 border-t-2 border-foreground bg-muted/10 p-3 sm:p-4">
                  <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message…"
                    className="min-h-[4.5rem] resize-none rounded-none border-2 border-foreground text-sm leading-normal sm:min-h-[5rem]"
                    disabled={sendMutation.isPending}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        flushSend((e.currentTarget as HTMLTextAreaElement).value);
                      }
                    }}
                  />
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="hidden text-[10px] text-muted-foreground sm:block">
                      <kbd className="rounded border border-foreground/60 bg-background px-1 font-mono">Enter</kbd> send ·{" "}
                      <kbd className="rounded border border-foreground/60 bg-background px-1 font-mono">Shift+Enter</kbd>{" "}
                      newline
                    </p>
                    <Button
                      type="button"
                      className="w-full rounded-none border-2 border-foreground font-bold sm:w-auto sm:min-w-[7rem]"
                      disabled={sendDisabled}
                    onClick={() => flushSend(draft)}
                    >
                      {sendMutation.isPending ? (
                        <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" aria-hidden />
                      ) : (
                        <Send className="mr-2 h-4 w-4 shrink-0" aria-hidden />
                      )}
                      Send
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
        <div className="border-t-2 border-foreground/30 p-3 space-y-2 bg-muted/10">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Starred posts (recent)</p>
          {starredQuery.isLoading ? (
            <p className="text-xs text-muted-foreground">Loading...</p>
          ) : (starredQuery.data?.length ?? 0) === 0 ? (
            <p className="text-xs text-muted-foreground">No starred posts yet. Import links from a DM conversation.</p>
          ) : (
            <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
              {starredQuery.data!.map((s) => (
                <a
                  key={s.id}
                  href={s.post_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-xs border border-foreground/25 px-2 py-1 rounded-none hover:bg-background"
                >
                  <span className="font-semibold">{s.post_code ?? "post"}</span>
                  <span className="text-muted-foreground"> · {s.submitted_by ?? "unknown sender"}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function KpiTile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="border-2 border-foreground bg-card p-3 sm:p-4 shadow-brutal-sm flex flex-col justify-between min-h-[100px]">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4 shrink-0" />
        <span className="text-[10px] font-bold uppercase tracking-wide leading-tight">{label}</span>
      </div>
      <p className="text-xl sm:text-2xl font-black tabular-nums mt-2 truncate">{value}</p>
      {hint ? <p className="text-[10px] text-muted-foreground mt-1">{hint}</p> : null}
    </div>
  );
}

function formatEr(x: number): string {
  if (!Number.isFinite(x) || x <= 0) return "—";
  return x >= 10 ? `${Math.round(x)}%` : `${x.toFixed(2)}%`;
}

function ChartTooltipBox({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="border-2 border-foreground bg-background px-3 py-2 text-xs shadow-brutal-sm">
      <p className="font-bold mb-1">{label}</p>
      {payload.map((p) => (
        <p key={String(p.name)} className="tabular-nums">
          <span className="text-muted-foreground">{p.name}: </span>
          {typeof p.value === "number" ? formatNumber(p.value) : p.value}
        </p>
      ))}
    </div>
  );
}

function engagementFooter(row: ZernioPostTableRow) {
  const er =
    row.engagementRate > 0
      ? row.engagementRate >= 10
        ? `${Math.round(row.engagementRate)}%`
        : `${row.engagementRate.toFixed(1)}%`
      : "—";
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground border-t-2 border-foreground/10 pt-2 mt-2">
      <span className="inline-flex items-center gap-0.5 font-medium text-foreground">
        <Heart className="h-3 w-3" />
        {formatNumber(row.likes)}
      </span>
      <span className="inline-flex items-center gap-0.5 font-medium text-foreground">
        <MessageCircle className="h-3 w-3" />
        {formatNumber(row.comments)}
      </span>
      <span className="inline-flex items-center gap-0.5 font-medium text-foreground">
        <Share2 className="h-3 w-3" />
        {formatNumber(row.shares)}
      </span>
      <span className="inline-flex items-center gap-0.5 font-medium text-foreground">
        <Bookmark className="h-3 w-3" />
        {formatNumber(row.saves)}
      </span>
      <span className="inline-flex items-center gap-0.5 font-semibold text-foreground">
        <Eye className="h-3 w-3" />
        {formatNumber(row.views || row.impressions)}
      </span>
      <span className="font-bold text-primary">{er} ER</span>
    </div>
  );
}

export function ZernioAccountInsightsTabs({
  platform,
  username,
  externalProfileUrl,
  isYouTube,
  fromDate,
  toDate,
  rangePresetLabel,
  analyticsLoading,
  analyticsIsError,
  period,
  overviewMeta,
  postRows,
  totalFollowers,
  workspaceId,
  accountId,
  clientTagId,
  invokeConnection,
}: ZernioAccountInsightsTabsProps) {
  const dailySeries = useMemo(
    () => buildZernioDailySeries(postRows, fromDate, toDate),
    [postRows, fromDate, toDate],
  );

  const sums = useMemo(() => sumZernioPostMetrics(postRows), [postRows]);
  const weightedEr = useMemo(() => zernioWeightedAvgEngagement(postRows), [postRows]);
  const mediaMix = useMemo(() => countZernioPostsByMediaType(postRows), [postRows]);
  const topByViews = useMemo(() => pickTopZernioPosts(postRows, 5, "views"), [postRows]);

  const maxDailyPosts = useMemo(
    () => dailySeries.reduce((m, d) => Math.max(m, d.posts), 0),
    [dailySeries],
  );

  const chartDataInteractions = useMemo(
    () =>
      dailySeries.map((d) => ({
        ...d,
        interactions: d.interactions,
        viewsLine: d.views > 0 ? d.views : d.impressions,
      })),
    [dailySeries],
  );

  const inboxApiPlatform = zernioInboxPlatformFilter(platform);

  const dmLinks = useMemo(() => {
    const p = platform.toLowerCase();
    const links: { label: string; href: string }[] = [];
    if (p === "instagram") {
      links.push({ label: "Open Instagram inbox", href: "https://www.instagram.com/direct/inbox/" });
    }
    if (p === "facebook") {
      links.push({ label: "Open Facebook Messages", href: "https://www.facebook.com/messages/" });
    }
    if (p === "linkedin") {
      links.push({ label: "Open LinkedIn messaging", href: "https://www.linkedin.com/messaging/" });
    }
    if (externalProfileUrl) {
      links.push({ label: "Open profile", href: externalProfileUrl });
    }
    return links;
  }, [platform, externalProfileUrl]);

  const [tableOpen, setTableOpen] = useState(false);
  const { toast } = useToast();

  const persistedStarredQuery = useQuery({
    queryKey: ["starred-posts", clientTagId, "zernio_stats"],
    queryFn: async () => {
      if (!clientTagId) return { ids: [] as string[] };
      const { data, error } = await supabase
        .from("starred_posts")
        .select("source_post_id")
        .eq("client_tag_id", clientTagId)
        .eq("source", "zernio_stats");
      if (error) throw error;
      return { ids: (data ?? []).map((r: any) => String(r.source_post_id)) };
    },
    enabled: !!clientTagId,
  });

  const [persistedStarredIds, setPersistedStarredIds] = useState<string[]>([]);
  useEffect(() => {
    setPersistedStarredIds(persistedStarredQuery.data?.ids ?? []);
  }, [persistedStarredQuery.data?.ids]);

  const togglePersistedStar = useCallback(
    async (row: ZernioPostTableRow) => {
      if (!clientTagId) {
        toast({ title: "Select a client first", description: "Starred posts are saved per client." });
        return;
      }
      const key = String(row.id);
      const isStarred = persistedStarredIds.includes(key);

      if (isStarred) {
        const { error } = await supabase
          .from("starred_posts")
          .delete()
          .eq("client_tag_id", clientTagId)
          .eq("source", "zernio_stats")
          .eq("source_post_id", key);
        if (error) {
          toast({ title: "Could not unstar", description: error.message, variant: "destructive" });
          return;
        }
        setPersistedStarredIds((prev) => prev.filter((id) => id !== key));
        toast({ title: "Unstarred", description: "Removed from Starred posts." });
        return;
      }

      const { error } = await supabase.from("starred_posts").insert({
        client_tag_id: clientTagId,
        source: "zernio_stats",
        source_post_id: key,
        platform,
        url: row.platformPostUrl ?? null,
        preview: row.contentPreview ?? null,
        metadata: {
          publishedAt: row.publishedAt,
          mediaType: row.mediaType,
          impressions: row.impressions,
          reach: row.reach,
          views: row.views,
          likes: row.likes,
          comments: row.comments,
          shares: row.shares,
          saves: row.saves,
          engagementRate: row.engagementRate,
        },
      } as any);
      if (error) {
        toast({ title: "Could not star", description: error.message, variant: "destructive" });
        return;
      }
      setPersistedStarredIds((prev) => (prev.includes(key) ? prev : [...prev, key]));
      toast({ title: "Starred", description: "Saved to Starred posts for this client." });
    },
    [clientTagId, persistedStarredIds, platform, toast],
  );

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-lg font-black tracking-tight flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          Detailed stats
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          <span className="font-semibold text-foreground">{rangePresetLabel}</span> · {fromDate} → {toDate}. Switch
          tabs for posts or direct messages.
        </p>
      </div>

      <Tabs defaultValue="analytics" className="w-full">
        <TabsList className="grid w-full max-w-4xl grid-cols-2 sm:grid-cols-4 border-2 border-foreground bg-muted p-1 rounded-none min-h-12 h-auto sm:h-12 gap-1">
          <TabsTrigger
            value="analytics"
            className="rounded-none font-bold data-[state=active]:bg-background data-[state=active]:border-2 data-[state=active]:border-foreground data-[state=active]:shadow-none gap-2 py-2"
          >
            <Sparkles className="h-4 w-4" />
            Analytics
          </TabsTrigger>
          <TabsTrigger
            value="posts"
            className="rounded-none font-bold data-[state=active]:bg-background data-[state=active]:border-2 data-[state=active]:border-foreground data-[state=active]:shadow-none gap-2 py-2"
          >
            <PenLine className="h-4 w-4" />
            Posts
          </TabsTrigger>
          <TabsTrigger
            value="inbox"
            className="rounded-none font-bold data-[state=active]:bg-background data-[state=active]:border-2 data-[state=active]:border-foreground data-[state=active]:shadow-none gap-2 py-2"
          >
            <Inbox className="h-4 w-4" />
            DM inbox
          </TabsTrigger>
        </TabsList>

        <TabsContent value="analytics" className="mt-4 space-y-6 focus-visible:outline-none">
          {analyticsLoading ? (
            <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground border-2 border-dashed border-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
              Loading analytics…
            </div>
          ) : analyticsIsError ? (
            <Card className="border-2 border-destructive">
              <CardContent className="p-6 text-sm text-destructive">
                Could not load analytics. Check your analytics access and try another date range.
              </CardContent>
            </Card>
          ) : (
            <>
              {/* KPI grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
                <KpiTile
                  icon={Users}
                  label={isYouTube ? "Subscribers" : "Followers"}
                  value={formatNumber(totalFollowers)}
                  hint="Latest from profile / sync"
                />
                <KpiTile
                  icon={Image}
                  label="Posts in range"
                  value={formatNumber(period?.postCount ?? postRows.length)}
                />
                <KpiTile
                  icon={Eye}
                  label="Total impressions"
                  value={formatNumber(sums.impressions)}
                />
                <KpiTile
                  icon={BarChart3}
                  label="Total reach"
                  value={formatNumber(sums.reach)}
                />
                <KpiTile
                  icon={Eye}
                  label="Total views"
                  value={formatNumber(sums.views)}
                />
                <KpiTile
                  icon={Sparkles}
                  label="Avg engagement rate"
                  value={formatEr(weightedEr)}
                  hint="Weighted by impressions"
                />
                <KpiTile
                  icon={Heart}
                  label="Likes"
                  value={formatNumber(period?.likes ?? sums.likes)}
                />
                <KpiTile
                  icon={MessageCircle}
                  label="Comments"
                  value={formatNumber(period?.comments ?? sums.comments)}
                />
                <KpiTile
                  icon={Share2}
                  label="Shares"
                  value={formatNumber(period?.shares ?? sums.shares)}
                />
                <KpiTile
                  icon={Bookmark}
                  label="Saves"
                  value={formatNumber(period?.saves ?? sums.saves)}
                />
              </div>

              {overviewMeta && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px border-2 border-foreground bg-foreground text-xs">
                  {[
                    { k: "Library total", v: formatNumber(overviewMeta.totalPosts) },
                    { k: "Published", v: formatNumber(overviewMeta.publishedPosts) },
                    { k: "Scheduled", v: formatNumber(overviewMeta.scheduledPosts) },
                    {
                      k: "Last sync",
                      v: overviewMeta.lastSync
                        ? new Date(overviewMeta.lastSync).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : "—",
                    },
                  ].map((x) => (
                    <div key={x.k} className="bg-card p-3">
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">{x.k}</p>
                      <p className="font-bold mt-1 tabular-nums">{x.v}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Charts */}
              <div className="grid lg:grid-cols-2 gap-4">
                <Card className="border-2 border-foreground shadow-brutal-sm rounded-none overflow-hidden">
                  <CardHeader className="border-b-2 border-foreground bg-muted/30 py-3">
                    <CardTitle className="text-sm font-black">Engagement over time</CardTitle>
                    <CardDescription>Daily interactions (likes + comments + shares + saves)</CardDescription>
                  </CardHeader>
                  <CardContent className="p-2 pt-4 h-[280px]">
                    {chartDataInteractions.length === 0 ? (
                      <p className="text-sm text-muted-foreground p-4">No data for this range.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartDataInteractions} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id="socialEngFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                          <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                          <YAxis tick={{ fontSize: 10 }} width={40} />
                          <Tooltip content={<ChartTooltipBox />} />
                          <Area
                            type="monotone"
                            dataKey="interactions"
                            name="Interactions"
                            stroke="hsl(var(--primary))"
                            fill="url(#socialEngFill)"
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-2 border-foreground shadow-brutal-sm rounded-none overflow-hidden">
                  <CardHeader className="border-b-2 border-foreground bg-muted/30 py-3">
                    <CardTitle className="text-sm font-black">Views & impressions</CardTitle>
                    <CardDescription>Per day (views, else impressions)</CardDescription>
                  </CardHeader>
                  <CardContent className="p-2 pt-4 h-[280px]">
                    {chartDataInteractions.length === 0 ? (
                      <p className="text-sm text-muted-foreground p-4">No data for this range.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartDataInteractions} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id="socialViewsFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="hsl(var(--chart-2))" stopOpacity={0.35} />
                              <stop offset="100%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                          <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                          <YAxis tick={{ fontSize: 10 }} width={40} />
                          <Tooltip content={<ChartTooltipBox />} />
                          <Area
                            type="monotone"
                            dataKey="viewsLine"
                            name="Views / impr."
                            stroke="hsl(var(--chart-2))"
                            fill="url(#socialViewsFill)"
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="grid lg:grid-cols-2 gap-4">
                <Card className="border-2 border-foreground shadow-brutal-sm rounded-none overflow-hidden">
                  <CardHeader className="border-b-2 border-foreground bg-muted/30 py-3">
                    <CardTitle className="text-sm font-black">Posts per day</CardTitle>
                    <CardDescription>Publishing rhythm in range</CardDescription>
                  </CardHeader>
                  <CardContent className="p-2 pt-4 h-[240px]">
                    {dailySeries.length === 0 ? (
                      <p className="text-sm text-muted-foreground p-4">No data.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dailySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                          <XAxis dataKey="label" tick={{ fontSize: 9 }} interval="preserveStartEnd" />
                          <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={32} />
                          <Tooltip content={<ChartTooltipBox />} />
                          <Bar dataKey="posts" name="Posts" fill="hsl(var(--chart-3))" radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-2 border-foreground shadow-brutal-sm rounded-none overflow-hidden">
                  <CardHeader className="border-b-2 border-foreground bg-muted/30 py-3">
                    <CardTitle className="text-sm font-black">Content format mix</CardTitle>
                    <CardDescription>Posts by media type</CardDescription>
                  </CardHeader>
                  <CardContent className="p-2 pt-4 h-[240px]">
                    {mediaMix.length === 0 ? (
                      <p className="text-sm text-muted-foreground p-4">No posts.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={mediaMix.map((m) => ({ ...m, label: m.mediaType }))}
                          layout="vertical"
                          margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" horizontal={false} />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                          <YAxis
                            type="category"
                            dataKey="label"
                            width={72}
                            tick={{ fontSize: 10 }}
                            tickFormatter={(v) => (String(v).length > 10 ? `${String(v).slice(0, 9)}…` : v)}
                          />
                          <Tooltip content={<ChartTooltipBox />} />
                          <Bar dataKey="count" name="Posts" fill="hsl(var(--chart-4))" radius={[0, 2, 2, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Activity heatmap */}
              <Card className="border-2 border-foreground shadow-brutal-sm rounded-none overflow-hidden">
                <CardHeader className="border-b-2 border-foreground bg-muted/30 py-3">
                  <CardTitle className="text-sm font-black">Posting activity</CardTitle>
                  <CardDescription>Each square is a day — darker = more posts that day</CardDescription>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="flex flex-wrap gap-1">
                    {dailySeries.map((d) => {
                      const level =
                        maxDailyPosts <= 0 ? 0 : Math.min(4, Math.ceil((d.posts / maxDailyPosts) * 4));
                      const bg =
                        level === 0
                          ? "bg-muted"
                          : level === 1
                            ? "bg-primary/25"
                            : level === 2
                              ? "bg-primary/50"
                              : level === 3
                                ? "bg-primary/75"
                                : "bg-primary";
                      return (
                        <div
                          key={d.date}
                          title={`${d.date}: ${d.posts} post(s), ${formatNumber(d.interactions)} interactions`}
                          className={`h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 border border-foreground/20 ${bg}`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-3 mt-3 text-[10px] text-muted-foreground">
                    <span>Less</span>
                    <div className="flex gap-0.5">
                      {["bg-muted", "bg-primary/25", "bg-primary/50", "bg-primary/75", "bg-primary"].map((c) => (
                        <div key={c} className={`h-3 w-3 border border-foreground/20 ${c}`} />
                      ))}
                    </div>
                    <span>More</span>
                  </div>
                </CardContent>
              </Card>

              {/* Top posts */}
              <div>
                <h4 className="text-sm font-black uppercase tracking-wide mb-3 flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  Top posts by views
                </h4>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                  {topByViews.map((row, i) => (
                    <Card
                      key={row.id || `top-${i}`}
                      className="border-2 border-foreground shadow-brutal-sm rounded-none overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-square bg-muted border-b-2 border-foreground">
                        {row.thumbnailUrl ? (
                          <img src={row.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex items-center justify-center h-full text-muted-foreground text-xs">
                            No thumb
                          </div>
                        )}
                        <Badge className="absolute top-2 left-2 font-black rounded-none border-2 border-foreground">
                          #{i + 1}
                        </Badge>
                      </div>
                      <CardContent className="p-3 flex-1 flex flex-col">
                        <p className="text-xs line-clamp-2 text-muted-foreground flex-1">{row.contentPreview}</p>
                        <p className="text-xs font-bold mt-2 tabular-nums">
                          {formatNumber(row.views || row.impressions)} views
                        </p>
                        {engagementFooter(row)}
                        {row.platformPostUrl ? (
                          <Button variant="outline" size="sm" className="mt-2 border-2 border-foreground rounded-none w-full" asChild>
                            <a href={row.platformPostUrl} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="h-3.5 w-3.5 mr-1" />
                              Open
                            </a>
                          </Button>
                        ) : null}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Post grid */}
              <div>
                <h4 className="text-sm font-black uppercase tracking-wide mb-3">All posts in range</h4>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {postRows.map((row, idx) => (
                    <Card
                      key={row.id ? row.id : `grid-${idx}`}
                      className="border-2 border-foreground shadow-brutal-sm rounded-none overflow-hidden flex flex-col"
                    >
                      <div className="flex gap-3 p-3 border-b-2 border-foreground bg-muted/20">
                        {row.thumbnailUrl ? (
                          <img
                            src={row.thumbnailUrl}
                            alt=""
                            className="w-14 h-14 object-cover border-2 border-foreground shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 border-2 border-foreground bg-muted shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-bold text-muted-foreground uppercase">
                            {row.publishedAt
                              ? new Date(row.publishedAt).toLocaleDateString(undefined, {
                                  weekday: "short",
                                  month: "short",
                                  day: "numeric",
                                })
                              : "—"}
                          </p>
                          <p className="text-xs line-clamp-2 mt-1">{row.contentPreview}</p>
                          {row.mediaType ? (
                            <Badge variant="outline" className="mt-1 text-[10px] h-5 border-foreground capitalize rounded-none">
                              {row.mediaType}
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                      <CardContent className="p-3 flex-1 flex flex-col">
                        {engagementFooter(row)}
                        <div className="flex gap-2 mt-2">
                          {row.platformPostUrl ? (
                            <Button variant="outline" size="sm" className="flex-1 border-2 border-foreground rounded-none" asChild>
                              <a href={row.platformPostUrl} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-3.5 w-3.5 mr-1" />
                                View
                              </a>
                            </Button>
                          ) : null}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Spreadsheet view */}
              <Collapsible open={tableOpen} onOpenChange={setTableOpen}>
                <Card className="border-2 border-foreground shadow-brutal-sm rounded-none">
                  <CollapsibleTrigger asChild>
                    <CardHeader className="cursor-pointer hover:bg-muted/40 transition-colors py-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <CardTitle className="text-sm font-black">Spreadsheet view</CardTitle>
                          <CardDescription>Full sortable-style table of every post in range</CardDescription>
                        </div>
                        <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${tableOpen ? "rotate-180" : ""}`} />
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="p-0 border-t-2 border-foreground">
                      {postRows.length === 0 ? (
                        <p className="p-6 text-sm text-muted-foreground">No rows.</p>
                      ) : (
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader>
                              <TableRow className="border-foreground hover:bg-transparent">
                                <TableHead className="text-xs font-bold uppercase whitespace-nowrap">Date</TableHead>
                                <TableHead className="text-xs font-bold uppercase min-w-[180px]">Post</TableHead>
                                <TableHead className="text-xs font-bold uppercase text-right">Imp.</TableHead>
                                <TableHead className="text-xs font-bold uppercase text-right">Reach</TableHead>
                                <TableHead className="text-xs font-bold uppercase text-right">Views</TableHead>
                                <TableHead className="text-xs font-bold uppercase text-right">♥</TableHead>
                                <TableHead className="text-xs font-bold uppercase text-right">Cmts</TableHead>
                                <TableHead className="text-xs font-bold uppercase text-right">Shr</TableHead>
                                <TableHead className="text-xs font-bold uppercase text-right">Saves</TableHead>
                                <TableHead className="text-xs font-bold uppercase text-right">ER%</TableHead>
                                <TableHead className="w-10 text-center text-xs font-bold uppercase">★</TableHead>
                                <TableHead className="w-10 text-center text-xs font-bold uppercase">↗</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {postRows.map((row, rowIndex) => {
                                const d = row.publishedAt
                                  ? new Date(row.publishedAt).toLocaleDateString(undefined, {
                                      month: "short",
                                      day: "numeric",
                                    })
                                  : "—";
                                const er =
                                  row.engagementRate > 0
                                    ? row.engagementRate >= 10
                                      ? `${Math.round(row.engagementRate)}%`
                                      : `${row.engagementRate.toFixed(1)}%`
                                    : "—";
                                return (
                                  <TableRow key={row.id ? row.id : `t-${rowIndex}`} className="border-foreground">
                                    <TableCell className="text-xs tabular-nums">{d}</TableCell>
                                    <TableCell className="text-xs max-w-[220px]">
                                      <span className="line-clamp-2 text-muted-foreground">{row.contentPreview}</span>
                                    </TableCell>
                                    <TableCell className="text-xs text-right tabular-nums">{formatNumber(row.impressions)}</TableCell>
                                    <TableCell className="text-xs text-right tabular-nums">{formatNumber(row.reach)}</TableCell>
                                    <TableCell className="text-xs text-right tabular-nums">{formatNumber(row.views)}</TableCell>
                                    <TableCell className="text-xs text-right tabular-nums">{formatNumber(row.likes)}</TableCell>
                                    <TableCell className="text-xs text-right tabular-nums">{formatNumber(row.comments)}</TableCell>
                                    <TableCell className="text-xs text-right tabular-nums">{formatNumber(row.shares)}</TableCell>
                                    <TableCell className="text-xs text-right tabular-nums">{formatNumber(row.saves)}</TableCell>
                                    <TableCell className="text-xs text-right font-semibold">{er}</TableCell>
                                    <TableCell className="text-center">
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={() => void togglePersistedStar(row)}
                                        aria-label={
                                          persistedStarredIds.includes(String(row.id)) ? "Unstar post" : "Star post"
                                        }
                                      >
                                        {persistedStarredIds.includes(String(row.id)) ? (
                                          <BookmarkCheck className="h-4 w-4" />
                                        ) : (
                                          <Bookmark className="h-4 w-4" />
                                        )}
                                      </Button>
                                    </TableCell>
                                    <TableCell className="text-center">
                                      {row.platformPostUrl ? (
                                        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                          <a href={row.platformPostUrl} target="_blank" rel="noopener noreferrer" aria-label="Open">
                                            <ExternalLink className="h-4 w-4" />
                                          </a>
                                        </Button>
                                      ) : (
                                        "—"
                                      )}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            </>
          )}
        </TabsContent>

        <TabsContent value="posts" className="mt-4 focus-visible:outline-none">
          <SocialComposePostPanel
            workspaceId={workspaceId}
            accountId={accountId}
            platform={platform}
            username={username}
            invokeConnection={invokeConnection}
            postRows={postRows}
            analyticsFromDate={fromDate}
            analyticsToDate={toDate}
          />
        </TabsContent>

        <TabsContent value="inbox" className="mt-4 focus-visible:outline-none">
          {inboxApiPlatform ? (
            <ZernioLiveInboxPanel
              workspaceId={workspaceId}
              accountId={accountId}
              platform={platform}
              clientTagId={clientTagId}
              invokeConnection={invokeConnection}
            />
          ) : (
            <Card className="border-2 border-foreground shadow-brutal-sm rounded-none overflow-hidden">
              <CardHeader className="border-b-2 border-foreground bg-muted/30">
                <CardTitle className="flex items-center gap-2 text-base font-black">
                  <Inbox className="h-5 w-5" />
                  Direct messages
                </CardTitle>
                <CardDescription>
                  In-app messaging supports Facebook, Instagram, X (Twitter), Bluesky, Reddit, and Telegram. This account is{" "}
                  <span className="font-bold capitalize">{platform}</span> — open the native inbox below, or connect a
                  supported channel to load DMs here.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                <div className="rounded-none border-2 border-dashed border-foreground/40 bg-muted/20 p-8 text-center">
                  <MessageCircle className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm font-semibold text-foreground">Inbox not available for this platform</p>
                  <p className="text-xs text-muted-foreground mt-2 max-w-md mx-auto">
                    Use the shortcuts to manage messages on the network, or open a connected account on a supported
                    platform.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {dmLinks.map((l) => (
                    <Button key={l.href} variant="outline" className="border-2 border-foreground rounded-none font-bold" asChild>
                      <a href={l.href} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        {l.label}
                      </a>
                    </Button>
                  ))}
                </div>
                {dmLinks.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No quick links for <span className="font-bold capitalize">{platform}</span>. Open the profile link from the
                    header card instead.
                  </p>
                ) : null}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </section>
  );
}

ZernioAccountInsightsTabs.displayName = "AccountInsightsTabs";
