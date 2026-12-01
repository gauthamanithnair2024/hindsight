import { useCallback, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { endOfMonth, format, parseISO, startOfMonth } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { ZernioPostTableRow } from "@/utils/parseZernioAnalytics";
import { CalendarClock, ExternalLink, Loader2, Plus, Send, Trash2 } from "lucide-react";

export type SocialComposePostPanelProps = {
  workspaceId: string;
  accountId: string;
  platform: string;
  username: string;
  invokeConnection: (body: Record<string, unknown>) => Promise<Record<string, unknown>>;
  /** Published posts in the current analytics range (shown on the calendar). */
  postRows: ZernioPostTableRow[];
  /** YYYY-MM-DD — analytics range from the account header. */
  analyticsFromDate: string;
  analyticsToDate: string;
};

/** Map dashboard platform string to provider API `platform` value. */
function apiPlatform(p: string): string {
  const x = p.trim().toLowerCase();
  if (x === "x") return "twitter";
  return x;
}

const MEDIA_REQUIRED = new Set(["instagram", "tiktok"]);

/** Feed vs story vs short-form video — maps to provider `platformSpecificData.contentType`. */
type MetaSurface = "feed" | "story" | "reel";

type MediaRow = { id: string; url: string; type: "image" | "video" };

type PostingMode = "publish_now" | "schedule" | "draft" | "queue";

const MAX_CAROUSEL: Record<string, number> = {
  facebook: 10,
  instagram: 10,
  tiktok: 35,
};

/** Local calendar day from YYYY-MM-DD (avoids UTC shift from parseISO). */
function dateKeyToLocalDate(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return new Date(y, mo - 1, d);
}

/** Default time for “schedule from calendar” pick (local). */
function dateToDatetimeLocalValue(d: Date, hour = 10, minute = 0): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
}

function monthOverlapsAnalyticsRange(month: Date, from: string, to: string): boolean {
  let rangeStart = parseISO(from);
  let rangeEnd = parseISO(to);
  if (rangeStart > rangeEnd) {
    const t = rangeStart;
    rangeStart = rangeEnd;
    rangeEnd = t;
  }
  const ms = startOfMonth(month);
  const me = endOfMonth(month);
  return ms <= rangeEnd && me >= rangeStart;
}

type PendingSchedule = { dateKey: string; preview: string };

export function SocialComposePostPanel({
  workspaceId,
  accountId,
  platform,
  username,
  invokeConnection,
  postRows,
  analyticsFromDate,
  analyticsToDate,
}: SocialComposePostPanelProps) {
  const { toast } = useToast();
  const mediaIdRef = useRef(0);
  const [content, setContent] = useState("");
  const [title, setTitle] = useState("");
  const [mediaRows, setMediaRows] = useState<MediaRow[]>([{ id: "m-0", url: "", type: "image" }]);
  /** Instagram / Facebook: feed (carousel-capable), story, or reel. */
  const [metaSurface, setMetaSurface] = useState<MetaSurface>("feed");
  const [firstComment, setFirstComment] = useState("");
  /** Instagram reel: also publish to main grid (provider default true). */
  const [igShareToFeed, setIgShareToFeed] = useState(true);
  const [mode, setMode] = useState<PostingMode>("draft");
  const [scheduledLocal, setScheduledLocal] = useState("");
  const [timezone, setTimezone] = useState(() =>
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC",
  );

  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<Date | undefined>(undefined);
  const [pendingSchedules, setPendingSchedules] = useState<PendingSchedule[]>([]);

  const plat = apiPlatform(platform);
  const needsMedia = MEDIA_REQUIRED.has(plat);
  const supportsMetaSurfaces = plat === "instagram" || plat === "facebook";
  const maxCarouselSlots = MAX_CAROUSEL[plat] ?? 10;

  const filledMedia = useMemo(
    () =>
      mediaRows
        .map((r) => ({ url: r.url.trim(), type: r.type }))
        .filter((x) => x.url.length > 0),
    [mediaRows],
  );

  const mediaValidationError = useMemo(() => {
    const n = filledMedia.length;
    if (n <= 1) return null;
    if (plat === "facebook") {
      const types = new Set(filledMedia.map((i) => i.type));
      if (types.has("image") && types.has("video")) {
        return "Facebook doesn’t allow mixing photos and video in the same post. Use all images or one video.";
      }
      if (n > 10) return "Facebook allows up to 10 images in one post.";
    }
    if (plat === "tiktok") {
      if (filledMedia.some((i) => i.type === "video")) {
        return "TikTok photo carousels use multiple images only — use a single video row for video posts.";
      }
      if (n > 35) return "TikTok photo carousels allow up to 35 images.";
    }
    if (plat === "instagram" && n > 10) {
      return "Instagram carousels are typically capped around 10 items — reduce the count or check current limits.";
    }
    return null;
  }, [filledMedia, plat]);

  const addMediaRow = useCallback(() => {
    if (mediaRows.length >= maxCarouselSlots) return;
    mediaIdRef.current += 1;
    setMediaRows((rows) => [...rows, { id: `m-${mediaIdRef.current}`, url: "", type: "image" }]);
  }, [mediaRows.length, maxCarouselSlots]);

  const removeMediaRow = useCallback((id: string) => {
    setMediaRows((rows) => (rows.length <= 1 ? rows : rows.filter((r) => r.id !== id)));
  }, []);

  const updateMediaRow = useCallback((id: string, patch: Partial<Pick<MediaRow, "url" | "type">>) => {
    setMediaRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);

  const publishedDateKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const r of postRows) {
      if (r.publishedAt && r.publishedAt.length >= 10) {
        keys.add(r.publishedAt.slice(0, 10));
      }
    }
    return keys;
  }, [postRows]);

  const daysWithPublishedPosts = useMemo(
    () =>
      [...publishedDateKeys]
        .map((k) => dateKeyToLocalDate(k))
        .filter((d): d is Date => d !== null),
    [publishedDateKeys],
  );

  const pendingDateKeys = useMemo(() => new Set(pendingSchedules.map((p) => p.dateKey)), [pendingSchedules]);

  const daysWithPendingSchedule = useMemo(
    () =>
      [...pendingDateKeys]
        .map((k) => dateKeyToLocalDate(k))
        .filter((d): d is Date => d !== null),
    [pendingDateKeys],
  );

  const selectedDateKey = selectedDay ? format(selectedDay, "yyyy-MM-dd") : null;

  const postsOnSelectedDay = useMemo(() => {
    if (!selectedDateKey) return [];
    return postRows.filter((r) => r.publishedAt && r.publishedAt.slice(0, 10) === selectedDateKey);
  }, [postRows, selectedDateKey]);

  const pendingOnSelectedDay = useMemo(() => {
    if (!selectedDateKey) return [];
    return pendingSchedules.filter((p) => p.dateKey === selectedDateKey);
  }, [pendingSchedules, selectedDateKey]);

  const rangeCoversMonth = monthOverlapsAnalyticsRange(calendarMonth, analyticsFromDate, analyticsToDate);

  const onCalendarSelect = useCallback((d: Date | undefined) => {
    setSelectedDay(d);
    if (d) {
      setMode("schedule");
      setScheduledLocal(dateToDatetimeLocalValue(d));
    }
  }, []);

  const canSubmit = useMemo(() => {
    const hasText = content.trim().length > 0;
    const hasMedia = filledMedia.length > 0;
    if (mediaValidationError) return false;
    if (needsMedia && !hasMedia) return false;
    if (!hasText && !hasMedia) return false;
    if (mode === "schedule" && !scheduledLocal.trim()) return false;
    return true;
  }, [content, filledMedia.length, needsMedia, mediaValidationError, mode, scheduledLocal]);

  const createMutation = useMutation({
    mutationFn: async () => {
      const platformTarget: Record<string, unknown> = { platform: plat, accountId };
      if (supportsMetaSurfaces) {
        const psd: Record<string, unknown> = {};
        if (plat === "instagram") {
          if (metaSurface === "story") psd.contentType = "story";
          else if (metaSurface === "reel") {
            psd.contentType = "reels";
            psd.shareToFeed = igShareToFeed;
          }
          const fc = firstComment.trim();
          if (metaSurface === "feed" && fc) psd.firstComment = fc;
        }
        if (plat === "facebook") {
          if (metaSurface === "story") psd.contentType = "story";
          else if (metaSurface === "reel") {
            psd.contentType = "reel";
            const reelTitle = title.trim();
            if (reelTitle) psd.title = reelTitle;
          }
          const fc = firstComment.trim();
          if (metaSurface === "feed" && fc) psd.firstComment = fc;
        }
        if (Object.keys(psd).length > 0) platformTarget.platformSpecificData = psd;
      }

      const postPayload: Record<string, unknown> = {
        platforms: [platformTarget],
      };
      const c = content.trim();
      if (c) postPayload.content = c;
      const t = title.trim();
      if (t) postPayload.title = t;
      if (filledMedia.length > 0) {
        postPayload.mediaItems = filledMedia.map((item) => ({ type: item.type, url: item.url }));
      }

      let scheduleLocalKey: string | null = null;

      if (mode === "publish_now") {
        postPayload.publishNow = true;
      } else if (mode === "draft") {
        postPayload.isDraft = true;
      } else if (mode === "queue") {
        postPayload.queuedFromProfile = workspaceId;
      } else if (mode === "schedule") {
        const d = new Date(scheduledLocal);
        if (Number.isNaN(d.getTime())) {
          throw new Error("Invalid date / time");
        }
        postPayload.scheduledFor = d.toISOString();
        postPayload.timezone = timezone.trim() || "UTC";
        scheduleLocalKey = format(d, "yyyy-MM-dd");
      }

      const res = await invokeConnection({
        action: "createPost",
        zernioProfileId: workspaceId,
        postPayload,
      });
      return {
        res,
        scheduleLocalKey,
        preview: c.slice(0, 80) || filledMedia[0]?.url.slice(0, 80) || "Scheduled post",
        modeSnapshot: mode,
      };
    },
    onSuccess: ({ scheduleLocalKey, preview, modeSnapshot }) => {
      toast({
        title: modeSnapshot === "publish_now" ? "Post published" : "Post saved",
        description:
          modeSnapshot === "schedule"
            ? "Your post is scheduled."
            : modeSnapshot === "queue"
              ? "Added to your posting queue."
              : modeSnapshot === "draft"
                ? "Saved as draft."
                : "Check the network for the live post.",
      });
      if (modeSnapshot === "schedule" && scheduleLocalKey) {
        setPendingSchedules((prev) => [...prev, { dateKey: scheduleLocalKey, preview }]);
      }
      if (modeSnapshot === "publish_now" || modeSnapshot === "queue" || modeSnapshot === "schedule") {
        setContent("");
        setTitle("");
        mediaIdRef.current += 1;
        setMediaRows([{ id: `m-${mediaIdRef.current}`, url: "", type: "image" }]);
        setFirstComment("");
        setMetaSurface("feed");
        setIgShareToFeed(true);
      }
    },
    onError: (err: unknown) => {
      toast({
        title: "Could not create post",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    },
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr] items-start">
      <Card className="border-2 border-foreground shadow-brutal-sm rounded-none overflow-hidden">
        <CardHeader className="border-b-2 border-foreground bg-muted/30">
          <CardTitle className="flex items-center gap-2 text-base font-black sm:text-lg">
            <CalendarClock className="h-5 w-5 shrink-0" aria-hidden />
            Calendar
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm leading-relaxed">
            Tap a day to set the schedule time in the form. Dots show days with published posts in your current analytics
            range ({analyticsFromDate} → {analyticsToDate}). This session’s new schedules appear in outline until you
            refresh analytics.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          {!rangeCoversMonth ? (
            <p className="text-xs text-amber-800 dark:text-amber-200 bg-amber-500/15 border-2 border-amber-600/40 px-3 py-2 rounded-none">
              This month is outside the analytics range above. Published posts won’t appear here — widen the date range
              on this page to load them.
            </p>
          ) : null}

          <div className="flex justify-center border-2 border-foreground rounded-none bg-background p-1">
            <Calendar
              mode="single"
              selected={selectedDay}
              onSelect={onCalendarSelect}
              month={calendarMonth}
              onMonthChange={setCalendarMonth}
              modifiers={{
                published: daysWithPublishedPosts,
                pendingSchedule: daysWithPendingSchedule,
              }}
              modifiersClassNames={{
                published: cn(
                  "relative font-bold text-foreground",
                  "after:absolute after:bottom-0.5 after:left-1/2 after:h-1.5 after:w-1.5 after:-translate-x-1/2 after:rounded-full after:bg-primary after:content-['']",
                ),
                pendingSchedule:
                  "ring-2 ring-primary ring-offset-2 ring-offset-background font-semibold text-primary",
              }}
              className="mx-auto"
            />
          </div>

          <div className="flex flex-wrap gap-3 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
              Published (in range)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border-2 border-primary" aria-hidden />
              Just scheduled
            </span>
          </div>

          <div className="border-t-2 border-foreground pt-4 space-y-2">
            <p className="text-xs font-black uppercase tracking-wide">
              {selectedDateKey ? `Posts on ${selectedDateKey}` : "Select a day"}
            </p>
            {!selectedDateKey ? (
              <p className="text-xs text-muted-foreground">Choose a date on the calendar to filter and to prefill schedule.</p>
            ) : (
              <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
                {pendingOnSelectedDay.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Scheduled this session</p>
                    {pendingOnSelectedDay.map((p, i) => (
                      <div
                        key={`${p.dateKey}-${i}`}
                        className="text-xs border-2 border-dashed border-primary/60 bg-primary/5 px-2 py-2 rounded-none"
                      >
                        {p.preview || "Scheduled post"}
                      </div>
                    ))}
                  </div>
                ) : null}
                {postsOnSelectedDay.length === 0 && pendingOnSelectedDay.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No published posts on this day in the loaded range.</p>
                ) : null}
                {postsOnSelectedDay.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Published</p>
                    {postsOnSelectedDay.map((row, idx) => (
                      <div
                        key={row.id ? `${row.id}-${idx}` : `pub-${selectedDateKey}-${idx}`}
                        className="text-xs border-2 border-foreground bg-muted/20 px-2 py-2 rounded-none space-y-1"
                      >
                        <p className="line-clamp-2 text-foreground">{row.contentPreview}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          {row.mediaType ? (
                            <Badge variant="outline" className="text-[10px] h-5 border-foreground rounded-none capitalize">
                              {row.mediaType}
                            </Badge>
                          ) : null}
                          {row.platformPostUrl ? (
                            <Button variant="link" className="h-auto p-0 text-xs font-bold" asChild>
                              <a href={row.platformPostUrl} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-3 w-3 mr-1 inline" />
                                Open
                              </a>
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border-2 border-foreground shadow-brutal-sm rounded-none overflow-hidden">
        <CardHeader className="border-b-2 border-foreground bg-muted/30">
          <CardTitle className="flex items-center gap-2 text-base font-black sm:text-lg">
            <Send className="h-5 w-5 shrink-0" aria-hidden />
            New post
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm leading-relaxed">
            Create, schedule, or queue a post for{" "}
            <span className="font-bold text-foreground">@{username}</span> on{" "}
            <span className="font-bold capitalize">{platform}</span>. Use direct, public media URLs (no Drive/Dropbox
            share links). <span className="font-semibold">Carousel:</span> add multiple rows (images and/or one video per
            network rules). <span className="font-semibold">Instagram / Facebook:</span> choose Feed, Story, or Reel below.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="post-title" className="text-xs font-bold uppercase tracking-wide">
              Title <span className="font-normal text-muted-foreground">(optional)</span>
              {plat === "facebook" && metaSurface === "reel" ? (
                <span className="block font-normal text-muted-foreground normal-case tracking-normal text-[10px] mt-0.5">
                  Also sent as the Reel title on Facebook Pages.
                </span>
              ) : null}
            </Label>
            <Input
              id="post-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Internal title"
              className="border-2 border-foreground rounded-none"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="post-content" className="text-xs font-bold uppercase tracking-wide">
              Caption / text
            </Label>
            <Textarea
              id="post-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your caption…"
              className="min-h-[100px] border-2 border-foreground rounded-none resize-y"
            />
          </div>

          {supportsMetaSurfaces ? (
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wide">Post type</Label>
              <Select value={metaSurface} onValueChange={(v) => setMetaSurface(v as MetaSurface)}>
                <SelectTrigger className="border-2 border-foreground rounded-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-2 border-foreground rounded-none">
                  <SelectItem value="feed">Feed (single or carousel)</SelectItem>
                  <SelectItem value="story">Story</SelectItem>
                  <SelectItem value="reel">Reel</SelectItem>
                </SelectContent>
              </Select>
              {metaSurface === "story" ? (
                <p className="text-[10px] text-muted-foreground">
                  Stories typically use one image or video. Caption may be limited by the network.
                </p>
              ) : null}
              {metaSurface === "reel" && plat === "instagram" ? (
                <div className="flex items-center gap-2 pt-1">
                  <Checkbox
                    id="ig-share-feed"
                    checked={igShareToFeed}
                    onCheckedChange={(v) => setIgShareToFeed(v === true)}
                    className="border-2 border-foreground rounded-none"
                  />
                  <Label htmlFor="ig-share-feed" className="text-xs font-medium cursor-pointer leading-tight">
                    Also share Reel to profile grid (provider default)
                  </Label>
                </div>
              ) : null}
            </div>
          ) : null}

          {supportsMetaSurfaces && metaSurface === "feed" ? (
            <div className="space-y-2">
              <Label htmlFor="first-comment" className="text-xs font-bold uppercase tracking-wide">
                First comment <span className="font-normal text-muted-foreground">(optional, feed only)</span>
              </Label>
              <Textarea
                id="first-comment"
                value={firstComment}
                onChange={(e) => setFirstComment(e.target.value)}
                placeholder="Published as the first comment (e.g. link in comments) — not used for stories/reels."
                className="min-h-[60px] border-2 border-foreground rounded-none resize-y text-sm"
              />
            </div>
          ) : null}

          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <Label className="text-xs font-bold uppercase tracking-wide">
                Media URLs {needsMedia ? <span className="text-destructive">*</span> : null}
                <span className="block font-normal text-muted-foreground normal-case tracking-normal text-[10px] mt-1">
                  {plat === "tiktok"
                    ? "One video, or multiple images for a photo carousel (images only)."
                    : plat === "facebook"
                      ? "Up to 10 images in one post, or one video — don’t mix both."
                      : "One or more URLs for a carousel; Reels usually use one video."}
                </span>
              </Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-2 border-foreground rounded-none font-bold h-8"
                onClick={addMediaRow}
                disabled={mediaRows.length >= maxCarouselSlots}
              >
                <Plus className="h-4 w-4 mr-1" aria-hidden />
                Add media ({mediaRows.length}/{maxCarouselSlots})
              </Button>
            </div>
            <div className="space-y-3">
              {mediaRows.map((row, index) => (
                <div
                  key={row.id}
                  className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end border-2 border-foreground/80 p-3 rounded-none bg-muted/10"
                >
                  <div className="space-y-1 sm:col-span-1 min-w-0">
                    <Label className="text-[10px] font-bold uppercase text-muted-foreground">
                      URL {index + 1}
                    </Label>
                    <Input
                      value={row.url}
                      onChange={(e) => updateMediaRow(row.id, { url: e.target.value })}
                      placeholder="https://…"
                      className="border-2 border-foreground rounded-none font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold uppercase text-muted-foreground">Type</Label>
                    <Select
                      value={row.type}
                      onValueChange={(v) => updateMediaRow(row.id, { type: v as "image" | "video" })}
                    >
                      <SelectTrigger className="border-2 border-foreground rounded-none w-full sm:w-[120px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="border-2 border-foreground rounded-none">
                        <SelectItem value="image">Image</SelectItem>
                        <SelectItem value="video">Video</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex sm:justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="border-2 border-foreground rounded-none shrink-0"
                      disabled={mediaRows.length <= 1}
                      onClick={() => removeMediaRow(row.id)}
                      aria-label={`Remove media row ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            {needsMedia ? (
              <p className="text-[10px] text-muted-foreground">
                This network requires at least one reachable image or video URL.
              </p>
            ) : null}
          </div>

          {mediaValidationError ? (
            <p className="text-xs text-destructive font-semibold border-2 border-destructive/50 bg-destructive/5 px-3 py-2 rounded-none">
              {mediaValidationError}
            </p>
          ) : null}

          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-wide">When to post</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as PostingMode)}>
              <SelectTrigger className="border-2 border-foreground rounded-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="border-2 border-foreground rounded-none">
                <SelectItem value="draft">Save as draft</SelectItem>
                <SelectItem value="publish_now">Publish now</SelectItem>
                <SelectItem value="schedule">Schedule for…</SelectItem>
                <SelectItem value="queue">Next free queue slot</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[10px] text-muted-foreground">
              Queue uses your workspace&apos;s default posting queue. Do not combine with a manual slot time from the API
              — pick either schedule or queue.
            </p>
          </div>

          {mode === "schedule" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="scheduled-at" className="text-xs font-bold uppercase tracking-wide">
                  Date &amp; time
                </Label>
                <Input
                  id="scheduled-at"
                  type="datetime-local"
                  value={scheduledLocal}
                  onChange={(e) => setScheduledLocal(e.target.value)}
                  className="border-2 border-foreground rounded-none"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tz" className="text-xs font-bold uppercase tracking-wide">
                  Timezone (IANA)
                </Label>
                <Input
                  id="tz"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  placeholder="America/New_York"
                  className="border-2 border-foreground rounded-none font-mono text-xs"
                />
              </div>
            </div>
          ) : null}

          <Button
            type="button"
            className="w-full sm:w-auto border-2 border-foreground rounded-none font-bold"
            disabled={!canSubmit || createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            {createMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Send className="mr-2 h-4 w-4" aria-hidden />
            )}
            {mode === "publish_now"
              ? "Publish"
              : mode === "schedule"
                ? "Schedule"
                : mode === "queue"
                  ? "Add to queue"
                  : "Save draft"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

SocialComposePostPanel.displayName = "SocialComposePostPanel";
