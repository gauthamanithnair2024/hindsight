# Zernio API – Endpoint Map (for ZML Client Dashboard)

**Base URL:** `https://zernio.com/api/v1`  
**Auth:** `Authorization: Bearer <ZERNIO_API_KEY>` (server-side only)

This docs bundle enumerates the **Zernio API endpoints we will use** platform-by-platform for:

- **Posting** (draft / schedule / publish-now; plus platform-specific fields)
- **Analytics** (date-range pulls)
- **Inbox** (DMs / comments / reviews) where supported
- **Account sub-resources** (Facebook Pages, LinkedIn organizations, IG ice breakers, Messenger menu)
- **Engagement actions** (Twitter retweet/bookmark/follow)

## Files

- `01-core-endpoints.md`: shared endpoints (profiles, connect, accounts, posts, analytics, inbox primitives)
- `platforms/instagram.md`
- `platforms/facebook.md`
- `platforms/linkedin.md`
- `platforms/tiktok.md`
- `platforms/twitter-x.md`

## Concepts (from Zernio docs)

- **Profiles**: containers for social accounts (brands/projects)
- **Accounts**: connected social accounts (belonging to profiles)
- **Posts**: schedulable content; can target multiple platforms/accounts in one request
- **Inbox**: unified API for DMs and comments (availability varies per platform; requires add-on)
- **Analytics**: metrics over time/per post (requires add-on)

## Important product constraints (affects what endpoints we call)

- **Add-ons**:
  - Inbox + Analytics require paid add-ons per Zernio pricing.
- **Per-platform capability differences**:
  - TikTok: **no inbox** (no comments/DM access)
  - LinkedIn: **no DMs**, comments only (org/company pages only)
  - Instagram: comments are **reply-only** (no top-level comment creation)
- **Token expiry**:
  - Multiple docs recommend subscribing to the `account.disconnected` webhook (endpoint details not included in pasted excerpts).

## Notes on “endpoint completeness”

The excerpts you pasted include many **exact HTTP paths**, but for Inbox **Messages/Comments/Reviews** the excerpt references the API reference pages without fully listing the request/response schema.

Where a path/schema was not explicitly present in the pasted content, this bundle records:

- the **exact link name/path fragment** mentioned (e.g. `GET /v1/inbox/conversations`)
- the **operations we need** (list threads, fetch messages, send message, list comments, reply, hide/unhide, etc.)
- a **“Confirm in API Reference”** note (so implementation doesn’t rely on guesses)

