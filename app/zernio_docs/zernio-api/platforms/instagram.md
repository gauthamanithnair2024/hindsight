# Instagram (platform = `instagram`)

**Quick reference from docs excerpt**
- Posting: ✅ Feed / Carousel / Story / Reel
- Analytics: ✅ (requires Analytics add-on)
- Inbox: ✅ DMs + ✅ Comments (**requires Inbox add-on**)
  - Comments: **reply-only** (no top-level comment creation)

---

## Posting endpoints

- **Create/schedule/publish post**
  - `POST /posts`
  - Target: `platforms[]` includes `{ platform: "instagram", accountId, platformSpecificData? }`

### Key request fields (Instagram)

**Media**
- Media is required (no text-only posts)
- `mediaItems[]`: `[{ type: "image" | "video", url }]`

**Content type**
- Feed (default): omit `platformSpecificData.contentType`
- Story: `platformSpecificData.contentType = "story"`
- Reel: `platformSpecificData.contentType = "reels"`
  - `shareToFeed` (boolean, default true)

**Other platformSpecificData fields**
- `collaborators`: array of usernames (max 3; not Stories)
- `userTags`: `[{ username, x, y, mediaIndex? }]` (images only)
- `trialParams`: `{ graduationStrategy: "MANUAL" | "SS_PERFORMANCE" }`
- `thumbOffset` (ms) / `instagramThumbnail` (URL) for Reels thumbnails
- `audioName` (string) (creation-time only)
- `firstComment` (string) (feed + carousels only; not Stories)

### Operational constraints to enforce

- Account type must be Business or Creator
- 100 posts / 24h rolling window
- Common failures: invalid media URL, duplicate content, token expired
- Media URL rules: must be direct, public, bytes served (no Drive/Dropbox/OneDrive/iCloud share links)

---

## Analytics endpoints

- **Get analytics (date range)**
  - `GET /analytics?platform=instagram&fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD`
  - Metrics (per excerpt): impressions, reach, likes, comments, shares, saves, views

---

## Inbox endpoints (requires Inbox add-on)

### DMs

Docs confirm support for:
- list conversations ✅
- fetch messages ✅
- send messages ✅ (text + attachments)
- quick replies/buttons/carousels ✅
- archive/unarchive ✅
- message tags: `HUMAN_AGENT` only

**Primary endpoints referenced**
- `GET /inbox/conversations`
- `GET /inbox/conversations/{id}`

**Confirm in Messages API Reference** (`/messages/list-inbox-conversations`)
- list messages endpoint path + pagination
- send message endpoint path + payload shape, including:
  - attachments by URL (image/video/audio)
  - quick replies (Meta `quick_replies`, max 13)
  - generic template buttons (max 3)
  - carousel template (max 10)
  - out-of-window send: `messagingType: "MESSAGE_TAG"`, `messageTag: "HUMAN_AGENT"`

### Comments

Docs confirm support for:
- list comments ✅
- reply ✅
- delete ✅
- hide/unhide ✅
- top-level comment creation ❌ (reply-only)

**Confirm in Comments API Reference** (`/comments/list-inbox-comments`)
- list comments endpoint path + filters (postId? date range? pagination)
- reply endpoint path + payload
- delete/hide/unhide endpoint paths

---

## Account settings endpoints

- **Ice breakers**
  - `GET /accounts/{accountId}/instagram-ice-breakers`
  - `PUT /accounts/{accountId}/instagram-ice-breakers`
  - `DELETE /accounts/{accountId}/instagram-ice-breakers`

---

## Webhooks (needed)

Docs mention:
- `message.received` (new DMs)
- `account.disconnected` (token expired/disconnected)

**Confirm in webhooks docs**
- subscription endpoint(s)
- signature verification
- payload schemas + idempotency guidance

