/**
 * Maps provider GET /accounts items into the shape AccountsList expects with connectionMode="zernio".
 * Uses instagramData as the generic stats slot for every platform (follower/post counts from the provider).
 */

export type ZernioAccountApi = {
  _id?: string;
  id?: string;
  platform?: string;
  username?: string;
  displayName?: string;
  profilePicture?: string;
  profileUrl?: string;
  platformUserId?: string;
  followersCount?: number;
  createdAt?: string;
  metadata?: {
    profileData?: {
      username?: string;
      displayName?: string;
      profilePicture?: string;
      profileUrl?: string;
      followersCount?: number;
      followsCount?: number;
      mediaCount?: number;
    };
  };
};

export type ZernioMappedAccount = {
  id: string;
  username: string;
  platform: string;
  status: string;
  created_at: string;
  platform_user_id: string | null;
  status_text?: string | null;
  instagramData: {
    id: string;
    username: string | null;
    full_name: string | null;
    biography: string | null;
    followers_count: number | null;
    following_count: number | null;
    total_posts: number | null;
    total_views: number | null;
    profile_picture_url: string | null;
    is_verified: boolean | null;
    link_in_bio: string | null;
    created_at: string;
  } | null;
  youtubeData: null;
  tiktokData: null;
  externalProfileUrl: string | null;
  /** Workspace id for detail route + analytics */
  zernioProfileId: string;
};

export function parseZernioListAccountsPayload(data: unknown): ZernioAccountApi[] {
  if (Array.isArray(data)) return data as ZernioAccountApi[];
  if (data && typeof data === "object") {
    const o = data as Record<string, unknown>;
    for (const key of ["accounts", "items", "results"] as const) {
      const arr = o[key];
      if (Array.isArray(arr)) return arr as ZernioAccountApi[];
    }
  }
  // Edge function returns { data: <provider body> }
  if (data && typeof data === "object" && "data" in data) {
    return parseZernioListAccountsPayload((data as { data: unknown }).data);
  }
  return [];
}

export function mapZernioAccountsForDashboard(
  raw: ZernioAccountApi[],
  zernioProfileId: string,
): ZernioMappedAccount[] {
  const out: ZernioMappedAccount[] = [];
  for (const z of raw) {
    const rowId = typeof z._id === "string" ? z._id : typeof z.id === "string" ? z.id : "";
    if (!rowId) continue;

    const meta = z.metadata?.profileData;
    const username = z.username || meta?.username || "unknown";
    const displayName = z.displayName || meta?.displayName || username;
    const profilePic = z.profilePicture || meta?.profilePicture || null;
    const profileUrl = z.profileUrl || meta?.profileUrl || null;
    const followers = z.followersCount ?? meta?.followersCount ?? null;
    const posts = meta?.mediaCount ?? null;
    const platform = (z.platform || "instagram").toLowerCase();
    const created = z.createdAt || new Date().toISOString();

    out.push({
      id: rowId,
      username,
      platform,
      status: "active",
      created_at: created,
      platform_user_id: z.platformUserId || rowId,
      status_text: "full",
      instagramData: {
        id: rowId,
        username,
        full_name: displayName,
        biography: null,
        followers_count: followers,
        following_count: meta?.followsCount ?? null,
        total_posts: posts,
        total_views: null,
        profile_picture_url: profilePic,
        is_verified: null,
        link_in_bio: null,
        created_at: created,
      },
      youtubeData: null,
      tiktokData: null,
      externalProfileUrl: profileUrl,
      zernioProfileId,
    });
  }
  return out;
}
