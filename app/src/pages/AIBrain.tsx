import React, { useState, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { SidebarInset } from "@/components/ui/sidebar";
import { PageHeader } from "@/components/layout/PageHeader";
import { BannerDisplay } from "@/components/layout/BannerDisplay";
import { ClaudeChatInput, type ClaudeChatInputPayload } from "@/components/ui/claude-style-chat-input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Brain, FileText, Database, Mic, Loader2, ArrowLeft, Search, Instagram, Youtube, MessageSquarePlus, Trash2 } from "lucide-react";
import { LoadingBreadcrumb } from "@/components/ui/animated-loading-svg-text-shimmer";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useClientFilteredAccountIds } from "@/hooks/useClientFilteredAccountIds";

interface AccountSummary {
  account_id: string;
  username: string | null;
  platform: string | null;
  platform_user_id: string | null;
  display_name: string | null;
}

type ChatRow = { id: string; title: string; updated_at: string };
type MessageRow = { id: string; role: string; content: string; created_at: string };

const AIBrain = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { filteredAccountIds: clientFilteredAccountIds } = useClientFilteredAccountIds();
  const location = useLocation();
  const isSourcesPage = location.pathname === "/ai-brain/sources";

  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [deleteChatId, setDeleteChatId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(null);
  const [transcribeTopX, setTranscribeTopX] = useState<5 | 10 | 20>(10);
  const [transcribing, setTranscribing] = useState(false);
  const [transcribeProgress, setTranscribeProgress] = useState<{ current: number; total: number } | null>(null);
  const [sourcesSearch, setSourcesSearch] = useState("");
  const [sourcesPlatformFilter, setSourcesPlatformFilter] = useState<string>("all");

  const { data: accountsRaw = [], isLoading: accountsLoading } = useQuery({
    queryKey: ["ai-brain-accounts", user?.id],
    queryFn: async (): Promise<AccountSummary[]> => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("v_account_summaries")
        .select("account_id, username, platform, platform_user_id, display_name")
        .eq("client_id", user.id)
        .not("platform_user_id", "is", null);
      if (error) throw error;
      return (data || []) as AccountSummary[];
    },
    enabled: !!user?.id,
  });

  const accounts = clientFilteredAccountIds === null
    ? accountsRaw
    : accountsRaw.filter((a) => clientFilteredAccountIds?.includes(a.account_id));

  const selectedPlatformUserIds = useMemo(
    () =>
      accounts
        .filter((a) => selectedAccountIds.includes(a.account_id))
        .map((a) => a.platform_user_id)
        .filter(Boolean) as string[],
    [accounts, selectedAccountIds]
  );

  const igAccountIds = useMemo(
    () =>
      accounts
        .filter((a) => a.platform === "instagram" && selectedAccountIds.includes(a.account_id))
        .map((a) => ({ accountId: a.account_id, platformUserId: a.platform_user_id!, username: a.username ?? a.account_id }))
        .filter((a) => a.platformUserId),
    [accounts, selectedAccountIds]
  );

  const { data: reelsToTranscribeCount = 0, isLoading: reelsCountLoading } = useQuery({
    queryKey: ["ai-brain-reels-to-transcribe", igAccountIds.map((a) => a.platformUserId), transcribeTopX],
    queryFn: async () => {
      if (igAccountIds.length === 0) return 0;
      let total = 0;
      for (const { platformUserId } of igAccountIds) {
        const { data: posts, error } = await supabase
          .from("instagram_posts")
          .select("id")
          .eq("platform_user_id", platformUserId)
          .eq("is_video_post", true)
          .not("cdn_link", "is", null)
          .is("transcript", null)
          .order("views", { ascending: false })
          .limit(transcribeTopX);
        if (error) throw error;
        total += posts?.length ?? 0;
      }
      return total;
    },
    enabled: igAccountIds.length > 0 && isSourcesPage,
  });

  const { data: accountTranscriptCounts = {}, isLoading: countsLoading } = useQuery({
    queryKey: ["ai-brain-account-transcript-counts", accounts.map((a) => a.platform_user_id)],
    queryFn: async () => {
      const igPlatformIds = accounts.filter((a) => a.platform === "instagram").map((a) => a.platform_user_id).filter(Boolean);
      if (igPlatformIds.length === 0) return {} as Record<string, number>;
      const map: Record<string, number> = {};
      for (const pid of igPlatformIds) {
        const { count, error } = await supabase
          .from("instagram_posts")
          .select("id", { count: "exact", head: true })
          .eq("platform_user_id", pid)
          .eq("is_video_post", true)
          .not("transcript", "is", null);
        if (error) throw error;
        map[pid!] = count ?? 0;
      }
      return map;
    },
    enabled: accounts.length > 0,
  });

  const totalTranscribed = useMemo(
    () =>
      selectedPlatformUserIds.reduce((sum, pid) => sum + (accountTranscriptCounts[pid] ?? 0), 0),
    [selectedPlatformUserIds, accountTranscriptCounts]
  );

  const filteredAccounts = useMemo(() => {
    let list = accounts;
    if (sourcesSearch.trim()) {
      const q = sourcesSearch.trim().toLowerCase();
      list = list.filter(
        (a) =>
          (a.username?.toLowerCase() ?? "").includes(q) ||
          (a.display_name?.toLowerCase() ?? "").includes(q) ||
          (a.account_id?.toLowerCase() ?? "").includes(q)
      );
    }
    if (sourcesPlatformFilter !== "all") {
      list = list.filter((a) => (a.platform ?? "").toLowerCase() === sourcesPlatformFilter.toLowerCase());
    }
    return list;
  }, [accounts, sourcesSearch, sourcesPlatformFilter]);

  const totalAvailableTranscripts = useMemo(
    () => Object.values(accountTranscriptCounts).reduce((s, c) => s + c, 0),
    [accountTranscriptCounts]
  );

  const igAccountsCount = useMemo(() => accounts.filter((a) => a.platform === "instagram").length, [accounts]);

  const { data: selectedTranscriptContext = "" } = useQuery({
    queryKey: ["ai-brain-transcripts", selectedPlatformUserIds],
    queryFn: async () => {
      if (selectedPlatformUserIds.length === 0) return "";
      const { data: posts, error } = await supabase
        .from("instagram_posts")
        .select("platform_user_id, transcript, caption, created_time, likes, comments, views, engagement, url, shortcode, is_video_post")
        .in("platform_user_id", selectedPlatformUserIds)
        .not("transcript", "is", null);
      if (error) throw error;
      if (!posts?.length) return "";
      const byAccount = new Map<string, { username: string; blocks: string[] }>();
      for (const post of posts) {
        const acc = accounts.find((a) => a.platform_user_id === post.platform_user_id);
        const username = acc?.username || "Unknown";
        if (!byAccount.has(post.platform_user_id!)) byAccount.set(post.platform_user_id!, { username, blocks: [] });
        const dateStr = post.created_time ? new Date(post.created_time).toLocaleDateString() : "";
        const stats = `Views: ${post.views ?? 0} | Likes: ${post.likes ?? 0} | Engagement: ${post.engagement != null ? `${Number(post.engagement).toFixed(2)}%` : "N/A"}`;
        const meta = dateStr ? `${dateStr} | ${stats}` : stats;
        const link = post.url || (post.shortcode ? `https://www.instagram.com/p/${post.shortcode}/` : "");
        const block = `--- Post [${meta}]${link ? `\nSource: ${link}` : ""} ---\n${(post.transcript as string) || ""}${post.caption ? `\nCaption: ${post.caption}` : ""}`;
        byAccount.get(post.platform_user_id!)!.blocks.push(block);
      }
      return Array.from(byAccount.entries())
        .map(([, { username, blocks }]) => `## Account @${username}\n\n${blocks.join("\n\n")}`)
        .join("\n\n");
    },
    enabled: selectedPlatformUserIds.length > 0,
  });

  const { data: chats = [], isLoading: chatsLoading } = useQuery({
    queryKey: ["ai-brain-chats", user?.id],
    queryFn: async (): Promise<ChatRow[]> => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("ai_brain_chats")
        .select("id, title, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data || []) as ChatRow[];
    },
    enabled: !!user?.id,
  });

  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ["ai-brain-messages", currentChatId],
    queryFn: async (): Promise<MessageRow[]> => {
      if (!currentChatId) return [];
      const { data, error } = await supabase
        .from("ai_brain_messages")
        .select("id, role, content, created_at")
        .eq("chat_id", currentChatId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data || []) as MessageRow[];
    },
    enabled: !!currentChatId,
  });

  const toggleAccount = (accountId: string) => {
    setSelectedAccountIds((prev) =>
      prev.includes(accountId) ? prev.filter((id) => id !== accountId) : [...prev, accountId]
    );
  };

  const handleDeleteChatClick = (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    setDeleteChatId(chatId);
  };

  const handleDeleteChatConfirm = async () => {
    const chatId = deleteChatId;
    setDeleteChatId(null);
    if (!user?.id || !chatId) return;
    const { error } = await supabase.from("ai_brain_chats").delete().eq("id", chatId).eq("user_id", user.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    if (currentChatId === chatId) setCurrentChatId(null);
    queryClient.invalidateQueries({ queryKey: ["ai-brain-chats", user.id] });
    queryClient.invalidateQueries({ queryKey: ["ai-brain-messages", chatId] });
    toast({ title: "Conversation deleted" });
  };

  const runAIChat = async (payload: { userContent: string; transcriptCtx: string }) => {
    if (!user?.id) return;
    const { userContent, transcriptCtx } = payload;
    setSending(true);
    let chatId = currentChatId;
    const wasNewChat = !chatId;

    try {
      if (!chatId) {
        const { data: newChat, error: createError } = await supabase
          .from("ai_brain_chats")
          .insert({ user_id: user.id, title: "New chat" })
          .select("id")
          .single();
        if (createError) throw createError;
        chatId = newChat!.id;
        setCurrentChatId(chatId);
        queryClient.invalidateQueries({ queryKey: ["ai-brain-chats", user.id] });
      }

      const { error: insertUserError } = await supabase.from("ai_brain_messages").insert({
        chat_id: chatId,
        role: "user",
        content: userContent,
      });
      if (insertUserError) throw insertUserError;

      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const allMessages = [...history, { role: "user" as const, content: userContent }];

      const { data: fnData, error: fnError } = await supabase.functions.invoke("ai-chat", {
        body: {
          messages: allMessages,
          transcriptContext: transcriptCtx || undefined,
          runFetch: false,
        },
      });

      if (fnError) throw fnError;
      const reply = fnData?.reply ?? "";
      if (typeof reply !== "string") throw new Error("Invalid AI response");

      if (!reply || fnData?.empty) {
        toast({
          title: "Empty response",
          description: "The AI returned no text—please try again.",
          variant: "destructive",
        });
        queryClient.invalidateQueries({ queryKey: ["ai-brain-messages", chatId] });
        return;
      }

      const { error: insertAssistantError } = await supabase.from("ai_brain_messages").insert({
        chat_id: chatId,
        role: "assistant",
        content: reply,
      });
      if (insertAssistantError) throw insertAssistantError;

      if (wasNewChat && userContent) {
        const title = userContent.slice(0, 50) + (userContent.length > 50 ? "…" : "");
        await supabase.from("ai_brain_chats").update({ title }).eq("id", chatId);
        queryClient.invalidateQueries({ queryKey: ["ai-brain-chats", user.id] });
      }

      queryClient.invalidateQueries({ queryKey: ["ai-brain-messages", chatId] });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSending(false);
      setPendingUserMessage(null);
    }
  };

  const handleTranscribeTopX = async () => {
    if (igAccountIds.length === 0) {
      toast({ title: "No IG accounts", description: "Select Instagram accounts in Sources first.", variant: "destructive" });
      return;
    }
    setTranscribing(true);
    setTranscribeProgress(null);
    let done = 0;
    let total = 0;
    try {
      const toTranscribe: { cdn_link: string; instagram_post_id: string }[] = [];
      for (const { platformUserId } of igAccountIds) {
        const { data: posts, error } = await supabase
          .from("instagram_posts")
          .select("id, cdn_link")
          .eq("platform_user_id", platformUserId)
          .eq("is_video_post", true)
          .not("cdn_link", "is", null)
          .is("transcript", null)
          .order("views", { ascending: false })
          .limit(transcribeTopX);
        if (error) throw error;
        for (const p of posts || []) {
          if (p.cdn_link) toTranscribe.push({ cdn_link: p.cdn_link, instagram_post_id: p.id });
        }
      }
      total = toTranscribe.length;
      if (total === 0) {
        toast({ title: "All transcribed", description: "All top reels already have transcripts. Skipping." });
        return;
      }
      setTranscribeProgress({ current: 0, total });
      toast({ title: "Transcribing in background", description: `${total} reel(s) queued. You can continue chatting.` });
      for (const item of toTranscribe) {
        try {
          const { error } = await supabase.functions.invoke("transcribe-reel", {
            body: { cdn_link: item.cdn_link, instagram_post_id: item.instagram_post_id },
          });
          if (error) throw error;
        } catch (e) {
          console.error("Transcribe error", e);
          toast({ title: `Transcribe failed (${done + 1}/${total})`, description: e instanceof Error ? e.message : "Failed", variant: "destructive" });
        }
        done++;
        setTranscribeProgress({ current: done, total });
      }
      queryClient.invalidateQueries({ queryKey: ["ai-brain-transcripts", selectedPlatformUserIds] });
      queryClient.invalidateQueries({ queryKey: ["ai-brain-reels-to-transcribe"] });
      queryClient.invalidateQueries({ queryKey: ["ai-brain-account-transcript-counts"] });
      toast({ title: "Transcripts ready", description: `Transcribed ${done} of ${total} reel(s).` });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      toast({ title: "Error", description: msg, variant: "destructive" });
    } finally {
      setTranscribing(false);
      setTranscribeProgress(null);
    }
  };

  const handleSendMessage = async (data: ClaudeChatInputPayload) => {
    const text = data.message?.trim() || "";
    if (!text && !data.files?.length && !data.pastedContent?.length) return;
    const userContent = text || "I've attached some content (see context).";
    setPendingUserMessage(userContent);
    await runAIChat({
      userContent,
      transcriptCtx: selectedTranscriptContext || "",
    });
  };

  if (isSourcesPage) {
    return (
      <>
        <AppSidebar />
        <SidebarInset className="flex flex-col min-h-0 flex-1 h-dvh max-h-dvh overflow-hidden">
          <PageHeader
            title="Transcript sources"
            description="Select accounts and prepare transcripts from top-performing Instagram reels."
            icon={Database}
          />
          <div className="px-4 pb-4 shrink-0">
            <BannerDisplay />
          </div>
          <div className="flex-1 overflow-auto p-4 md:p-6">
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="flex items-center justify-between gap-4">
                <Link to="/ai-brain">
                  <Button variant="outline" size="sm" className="gap-2 border-2 border-foreground">
                    <ArrowLeft className="h-4 w-4" />
                    Back to chat
                  </Button>
                </Link>
              </div>

              {/* Stats summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="border-2 border-foreground bg-card rounded-sm p-3 shadow-brutal-sm">
                  <p className="text-xs text-muted-foreground">Total accounts</p>
                  <p className="text-lg font-bold">{accountsLoading ? "…" : accounts.length}</p>
                </div>
                <div className="border-2 border-foreground bg-card rounded-sm p-3 shadow-brutal-sm">
                  <p className="text-xs text-muted-foreground">IG accounts</p>
                  <p className="text-lg font-bold">{accountsLoading ? "…" : igAccountsCount}</p>
                </div>
                <div className="border-2 border-foreground bg-card rounded-sm p-3 shadow-brutal-sm">
                  <p className="text-xs text-muted-foreground">Available transcripts</p>
                  <p className="text-lg font-bold">{countsLoading ? "…" : totalAvailableTranscripts}</p>
                </div>
                <div className="border-2 border-foreground bg-card rounded-sm p-3 shadow-brutal-sm">
                  <p className="text-xs text-muted-foreground">Selected for chat</p>
                  <p className="text-lg font-bold">{totalTranscribed}</p>
                </div>
              </div>

              {/* Search and filter */}
              <div className="border-2 border-foreground bg-card rounded-sm p-4 shadow-brutal-sm space-y-3">
                <h3 className="font-semibold text-sm">Search & filter</h3>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by username or display name..."
                      value={sourcesSearch}
                      onChange={(e) => setSourcesSearch(e.target.value)}
                      className="pl-8 h-9 border-2 border-foreground"
                    />
                  </div>
                  <div className="flex gap-1 flex-wrap">
                    {["all", "instagram", "youtube", "tiktok"].map((p) => (
                      <Button
                        key={p}
                        variant={sourcesPlatformFilter === p ? "default" : "outline"}
                        size="sm"
                        className="border-2 border-foreground capitalize h-9 gap-1"
                        onClick={() => setSourcesPlatformFilter(p)}
                      >
                        {p === "all" && "All"}
                        {p === "instagram" && <><Instagram className="h-3.5 w-3.5" />Instagram</>}
                        {p === "youtube" && <><Youtube className="h-3.5 w-3.5" />YouTube</>}
                        {p === "tiktok" && "TikTok"}
                      </Button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Showing {filteredAccounts.length} of {accounts.length} account{accounts.length === 1 ? "" : "s"}
                </p>
              </div>

              {/* Select accounts */}
              <div className="border-2 border-foreground bg-card rounded-sm p-6 shadow-brutal-sm space-y-4 flex flex-col max-h-[400px] min-h-0">
                <h3 className="font-semibold text-sm shrink-0">Select accounts</h3>
                <p className="text-xs text-muted-foreground shrink-0">
                  Choose which accounts to include. Transcripts from selected Instagram accounts are used as chat context.
                </p>
                <div className="flex flex-wrap gap-2 overflow-y-auto min-h-0 pr-1">
                  {filteredAccounts.map((acc) => {
                    const transcriptCount = acc.platform === "instagram" ? (accountTranscriptCounts[acc.platform_user_id!] ?? 0) : 0;
                    const isSelected = selectedAccountIds.includes(acc.account_id);
                    return (
                      <div
                        key={acc.account_id}
                        className={cn(
                          "flex flex-col gap-1 p-3 rounded-sm border-2 cursor-pointer transition-colors min-w-[140px]",
                          isSelected ? "border-foreground bg-primary/10" : "border-border hover:border-foreground/50"
                        )}
                        onClick={() => toggleAccount(acc.account_id)}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium">@{acc.username ?? acc.account_id}</span>
                          {acc.platform && (
                            <span className="text-xs text-muted-foreground capitalize">{acc.platform}</span>
                          )}
                        </div>
                        {acc.platform === "instagram" && (
                          <p className="text-xs text-muted-foreground">
                            {transcriptCount} transcript{transcriptCount === 1 ? "" : "s"} available
                          </p>
                        )}
                        {isSelected && <p className="text-xs font-medium text-primary">Included in chat</p>}
                      </div>
                    );
                  })}
                </div>
                {filteredAccounts.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    {accounts.length === 0 && !accountsLoading
                      ? "No accounts. Add accounts in Influencer Hub first."
                      : "No accounts match your search or filter."}
                  </p>
                )}
              </div>

              {/* Prepare transcripts */}
              <div className="border-2 border-foreground bg-card rounded-sm p-6 shadow-brutal-sm space-y-4">
                <h3 className="font-semibold text-sm">Prepare transcripts (IG reels)</h3>
                <p className="text-xs text-muted-foreground">
                  Transcribe top-performing video reels. Already-transcribed reels are skipped. Runs in background.
                </p>
                {igAccountIds.length > 0 && (
                  <div className="flex items-center gap-2 text-sm">
                    {reelsCountLoading ? (
                      <span className="text-muted-foreground">Checking…</span>
                    ) : reelsToTranscribeCount === 0 ? (
                      <span className="text-muted-foreground">All top reels already transcribed</span>
                    ) : (
                      <span className="font-medium">{reelsToTranscribeCount} reel{reelsToTranscribeCount === 1 ? "" : "s"} need transcription</span>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={transcribeTopX}
                    onChange={(e) => setTranscribeTopX(Number(e.target.value) as 5 | 10 | 20)}
                    className="h-9 rounded-sm border-2 border-foreground bg-background px-3 text-sm"
                    disabled={transcribing}
                  >
                    <option value={5}>Top 5</option>
                    <option value={10}>Top 10</option>
                    <option value={20}>Top 20</option>
                  </select>
                  <Button
                    size="sm"
                    className="gap-2 border-2 border-foreground"
                    disabled={transcribing || igAccountIds.length === 0 || reelsToTranscribeCount === 0}
                    onClick={() => handleTranscribeTopX()}
                  >
                    {transcribing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                        {transcribeProgress ? `${transcribeProgress.current}/${transcribeProgress.total}` : "Starting…"}
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4 shrink-0" />
                        Prepare transcripts
                      </>
                    )}
                  </Button>
                </div>
                {igAccountIds.length === 0 && selectedAccountIds.length > 0 && (
                  <p className="text-xs text-muted-foreground">Select Instagram accounts above</p>
                )}
              </div>

              {totalTranscribed > 0 && (
                <div className="border-2 border-foreground bg-primary/5 rounded-sm p-4">
                  <p className="text-sm flex items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0" />
                    <strong>{totalTranscribed}</strong> transcript{totalTranscribed === 1 ? "" : "s"} from selected account{selectedAccountIds.length === 1 ? "" : "s"} included in chat
                  </p>
                </div>
              )}
            </div>
          </div>
        </SidebarInset>
      </>
    );
  }

  return (
    <>
      <AppSidebar />
      <SidebarInset className="flex flex-col min-h-0 flex-1 h-dvh max-h-dvh overflow-hidden">
        <PageHeader
          title="AI Brain"
          description="Use your transcribed posts as context to draft scripts, discuss strategy, and get ideas."
          icon={Brain}
        />

        <div className="px-4 pb-4 shrink-0">
          <BannerDisplay />
        </div>

        <div className="flex-1 flex min-h-0 overflow-hidden p-4 md:p-6">
          <div className="max-w-5xl w-full mx-auto flex gap-4 flex-1 min-h-0 overflow-hidden">
            {/* Chat list */}
            <div className="w-52 shrink-0 border-2 border-foreground bg-card shadow-brutal-sm rounded-sm flex flex-col min-h-0">
              <div className="p-2 border-b-2 border-foreground">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full border-2 border-foreground rounded-sm shadow-brutal-sm justify-start gap-2"
                  onClick={() => setCurrentChatId(null)}
                >
                  <MessageSquarePlus className="h-4 w-4" />
                  New chat
                </Button>
              </div>
              <ScrollArea className="flex-1 min-h-0">
                <div className="p-2 space-y-0.5">
                  {chatsLoading && (
                    <p className="text-xs text-muted-foreground px-2 py-2">Loading…</p>
                  )}
                  {!chatsLoading &&
                    chats.map((chat) => (
                      <div
                        key={chat.id}
                        className={cn(
                          "group flex items-center gap-1 rounded-sm border-2 transition-colors",
                          currentChatId === chat.id
                            ? "bg-primary text-primary-foreground border-foreground"
                            : "border-transparent hover:bg-muted hover:border-border"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setCurrentChatId(chat.id)}
                          className="flex-1 min-w-0 text-left px-3 py-2 rounded-sm text-sm truncate"
                        >
                          {chat.title || "New chat"}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteChatClick(e, chat.id)}
                          className={cn(
                            "shrink-0 p-1.5 rounded-sm opacity-70 hover:opacity-100",
                            currentChatId === chat.id ? "hover:bg-primary-foreground/20" : "hover:bg-muted"
                          )}
                          title="Delete conversation"
                          aria-label="Delete conversation"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                </div>
              </ScrollArea>
            </div>

            {/* Main: messages + input */}
            <div className="flex-1 flex flex-col min-w-0 min-h-0 border-2 border-foreground bg-card shadow-brutal-sm rounded-sm overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4">
                <div className="max-w-2xl mx-auto space-y-4">
                  {currentChatId && messagesLoading && (
                    <p className="text-sm text-muted-foreground">Loading messages…</p>
                  )}
                  {!currentChatId && !messages.length && !pendingUserMessage && (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      Start a new chat or select one from the list.
                    </p>
                  )}
                  {[
                    ...messages,
                    ...(pendingUserMessage
                      ? [{ id: "pending-user", role: "user" as const, content: pendingUserMessage, created_at: new Date().toISOString() }]
                      : []),
                  ].map((m) => (
                    <div
                      key={m.id}
                      className={cn(
                        "flex",
                        m.role === "user" ? "justify-end" : "justify-start"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[85%] rounded-lg px-3 py-2 text-sm border-2",
                          m.role === "user"
                            ? "bg-primary text-primary-foreground border-foreground"
                            : "bg-muted border-border"
                        )}
                      >
                        <div className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0 prose prose-sm max-w-none prose-p:my-1 prose-p:text-inherit prose-strong:font-bold prose-strong:text-inherit prose-li:my-0.5 prose-ol:my-2 prose-ul:my-2 prose-headings:text-inherit prose-headings:font-bold break-words">
                          <ReactMarkdown>
                            {m.role === "assistant" && !m.content?.trim()
                              ? "_The AI returned an empty response. Please try again._"
                              : m.content}
                          </ReactMarkdown>
                        </div>
                        <p className="text-[10px] opacity-70 mt-1">
                          {new Date(m.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                  {sending && (
                    <div className="flex justify-start">
                      <div className="max-w-[85%] rounded-lg px-3 py-2 text-sm border-2 bg-muted border-border">
                        <LoadingBreadcrumb text="Thinking…" className="text-sm" />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="shrink-0 border-t-2 border-foreground p-4">
                <div className="max-w-2xl mx-auto space-y-4">
                  <div className="flex items-center justify-between">
                    <HoverCard openDelay={200} closeDelay={100}>
                      <HoverCardTrigger asChild>
                        <Link to="/ai-brain/sources" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1.5">
                          <Database className="h-4 w-4" />
                          Sources
                        </Link>
                      </HoverCardTrigger>
                      <HoverCardContent side="top" align="start" className="w-64">
                        {selectedAccountIds.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No accounts selected. Go to Sources to select.</p>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-xs font-medium text-muted-foreground">
                              {selectedAccountIds.length} account{selectedAccountIds.length === 1 ? "" : "s"} selected
                            </p>
                            <ul className="space-y-1.5">
                              {accounts
                                .filter((a) => selectedAccountIds.includes(a.account_id))
                                .map((a) => (
                                  <li key={a.account_id} className="flex items-center gap-2 text-sm">
                                    {a.platform === "instagram" ? (
                                      <Instagram className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    ) : a.platform === "youtube" ? (
                                      <Youtube className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    ) : null}
                                    <span className="truncate">@{a.username ?? a.display_name ?? "Unknown"}</span>
                                    {a.platform_user_id && accountTranscriptCounts[a.platform_user_id] != null && (
                                      <span className="text-xs text-muted-foreground shrink-0">
                                        ({accountTranscriptCounts[a.platform_user_id]} transcripts)
                                      </span>
                                    )}
                                  </li>
                                ))}
                            </ul>
                          </div>
                        )}
                      </HoverCardContent>
                    </HoverCard>
                    {selectedTranscriptContext && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        {totalTranscribed} transcript{totalTranscribed === 1 ? "" : "s"} in context
                      </span>
                    )}
                  </div>
                  <ClaudeChatInput
                    onSendMessage={handleSendMessage}
                    disabled={sending}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </SidebarInset>

      <AlertDialog open={!!deleteChatId} onOpenChange={(open) => !open && setDeleteChatId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this conversation and all its messages. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteChatConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default AIBrain;
