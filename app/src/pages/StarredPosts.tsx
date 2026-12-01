import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSelectedClientTag } from "@/contexts/SelectedClientTagContext";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { SidebarInset } from "@/components/ui/sidebar";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookmarkCheck, ExternalLink, Trash2, Heart, MessageCircle, Eye } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useEffect, useMemo, useState } from "react";
import { InstagramEmbed } from "@/components/ui/InstagramEmbed";
import { YouTubeEmbed } from "@/components/ui/YouTubeEmbed";
import { TikTokEmbed } from "@/components/ui/TikTokEmbed";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebounce } from "@/hooks/useDebounce";
import { formatNumber } from "@/utils/accountUtils";

type StarredPostRow = {
  id: string;
  created_at: string;
  source: string;
  source_post_id: string;
  platform: string | null;
  url: string | null;
  title: string | null;
  preview: string | null;
  metadata: any;
};

export default function StarredPosts() {
  const { user } = useAuth();
  const { selectedClientTagId } = useSelectedClientTag();

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebounce(searchTerm, 250);
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("newest");
  const [captionBackfilled, setCaptionBackfilled] = useState<Record<string, boolean>>({});

  const starredQuery = useQuery({
    queryKey: ["starred-posts-page", user?.id, selectedClientTagId],
    queryFn: async (): Promise<{ rows: StarredPostRow[] }> => {
      if (!user?.id || !selectedClientTagId) return { rows: [] };
      const { data, error } = await supabase
        .from("starred_posts")
        .select("id,created_at,source,source_post_id,platform,url,title,preview,metadata")
        .eq("client_tag_id", selectedClientTagId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return { rows: (data ?? []) as any };
    },
    enabled: !!user?.id && !!selectedClientTagId,
  });

  const filteredRows = useMemo(() => {
    const rows = starredQuery.data?.rows ?? [];
    const q = (debouncedSearch ?? "").trim().toLowerCase();
    const matches = (row: StarredPostRow) => {
      if (!q) return true;
      const m = row.metadata ?? {};
      const caption = String(m.caption ?? m.description ?? m.title ?? row.preview ?? row.title ?? "").toLowerCase();
      const url = String(row.url ?? "").toLowerCase();
      const user = String(m.account_username ?? "").toLowerCase();
      return caption.includes(q) || url.includes(q) || user.includes(q);
    };

    const out = rows
      .filter((r) => (platformFilter === "all" ? true : (r.platform ?? "").toLowerCase() === platformFilter))
      .filter((r) => (sourceFilter === "all" ? true : (r.source ?? "").toLowerCase() === sourceFilter))
      .filter(matches);

    out.sort((a, b) => {
      const ta = Date.parse(a.created_at);
      const tb = Date.parse(b.created_at);
      if (sortBy === "oldest") return ta - tb;
      return tb - ta; // newest
    });

    return out;
  }, [starredQuery.data?.rows, debouncedSearch, platformFilter, sourceFilter, sortBy]);

  const backfillContentIntelStats = async (row: StarredPostRow) => {
    if (!selectedClientTagId) return;
    const postKey = String(row.source_post_id);
    const platform = (row.platform ?? "").toLowerCase();

    let patch: Record<string, any> | null = null;

    if (platform === "instagram") {
      const { data, error } = await supabase
        .from("instagram_posts")
        .select("id,post_id,shortcode,platform_user_id,likes,comments,views,engagement,created_time,caption,url")
        .or(`post_id.eq.${postKey},id.eq.${postKey}`)
        .limit(1);
      if (error) throw error;
      const p: any = (data ?? [])[0];
      if (p) {
        patch = {
          post_id: p.post_id ?? null,
          shortcode: p.shortcode ?? null,
          platform_user_id: p.platform_user_id ?? null,
          created_time: p.created_time ?? null,
          likes: p.likes ?? 0,
          comments: p.comments ?? 0,
          views: p.views ?? 0,
          engagement: p.engagement ?? null,
          caption: p.caption ?? null,
          url: p.url ?? null,
        };
      }
    } else if (platform === "youtube") {
      const { data, error } = await supabase
        .from("youtube_posts")
        .select("id,video_id,platform_user_id,likes,comments,views,engagement,published_at,title,description,url")
        .or(`video_id.eq.${postKey},id.eq.${postKey}`)
        .limit(1);
      if (error) throw error;
      const p: any = (data ?? [])[0];
      if (p) {
        patch = {
          video_id: p.video_id ?? null,
          platform_user_id: p.platform_user_id ?? null,
          published_at: p.published_at ?? null,
          likes: p.likes ?? 0,
          comments: p.comments ?? 0,
          views: p.views ?? 0,
          engagement: p.engagement ?? null,
          title: p.title ?? null,
          description: p.description ?? null,
          caption: p.description ?? p.title ?? null,
          url: p.url ?? null,
        };
      }
    } else if (platform === "tiktok") {
      const { data, error } = await supabase
        .from("tiktok_posts")
        .select("id,post_id,platform_user_id,likes,comments,shares,views,engagement,created_time,description,url")
        .or(`post_id.eq.${postKey},id.eq.${postKey}`)
        .limit(1);
      if (error) throw error;
      const p: any = (data ?? [])[0];
      if (p) {
        patch = {
          post_id: p.post_id ?? null,
          platform_user_id: p.platform_user_id ?? null,
          created_time: p.created_time ?? null,
          likes: p.likes ?? 0,
          comments: p.comments ?? 0,
          shares: p.shares ?? 0,
          views: p.views ?? 0,
          engagement: p.engagement ?? null,
          description: p.description ?? null,
          caption: p.description ?? null,
          url: p.url ?? null,
        };
      }
    }

    if (!patch) return;

    const merged = { ...(row.metadata ?? {}), ...patch };
    const { error: updateErr } = await supabase
      .from("starred_posts")
      .update({ metadata: merged } as any)
      .eq("id", row.id)
      .eq("client_tag_id", selectedClientTagId);
    if (updateErr) throw updateErr;
  };

  useEffect(() => {
    if (!selectedClientTagId) return;
    const rows = filteredRows;
    if (rows.length === 0) return;

    // Auto-backfill captions for legacy starred posts so cards show caption (not URL).
    const targets = rows
      .filter((r) => (r.source ?? "").toLowerCase() === "content_intel")
      .filter((r) => !captionBackfilled[r.id])
      .filter((r) => {
        const m = r.metadata ?? {};
        const caption = m.caption ?? m.description ?? m.title;
        return caption == null || String(caption).trim() === "";
      })
      .slice(0, 3); // keep it light

    if (targets.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const row of targets) {
        try {
          await backfillContentIntelStats(row);
          if (cancelled) return;
          setCaptionBackfilled((prev) => ({ ...prev, [row.id]: true }));
          // pull updated metadata so UI updates
          void starredQuery.refetch();
        } catch {
          if (cancelled) return;
          setCaptionBackfilled((prev) => ({ ...prev, [row.id]: true }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClientTagId, filteredRows, captionBackfilled]);

  const handleUnstar = async (rowId: string) => {
    if (!selectedClientTagId) return;
    const { error } = await supabase.from("starred_posts").delete().eq("id", rowId).eq("client_tag_id", selectedClientTagId);
    if (error) {
      toast({ title: "Could not remove", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Removed", description: "Post removed from Starred posts." });
    starredQuery.refetch();
  };

  return (
    <div className="min-h-screen flex w-full bg-background">
      <AppSidebar />
      <SidebarInset className="flex flex-col min-h-0 flex-1">
        <PageHeader
          title="Starred posts"
          description="Saved per client. Star posts from Content Intel or Detailed stats."
          icon={BookmarkCheck}
        />

        <div className="p-6 pt-2 space-y-4">
          {!selectedClientTagId ? (
            <Card className="border-2 border-foreground shadow-brutal-sm rounded-none">
              <CardHeader className="border-b-2 border-foreground bg-muted/30">
                <CardTitle className="text-base font-black">Select a client</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <p className="text-sm text-muted-foreground">
                  Starred posts are scoped to the selected client. Pick a client in the sidebar and come back here.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-2 border-foreground shadow-brutal-sm rounded-none">
              <CardHeader className="border-b-2 border-foreground bg-muted/30 flex flex-row items-center justify-between gap-3">
                <CardTitle className="text-base font-black">Saved</CardTitle>
                <Badge variant="outline" className="border-2 border-foreground rounded-none font-bold">
                  {filteredRows.length}
                </Badge>
              </CardHeader>
              <CardContent className="p-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-4">
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search caption, @username, or URL…"
                    className="border-2 border-foreground rounded-none"
                  />

                  <Select value={platformFilter} onValueChange={setPlatformFilter}>
                    <SelectTrigger className="border-2 border-foreground rounded-none">
                      <SelectValue placeholder="Platform" />
                    </SelectTrigger>
                    <SelectContent className="border-2 border-foreground rounded-none">
                      <SelectItem value="all">All platforms</SelectItem>
                      <SelectItem value="instagram">Instagram</SelectItem>
                      <SelectItem value="youtube">YouTube</SelectItem>
                      <SelectItem value="tiktok">TikTok</SelectItem>
                    </SelectContent>
                  </Select>

                  <div className="grid grid-cols-2 gap-2">
                    <Select value={sourceFilter} onValueChange={setSourceFilter}>
                      <SelectTrigger className="border-2 border-foreground rounded-none">
                        <SelectValue placeholder="Source" />
                      </SelectTrigger>
                      <SelectContent className="border-2 border-foreground rounded-none">
                        <SelectItem value="all">All sources</SelectItem>
                        <SelectItem value="content_intel">Content Intel</SelectItem>
                        <SelectItem value="zernio_stats">Detailed stats</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={sortBy} onValueChange={setSortBy}>
                      <SelectTrigger className="border-2 border-foreground rounded-none">
                        <SelectValue placeholder="Sort" />
                      </SelectTrigger>
                      <SelectContent className="border-2 border-foreground rounded-none">
                        <SelectItem value="newest">Newest</SelectItem>
                        <SelectItem value="oldest">Oldest</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {filteredRows.length === 0 ? (
                  <div className="p-8 text-center text-sm text-muted-foreground">No starred posts yet.</div>
                ) : (
                  <div className="border-2 border-foreground shadow-brutal-sm bg-card p-4">
                    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filteredRows.map((row) => (
                      <div key={row.id} className="border-2 border-foreground bg-card shadow-brutal-sm hover:-translate-y-0.5 transition-all overflow-hidden">
                        {/* Post Header */}
                        <div className="p-3 border-b-2 border-foreground">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {row.platform ? (
                                  <Badge className="rounded-none font-bold border-2 border-foreground" variant="secondary">
                                    {row.platform}
                                  </Badge>
                                ) : null}
                                <Badge className="rounded-none font-bold border-2 border-foreground" variant="outline">
                                  {row.source}
                                </Badge>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {row.url ? (
                                <Button variant="outline" size="sm" asChild className="h-8 text-xs border-2 border-foreground">
                                  <a href={row.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                                    <ExternalLink className="w-3 h-3" />
                                    Go to post
                                  </a>
                                </Button>
                              ) : null}
                            </div>
                          </div>

                          {/* Caption */}
                          {(row.metadata?.caption || row.preview || row.title || row.url) ? (
                            <p className="text-sm text-muted-foreground line-clamp-3 mb-2">
                              {String(row.metadata?.caption ?? row.preview ?? row.title ?? "")}
                            </p>
                          ) : null}

                          {/* Post Stats Row */}
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Heart className="w-3 h-3" />
                              <span>{formatNumber(Number(row.metadata?.likes ?? 0))}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <MessageCircle className="w-3 h-3" />
                              <span>{formatNumber(Number(row.metadata?.comments ?? 0))}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Eye className="w-3 h-3" />
                              <span>{formatNumber(Number(row.metadata?.views ?? 0))}</span>
                            </div>
                          </div>
                        </div>

                        {/* Embedded Post */}
                        <div className="h-96">
                          {row.url ? (
                            (row.platform ?? "").toLowerCase() === "youtube" ? (
                              <YouTubeEmbed url={row.url} className="w-full h-full" />
                            ) : (row.platform ?? "").toLowerCase() === "tiktok" ? (
                              <TikTokEmbed url={row.url} className="w-full h-full" />
                            ) : (
                              <InstagramEmbed url={row.url} className="w-full h-full" />
                            )
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-sm text-muted-foreground">
                              No preview available
                            </div>
                          )}
                        </div>

                        {/* Post Footer */}
                        <div className="p-3 border-t-2 border-foreground bg-muted">
                          <div className="flex items-center justify-between gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs border-2 border-foreground"
                              onClick={() => void handleUnstar(row.id)}
                            >
                              <Trash2 className="h-3 w-3 mr-2" />
                              Remove
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </SidebarInset>
    </div>
  );
}

