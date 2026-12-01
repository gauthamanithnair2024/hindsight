/**
 * Normalize connected-account GET /analytics responses into period totals and dashboard rows.
 * Supports nested `post.analytics`, `platforms[].analytics`, and `platforms[].accountId`.
 */

import { eachDayOfInterval, format, isValid, parseISO } from "date-fns";

function isRecord(x: unknown): x is Record<string, unknown> {
  return x !== null && typeof x === "object" && !Array.isArray(x);
}

function n(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const x = Number(v);
    return Number.isFinite(x) ? x : 0;
  }
  return 0;
}

/** Collect post objects from typical analytics response envelopes. */
export function extractZernioAnalyticsPosts(body: unknown): Record<string, unknown>[] {
  if (!body || typeof body !== "object") return [];
  const unwrap = (o: Record<string, unknown>): unknown[] => {
    const posts = o.posts;
    if (Array.isArray(posts)) return posts;
    const items = o.items;
    if (Array.isArray(items)) return items;
    const results = o.results;
    if (Array.isArray(results)) return results;
    const data = o.data;
    if (isRecord(data)) {
      const inner = data.posts;
      if (Array.isArray(inner)) return inner;
      const innerItems = data.items;
      if (Array.isArray(innerItems)) return innerItems;
    }
    return [];
  };

  const top = unwrap(body as Record<string, unknown>);
  const out: Record<string, unknown>[] = [];
  for (const p of top) {
    if (isRecord(p)) out.push(p);
  }
  return out;
}

/**
 * Metrics blob for a post: prefers platform row matching `accountId`, then top-level `analytics`,
 * then first platform's analytics.
 */
export function getZernioPostAnalyticsBlob(
  post: Record<string, unknown>,
  accountId: string,
): Record<string, unknown> {
  const platforms = post.platforms;
  if (Array.isArray(platforms)) {
    for (const pl of platforms) {
      if (!isRecord(pl)) continue;
      if (typeof pl.accountId === "string" && pl.accountId === accountId && isRecord(pl.analytics)) {
        return pl.analytics as Record<string, unknown>;
      }
    }
    for (const pl of platforms) {
      if (isRecord(pl) && isRecord(pl.analytics)) {
        return pl.analytics as Record<string, unknown>;
      }
    }
  }
  const direct = post.analytics;
  if (isRecord(direct)) return direct;
  return {};
}

function postMatchesAccount(post: Record<string, unknown>, accountId: string): boolean {
  const acc = post.account;
  const candidates: unknown[] = [
    post.accountId,
    post.account_id,
    post.socialAccountId,
    post.connectedAccountId,
    isRecord(acc) ? acc._id : null,
    isRecord(acc) ? acc.id : null,
  ];
  if (candidates.some((c) => typeof c === "string" && c === accountId)) return true;

  const platforms = post.platforms;
  if (Array.isArray(platforms)) {
    return platforms.some(
      (pl) => isRecord(pl) && typeof pl.accountId === "string" && pl.accountId === accountId,
    );
  }
  return false;
}

/** Best single "reach / views" number from a metrics blob (avoid double-counting when identical). */
function blobViewsOrReach(blob: Record<string, unknown>): number {
  const views =
    n(blob.views) +
    n(blob.videoViews) +
    n(blob.video_views) +
    n(blob.playCount) +
    n(blob.plays);
  if (views > 0) return views;
  const impressions = n(blob.impressions);
  if (impressions > 0) return impressions;
  return n(blob.reach);
}

/** Legacy: flat post fields (no nested analytics). */
function postReachOrViewsFlat(post: Record<string, unknown>): number {
  const views = n(post.views) + n(post.videoViews) + n(post.video_views) + n(post.playCount) + n(post.plays);
  if (views > 0) return views;
  const impressions = n(post.impressions);
  if (impressions > 0) return impressions;
  return n(post.reach);
}

export type ZernioAggregateOpts = {
  /** Inclusive YYYY-MM-DD */
  fromDate?: string;
  /** Inclusive YYYY-MM-DD */
  toDate?: string;
};

function postPublishedInRange(post: Record<string, unknown>, opts: ZernioAggregateOpts): boolean {
  if (!opts.fromDate && !opts.toDate) return true;
  const raw = post.publishedAt ?? post.published_at ?? post.scheduledFor ?? post.scheduled_for;
  if (typeof raw !== "string") return true;
  const d = raw.slice(0, 10);
  if (opts.fromDate && d < opts.fromDate) return false;
  if (opts.toDate && d > opts.toDate) return false;
  return true;
}

function filterPostsForAccount(
  posts: Record<string, unknown>[],
  accountId: string,
): Record<string, unknown>[] {
  const matched = posts.filter((p) => postMatchesAccount(p, accountId));
  return matched.length > 0 ? matched : posts;
}

export type ZernioPeriodAnalytics = {
  postCount: number;
  viewsOrReach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
};

/**
 * Sum metrics for posts belonging to `accountId`. If none match but posts exist, assume the API
 * was already scoped and sum all rows. Uses nested `analytics` when present.
 */
export function aggregateZernioPeriodAnalytics(
  body: unknown,
  accountId: string,
  opts?: ZernioAggregateOpts,
): ZernioPeriodAnalytics {
  const posts = extractZernioAnalyticsPosts(body);
  let list = filterPostsForAccount(posts, accountId).filter((p) => postPublishedInRange(p, opts ?? {}));

  let viewsOrReach = 0;
  let likes = 0;
  let comments = 0;
  let shares = 0;
  let saves = 0;

  for (const p of list) {
    const blob = getZernioPostAnalyticsBlob(p, accountId);
    if (Object.keys(blob).length > 0) {
      viewsOrReach += blobViewsOrReach(blob);
      likes += n(blob.likes) + n(blob.likeCount);
      comments += n(blob.comments) + n(blob.commentCount);
      shares += n(blob.shares) + n(blob.shareCount) + n(blob.reposts) + n(blob.repostCount);
      saves += n(blob.saves) + n(blob.saveCount);
    } else {
      viewsOrReach += postReachOrViewsFlat(p);
      likes += n(p.likes) + n(p.likeCount);
      comments += n(p.comments) + n(p.commentCount);
      shares += n(p.shares) + n(p.shareCount) + n(p.reposts) + n(p.repostCount);
      saves += n(p.saves) + n(p.saveCount);
    }
  }

  if (list.length === 0 && isRecord(body)) {
    const overview = (body as Record<string, unknown>).overview;
    if (isRecord(overview)) {
      return {
        postCount:
          n(overview.totalPosts) ||
          n(overview.postCount) ||
          n(overview.postsCount) ||
          0,
        viewsOrReach:
          n(overview.totalImpressions) ||
          n(overview.totalReach) ||
          n(overview.totalViews) ||
          n(overview.impressions) ||
          0,
        likes: n(overview.totalLikes) || n(overview.likes) || 0,
        comments: n(overview.totalComments) || n(overview.comments) || 0,
        shares: n(overview.totalShares) || n(overview.shares) || 0,
        saves: n(overview.totalSaves) || n(overview.saves) || 0,
      };
    }
  }

  return {
    postCount: list.length,
    viewsOrReach,
    likes,
    comments,
    shares,
    saves,
  };
}

export type ZernioAnalyticsOverviewMeta = {
  totalPosts: number;
  publishedPosts: number;
  scheduledPosts: number;
  lastSync: string | null;
  page: number;
  limit: number;
  pages: number;
  paginationTotal: number;
  hasAnalyticsAccess: boolean;
};

export function parseZernioAnalyticsOverview(body: unknown): ZernioAnalyticsOverviewMeta | null {
  if (!isRecord(body)) return null;
  const overview = body.overview;
  const pagination = body.pagination;
  const ov = isRecord(overview) ? overview : null;
  const pg = isRecord(pagination) ? pagination : null;
  return {
    totalPosts: ov ? n(ov.totalPosts) : 0,
    publishedPosts: ov ? n(ov.publishedPosts) : 0,
    scheduledPosts: ov ? n(ov.scheduledPosts) : 0,
    lastSync: ov && typeof ov.lastSync === "string" ? ov.lastSync : null,
    page: pg ? n(pg.page) || 1 : 1,
    limit: pg ? n(pg.limit) : 0,
    pages: pg ? n(pg.pages) : 0,
    paginationTotal: pg ? n(pg.total) : 0,
    hasAnalyticsAccess: body.hasAnalyticsAccess === true,
  };
}

export function getZernioFollowersFromAnalytics(body: unknown, accountId: string): number | null {
  if (!isRecord(body)) return null;
  const accounts = body.accounts;
  if (!Array.isArray(accounts)) return null;
  for (const a of accounts) {
    if (!isRecord(a)) continue;
    const id = typeof a._id === "string" ? a._id : typeof a.id === "string" ? a.id : "";
    if (id === accountId) {
      const fc = n(a.followersCount) || n(a.followers_count);
      return fc > 0 ? fc : null;
    }
  }
  return null;
}

export type ZernioPostTableRow = {
  id: string;
  publishedAt: string | null;
  contentPreview: string;
  platformPostUrl: string | null;
  thumbnailUrl: string | null;
  mediaType: string | null;
  status: string | null;
  impressions: number;
  reach: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  engagementRate: number;
};

export function buildZernioPostTableRows(
  body: unknown,
  accountId: string,
  opts?: ZernioAggregateOpts,
): ZernioPostTableRow[] {
  const posts = filterPostsForAccount(extractZernioAnalyticsPosts(body), accountId).filter((p) =>
    postPublishedInRange(p, opts ?? {}),
  );

  const rows: ZernioPostTableRow[] = posts.map((p) => {
    const blob = getZernioPostAnalyticsBlob(p, accountId);
    const content = typeof p.content === "string" ? p.content : "";
    const flat = content.replace(/\s+/g, " ").trim();
    const contentPreview = flat.length > 90 ? `${flat.slice(0, 90)}…` : flat;
    return {
      id: String(p._id ?? p.id ?? ""),
      publishedAt: typeof p.publishedAt === "string" ? p.publishedAt : null,
      contentPreview: contentPreview || "—",
      platformPostUrl: typeof p.platformPostUrl === "string" ? p.platformPostUrl : null,
      thumbnailUrl: typeof p.thumbnailUrl === "string" ? p.thumbnailUrl : null,
      mediaType: typeof p.mediaType === "string" ? p.mediaType : null,
      status: typeof p.status === "string" ? p.status : null,
      impressions: n(blob.impressions),
      reach: n(blob.reach),
      views: n(blob.views),
      likes: n(blob.likes),
      comments: n(blob.comments),
      shares: n(blob.shares),
      saves: n(blob.saves),
      engagementRate: n(blob.engagementRate),
    };
  });

  rows.sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return tb - ta;
  });
  return rows;
}

/** One row per calendar day in [fromDate, toDate] for charts / heatmaps. */
export type ZernioDailySeriesPoint = {
  date: string;
  label: string;
  posts: number;
  views: number;
  reach: number;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  /** Sum of likes + comments + shares + saves (engagement actions). */
  interactions: number;
};

export function buildZernioDailySeries(
  postRows: ZernioPostTableRow[],
  fromDate: string,
  toDate: string,
): ZernioDailySeriesPoint[] {
  const start = parseISO(fromDate);
  const end = parseISO(toDate);
  if (!isValid(start) || !isValid(end) || start > end) return [];

  const days = eachDayOfInterval({ start, end });
  const map = new Map<string, ZernioDailySeriesPoint>();
  for (const d of days) {
    const key = format(d, "yyyy-MM-dd");
    map.set(key, {
      date: key,
      label: format(d, "MMM d"),
      posts: 0,
      views: 0,
      reach: 0,
      impressions: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      interactions: 0,
    });
  }

  for (const row of postRows) {
    if (!row.publishedAt) continue;
    const key = row.publishedAt.slice(0, 10);
    const cell = map.get(key);
    if (!cell) continue;
    cell.posts += 1;
    cell.views += row.views;
    cell.reach += row.reach;
    cell.impressions += row.impressions;
    cell.likes += row.likes;
    cell.comments += row.comments;
    cell.shares += row.shares;
    cell.saves += row.saves;
    cell.interactions += row.likes + row.comments + row.shares + row.saves;
  }

  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export type ZernioMediaTypeCount = { mediaType: string; count: number };

export function countZernioPostsByMediaType(postRows: ZernioPostTableRow[]): ZernioMediaTypeCount[] {
  const tally = new Map<string, number>();
  for (const r of postRows) {
    const k = (r.mediaType || "other").toLowerCase();
    tally.set(k, (tally.get(k) || 0) + 1);
  }
  return Array.from(tally.entries())
    .map(([mediaType, count]) => ({ mediaType, count }))
    .sort((a, b) => b.count - a.count);
}

export function pickTopZernioPosts(
  postRows: ZernioPostTableRow[],
  limit: number,
  by: "views" | "reach" | "engagement",
): ZernioPostTableRow[] {
  const score = (r: ZernioPostTableRow) => {
    if (by === "reach") return r.reach;
    if (by === "engagement") return r.engagementRate;
    return r.views > 0 ? r.views : r.impressions;
  };
  return [...postRows].sort((a, b) => score(b) - score(a)).slice(0, limit);
}

/** Impression-weighted average engagement rate; falls back to simple mean. */
export function zernioWeightedAvgEngagement(postRows: ZernioPostTableRow[]): number {
  let w = 0;
  let sum = 0;
  for (const r of postRows) {
    const imp = r.impressions || r.views || r.reach;
    if (r.engagementRate > 0 && imp > 0) {
      sum += r.engagementRate * imp;
      w += imp;
    }
  }
  if (w > 0) return sum / w;
  const withEr = postRows.filter((r) => r.engagementRate > 0);
  if (withEr.length === 0) return 0;
  return withEr.reduce((a, r) => a + r.engagementRate, 0) / withEr.length;
}

export function sumZernioPostMetrics(postRows: ZernioPostTableRow[]): {
  impressions: number;
  reach: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
} {
  return postRows.reduce(
    (acc, r) => ({
      impressions: acc.impressions + r.impressions,
      reach: acc.reach + r.reach,
      views: acc.views + r.views,
      likes: acc.likes + r.likes,
      comments: acc.comments + r.comments,
      shares: acc.shares + r.shares,
      saves: acc.saves + r.saves,
    }),
    { impressions: 0, reach: 0, views: 0, likes: 0, comments: 0, shares: 0, saves: 0 },
  );
}
