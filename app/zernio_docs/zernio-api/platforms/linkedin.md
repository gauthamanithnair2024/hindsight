# LinkedIn (platform = `linkedin`)

**Quick reference from docs excerpt**
- Posting: ✅ personal profiles + ✅ company pages (organizations)
- Analytics: ✅ (requires Analytics add-on)
- Inbox: ✅ Comments (add-on) **company pages only**; ❌ DMs (blocked by LinkedIn)

---

## Posting endpoints

- **Create/schedule/publish post**
  - `POST /posts`
  - Target: `platforms[]` includes `{ platform: "linkedin", accountId, platformSpecificData? }`

### Key request fields (LinkedIn)

**Identity**
- Post as personal profile (default) OR as organization:
  - `platformSpecificData.organizationUrn = "urn:li:organization:123456"`

**List organizations (account sub-resource)**
- `GET /accounts/{accountId}/linkedin-organizations`

**First comment (highly recommended)**
- `platformSpecificData.firstComment` (put external links here; LinkedIn suppresses link posts)

**Disable link preview**
- `platformSpecificData.disableLinkPreview` (boolean)

**Document posts (PDF/PPT/PPTX/DOC/DOCX)**
- media item: `{ type: "document", url: "..." }`
- LinkedIn requires a title:
  - `platformSpecificData.documentTitle` (string; if omitted, Zernio falls back to media `title` then filename)

### Operational constraints to enforce

- Duplicate content is rejected with 422 (very strict)
- Cannot mix media types (images + videos or images + documents)
- Personal profiles: limited analytics and 10-min video
- Organizations: full analytics, 30-min video, comments API access

---

## Analytics endpoints

- **Get analytics (date range)**
  - `GET /analytics?platform=linkedin&fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD`
  - Metrics (per excerpt): impressions, reach, likes, comments, shares, clicks, views (video posts only)

### LinkedIn-specific deeper analytics (org only)

Docs mention:
- **Post reactions** (who reacted, with reactor profiles; org only)
  - Reference: `/analytics/get-linkedin-post-reactions`
  - Excerpt also references:
    - `GET /accounts/{accountId}/linkedin-post-reactions`
  - **Confirm exact path/query** in the API reference.

---

## Inbox endpoints (requires Inbox add-on)

LinkedIn supports **comments only** (no DMs via API).

### Comments (org only)

Docs confirm:
- list comments ✅
- reply ✅
- delete ✅
- like ❌ (restricted)

**Confirm in Comments API Reference** (`/comments/list-inbox-comments`)
- list comments endpoint path + filters
- reply/delete endpoint paths + payloads

---

## Webhooks (needed)

Docs recommend subscribing to:
- `account.disconnected` (token expired/revoked)

**Confirm in webhooks docs**
- subscription endpoint(s)
- signature verification
- payload schemas

