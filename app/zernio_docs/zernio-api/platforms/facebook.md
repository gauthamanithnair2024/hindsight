# Facebook Pages (platform = `facebook`)

**Quick reference from docs excerpt**
- Posting: ✅ Feed (text/image/video/multi-image/GIF), ✅ Story, ✅ Reel, ✅ First comment
- Analytics: ✅ (requires Analytics add-on)
- Inbox: ✅ DMs + ✅ Comments + ✅ Reviews (**requires Inbox add-on**)

---

## Posting endpoints

- **Create/schedule/publish post**
  - `POST /posts`
  - Target: `platforms[]` includes `{ platform: "facebook", accountId, platformSpecificData? }`

### Key request fields (Facebook)

**Identity**
- Facebook API posts to **Pages only** (not personal profiles)
- If one connection manages multiple Pages, set:
  - `platformSpecificData.pageId = "..."` (per target)

**Content types**
- Feed post (default): omit `platformSpecificData.contentType`
- Story: `platformSpecificData.contentType = "story"`
- Reel: `platformSpecificData.contentType = "reel"`
  - `platformSpecificData.title` (Reel title)

**First comment**
- `platformSpecificData.firstComment` (feed only; not Stories/Reels)

### Media constraints to enforce

- Images often rejected if > 4MB in practice
- Supported image types: JPEG/PNG/GIF (WebP auto-converted to JPEG)
- Multi-image: up to 10 images; cannot mix images + video in same post

### Multi-Page endpoints (account sub-resource)

- **List pages**
  - `GET /accounts/{accountId}/facebook-page`
- **Set default page**
  - `POST /accounts/{accountId}/facebook-page`

---

## Analytics endpoints

- **Get analytics (date range)**
  - `GET /analytics?platform=facebook&fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD`
  - Metrics (per excerpt): impressions, likes, comments, shares, clicks, views

---

## Inbox endpoints (requires Inbox add-on)

Facebook has the most complete inbox support across DMs, comments, and reviews.

### DMs

Docs confirm support for:
- list conversations ✅
- fetch messages ✅
- send messages ✅ (text + attachments + quick replies/buttons/carousels)
- archive/unarchive ✅
- message tags ✅ (4 types)

Message tags for out-of-window sends:
- `CONFIRMED_EVENT_UPDATE`
- `POST_PURCHASE_UPDATE`
- `ACCOUNT_UPDATE`
- `HUMAN_AGENT`

**Primary endpoints referenced**
- `GET /inbox/conversations`
- `GET /inbox/conversations/{id}`

**Confirm in Messages API Reference** (`/messages/list-inbox-conversations`)
- list messages endpoint path + pagination
- send message endpoint path + payload shape, including:
  - attachments (images, videos, audio, files)
  - quick replies / buttons / carousels
  - `messagingType: "MESSAGE_TAG"` + `messageTag`

### Comments

Docs confirm support for:
- list comments ✅
- reply ✅
- delete ✅
- like ✅
- hide/unhide ✅

**Confirm in Comments API Reference** (`/comments/list-inbox-comments`)
- endpoint paths + payload shapes for like/unlike, hide/unhide, reply

### Reviews

Docs confirm support for:
- list reviews ✅
- reply to reviews ✅

**Confirm in Reviews API Reference** (`/reviews/list-inbox-reviews`)
- list + reply endpoint paths and schemas

---

## Account settings endpoints

- **Messenger persistent menu**
  - `GET /accounts/{accountId}/messenger-menu`
  - `PUT /accounts/{accountId}/messenger-menu`
  - `DELETE /accounts/{accountId}/messenger-menu`

---

## Webhooks (needed)

Docs strongly recommend subscribing to:
- `account.disconnected` (tokens expire frequently)

**Confirm in webhooks docs**
- subscription endpoint(s)
- signature verification
- event payload schemas

