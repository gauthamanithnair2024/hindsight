# Twitter/X (platform = `twitter`)

**Quick reference from docs excerpt**
- Posting: ✅ tweets + ✅ threads + media
- Analytics: ✅ (requires Analytics add-on)
- Inbox: ✅ DMs + ✅ Comments (**requires Inbox add-on**)
- Engagement actions: ✅ retweet/bookmark/follow (separate endpoints)

---

## Posting endpoints

- **Create/schedule/publish post**
  - `POST /posts`
  - Target: `platforms[]` includes `{ platform: "twitter", accountId, platformSpecificData? }`

### Key request fields (Twitter/X)

**Character limits**
- Free: 280 chars; Premium: up to 25,000
- URLs count as 23 chars; emojis count as 2 chars (doc note)

**Media**
- Up to 4 images OR 1 GIF (consumes all 4) OR 1 video
- `mediaItems[]`: `[{ type: "image" | "video" | "gif", url }]`

**Replies**
- `platformSpecificData.replyToTweetId` (string)
  - Note: cannot be combined with `replySettings`

**Reply settings**
- `platformSpecificData.replySettings`:
  - `"following" | "mentionedUsers" | "subscribers" | "verified"`

**Threads**
- `platformSpecificData.threadItems`: array of `{ content, mediaItems? }`
  - Each item becomes a reply to the previous tweet
  - Each item can have its own media (within per-tweet limits)

### Operational constraints to enforce

- Duplicate tweets are rejected
- Rate/velocity limiting: doc suggests spacing posts ≥ 4 minutes apart to avoid velocity limit
- Media URL must be direct/public bytes (no Drive/Dropbox/OneDrive/iCloud share links)

---

## Analytics endpoints

- **Get analytics (date range)**
  - `GET /analytics?platform=twitter&fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD`
  - Metrics (per excerpt): impressions, likes, comments, shares, clicks, views

---

## Inbox endpoints (requires Inbox add-on)

### DMs

Docs confirm:
- list conversations ✅
- fetch messages ✅
- send messages ✅ (text + attachments)
- archive/unarchive ❌

Notes:
- DMs require `dm.read` + `dm.write` scopes (ensure connect flow requests them)
- Cached threads / TTL notes (implementation should store messages locally)

**Primary endpoints referenced**
- `GET /inbox/conversations`
- `GET /inbox/conversations/{id}`

**Confirm in Messages API Reference** (`/messages/list-inbox-conversations`)
- list messages endpoint path + pagination
- send message endpoint path + payload shape, including attachment constraints (max 25MB)

### Comments

Docs confirm:
- list comments ✅
- post new top-level comment ✅
- reply ✅
- delete ✅
- like/unlike ✅
- hide/unhide ✅

**Confirm in Comments API Reference** (`/comments/list-inbox-comments`)
- list comments endpoint path + filters
- create/reply endpoint paths + payload
- like/unlike, hide/unhide, delete endpoint paths

---

## Engagement endpoints (separate from posts)

All engagement endpoints share a **50 requests / 15 min** rate limit (per excerpt).

- **Retweet**
  - `POST /twitter/retweet`
  - `DELETE /twitter/retweet`
- **Bookmark**
  - `POST /twitter/bookmark`
  - `DELETE /twitter/bookmark`
- **Follow**
  - `POST /twitter/follow`
  - `DELETE /twitter/follow` (undo implied; confirm in reference if needed)

Reference: `/twitter-engagement/retweet-post`

---

## Webhooks (needed)

Docs recommend subscribing to:
- `account.disconnected` (token expired/revoked)

**Confirm in webhooks docs**
- subscription endpoint(s)
- signature verification
- payload schemas

