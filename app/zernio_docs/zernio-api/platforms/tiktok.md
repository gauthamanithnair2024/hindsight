# TikTok (platform = `tiktok`)

**Quick reference from docs excerpt**
- Posting: ✅ video + ✅ photo carousel
- Analytics: ✅ but limited (requires Analytics add-on)
- Inbox: ❌ (no comments, no DMs)

---

## Posting endpoints

- **Create/schedule/publish post**
  - `POST /posts`

### TikTok special-case: `tiktokSettings` is top-level

TikTok settings are **not** placed in `platformSpecificData`. They go at the **top level** of the `POST /posts` request body as `tiktokSettings`.

### Key request fields (TikTok)

**Media**
- No text-only posts (media required)
- Video post: `mediaItems: [{ type: "video", url }]`
- Photo carousel: `mediaItems: [{ type: "image", url }, ...]` (up to 35)

**Required legal flags (must be true)**
- `tiktokSettings.content_preview_confirmed = true`
- `tiktokSettings.express_consent_given = true`

**Privacy**
- `tiktokSettings.privacy_level` must be one of the creator’s allowed values:
  - `PUBLIC_TO_EVERYONE`
  - `MUTUAL_FOLLOW_FRIENDS`
  - `FOLLOWER_OF_CREATOR`
  - `SELF_ONLY`
  - (Allowed values are creator-specific; fetch creator info and restrict UI to available options.)

**Video controls**
- `allow_comment` (required)
- `allow_duet` (required for videos)
- `allow_stitch` (required for videos)
- `video_cover_timestamp_ms` (optional)

**Photo carousel controls**
- `media_type = "photo"`
- `photo_cover_index` (optional)
- `description` (long caption up to 4,000 chars)
- `auto_add_music` (optional)

**Compliance**
- `video_made_with_ai` (optional; AI disclosure)
- `commercialContentType`: `"none" | "brand_organic" | "brand_content"` (optional)

### Photo carousel caption behavior

- Top-level `content` becomes **title** (90 chars max; hashtags/URLs stripped)
- `tiktokSettings.description` becomes the **caption**

### Operational constraints to enforce

- Strict daily posting limit for API-created posts (account-specific)
- Moderation stricter via API than native app
- Media URL must be direct/public bytes (no Drive/Dropbox/OneDrive/iCloud share links)

---

## Analytics endpoints

- **Get analytics (date range)**
  - `GET /analytics?platform=tiktok&fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD`
  - Metrics (per excerpt): likes, comments, shares, views

---

## Inbox endpoints

None for TikTok (per excerpt).

