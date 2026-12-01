# Zernio API endpoints we will use

This folder is the endpoint map for the ZML client dashboard integration with Zernio.

## Start here

- `00-overview.md`
- `01-core-endpoints.md`

## Platform-specific endpoint maps

- `platforms/facebook.md`
- `platforms/instagram.md`
- `platforms/linkedin.md`
- `platforms/tiktok.md`
- `platforms/twitter-x.md`

## Capability matrix (based on pasted Zernio docs excerpts)

| Platform | Posts | Analytics | DMs (Inbox) | Comments (Inbox) | Reviews (Inbox) |
|---|---:|---:|---:|---:|---:|
| Facebook Pages | ✅ | ✅ (add-on) | ✅ (add-on) | ✅ (add-on) | ✅ (add-on) |
| Instagram | ✅ | ✅ (add-on) | ✅ (add-on) | ✅ (add-on, reply-only) | — |
| Twitter/X | ✅ | ✅ (add-on) | ✅ (add-on) | ✅ (add-on) | — |
| LinkedIn | ✅ | ✅ (add-on) | ❌ | ✅ (add-on, org only) | — |
| TikTok | ✅ | ✅ (add-on, limited) | ❌ | ❌ | — |

## “Confirm in API reference” items

The following are referenced by docs but not fully specified in the excerpts you pasted, so the exact endpoint paths/payloads should be confirmed before implementation:

- Messages API Reference: `/messages/list-inbox-conversations`
- Comments API Reference: `/comments/list-inbox-comments`
- Reviews API Reference: `/reviews/list-inbox-reviews`
- Webhooks API (subscription endpoints, signature verification, payload schemas)
- LinkedIn post reactions endpoint details: `/analytics/get-linkedin-post-reactions`

