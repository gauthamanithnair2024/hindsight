# Core endpoints (all platforms)

**Base URL:** `https://zernio.com/api/v1`  
**Auth header:** `Authorization: Bearer $ZERNIO_API_KEY`

This file lists endpoints used across platforms, plus “umbrella” APIs (posts, analytics, inbox primitives).

---

## Authentication / API keys

Zernio uses **API keys** (server-side). SDKs read from `ZERNIO_API_KEY`.

- **(Docs mention)** Manage keys via API: `/api-keys/list-api-keys` (exact HTTP paths not included in pasted excerpt)
  - **Needed operations**:
    - list keys
    - create key (optional)
    - revoke key (optional)

---

## Profiles (client → brand/project container)

Profiles group social accounts.

- **Create profile**
  - `POST /profiles`
  - Body:
    - `name` (string)
    - `description` (string, optional)
  - Returns: `profile._id` (store as `zernioProfileId` in ZML dashboard)

---

## Connect (OAuth)

Connect a social account to a profile via OAuth.

- **Get connect URL**
  - `GET /connect/{platform}?profileId={profileId}`
  - Example: `GET /connect/twitter?profileId=prof_abc123`
  - Returns: `authUrl` (redirect user/agent to authorize)

Platforms referenced across excerpts:
`twitter`, `instagram`, `facebook`, `linkedin`, `tiktok`, `youtube`, `pinterest`, `reddit`, `bluesky`, `threads`, `googlebusiness`, `telegram`, `snapchat`

---

## Accounts (connected accounts inventory)

- **List accounts**
  - `GET /accounts`
  - Use to discover connected accounts and their `_id` values (`accountId` for posting/inbox).

### Account sub-resources (platform-specific “selectors/settings”)

These endpoints help select the correct posting identity or configure inbox UX:

- **Facebook Pages** (one connection can manage multiple pages)
  - List pages: `GET /accounts/{accountId}/facebook-page`
  - Set default page: `POST /accounts/{accountId}/facebook-page`
  - Used by Facebook posting as `platformSpecificData.pageId`

- **LinkedIn organizations** (company pages)
  - List orgs: `GET /accounts/{accountId}/linkedin-organizations`
  - Used by LinkedIn posting as `platformSpecificData.organizationUrn`

- **Instagram ice breakers**
  - `GET /accounts/{accountId}/instagram-ice-breakers`
  - `PUT /accounts/{accountId}/instagram-ice-breakers`
  - `DELETE /accounts/{accountId}/instagram-ice-breakers`

- **Facebook Messenger persistent menu**
  - `GET /accounts/{accountId}/messenger-menu`
  - `PUT /accounts/{accountId}/messenger-menu`
  - `DELETE /accounts/{accountId}/messenger-menu`

---

## Posts (draft / schedule / publish)

All platform posting examples use:

- **Create post**
  - `POST /posts`
  - Common fields:
    - `content` (string; platform-dependent limits)
    - `mediaItems` (array; required on some platforms)
    - `platforms` (array of targets)
    - `scheduledFor` (ISO datetime string, optional)
    - `timezone` (IANA tz string, required if `scheduledFor` is used)
    - `publishNow` (boolean, optional)
  - Target entry (`platforms[]`) common shape:
    - `platform` (string)
    - `accountId` (string)
    - `platformSpecificData` (object, optional; except TikTok special-case)

### TikTok special-case

TikTok uses `tiktokSettings` at the **top-level** of the request body (not inside `platformSpecificData`).

---

## Analytics (date range)

All platform analytics examples use:

- **Get analytics**
  - `GET /analytics?platform={platform}&fromDate={YYYY-MM-DD}&toDate={YYYY-MM-DD}`
  - Requires **Analytics add-on**.
  - Returns `analytics.posts` in examples (exact schema not included in pasted excerpt).

LinkedIn also references a deeper endpoint:

- **LinkedIn post reactions (org only)**
  - `GET /accounts/{accountId}/linkedin-post-reactions`
  - (Exact query/path details should be confirmed in the API reference page `/analytics/get-linkedin-post-reactions`.)

---

## Inbox primitives (unified inbox)

Multiple platform docs reference the unified inbox and explicitly name:

- **List conversations**
  - `GET /inbox/conversations`
- **Get conversation**
  - `GET /inbox/conversations/{id}`

They also reference API reference pages for the detailed endpoints:

- **Messages API Reference**: `/messages/list-inbox-conversations`
- **Comments API Reference**: `/comments/list-inbox-comments`
- **Reviews API Reference** (Facebook): `/reviews/list-inbox-reviews`

### Operations we will need (to implement ZML inbox UI + AI replies)

**DMs**
- list conversations (paging, filtering by account/platform)
- fetch messages for a conversation
- send message (text)
- send message (attachments by URL)
- send message with templates (quick replies/buttons/carousels) where supported
- archive/unarchive (FB/IG support; Twitter does not)
- out-of-window sending controls (Meta “message tags”)

**Comments**
- list comments (by account/platform, likely by post/thread filters)
- reply to comment
- delete comment
- hide/unhide comment
- like/unlike comment (FB ✅, Twitter ✅, IG ❌ (deprecated), LinkedIn ❌)
- create top-level comment (Twitter ✅; Instagram ❌ reply-only)

**Reviews (Facebook Pages)**
- list reviews
- reply to reviews

### Webhooks (needed but not fully specified in pasted excerpts)

Docs mention:

- `message.received` webhook (Instagram: new DMs)
- `account.disconnected` webhook (multiple platforms: tokens expired/disconnected)

**Confirm in Zernio webhooks docs**:
- webhook subscription endpoint(s)
- signature verification / secret
- event payload schemas
- retry behavior + idempotency keys

---

## Twitter engagement actions (separate endpoints)

Twitter/X API excerpt lists engagement endpoints (shared rate limit 50 req / 15 min):

- Retweet:
  - `POST /twitter/retweet`
  - `DELETE /twitter/retweet`
- Bookmark:
  - `POST /twitter/bookmark`
  - `DELETE /twitter/bookmark`
- Follow:
  - `POST /twitter/follow`
  - `DELETE /twitter/follow` (undo implied by table; confirm availability in reference)

Reference page: `/twitter-engagement/retweet-post`

