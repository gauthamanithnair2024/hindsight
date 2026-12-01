# Railway env – what to keep

This app only reads specific env vars. Below: **keep** (used), **add** (required but missing), **drop** (not used).

---

## Keep (used by this app)

| Variable | Purpose |
|----------|--------|
| **PORT** | Server port (Railway often sets this; 8080 is fine). |
| **RAPIDAPI_KEY** | Required. Instagram Scraper API (instagram-scraper21.p.rapidapi.com). |
| **SUPABASE_URL** | Required for ingest/upload. |
| **SUPABASE_KEY** | Used as the Supabase key; see “Add” below. |

---

## Add (required by this app, different name in Railway)

| Set in Railway | Value / note |
|----------------|--------------|
| **HINDSIGHT_API_KEY** | **Required.** API auth for all endpoints. Use a strong secret (e.g. same as your existing `SECRET_API_KEY` or a new one). Clients send it via `X-API-Key` or `Authorization: Bearer <key>`. |
| **SUPABASE_SERVICE_ROLE_KEY** | Set to the **same value** as your current `SUPABASE_KEY`. The code looks for `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_ANON_KEY`), not `SUPABASE_KEY`. |

So in Railway:

- Add **HINDSIGHT_API_KEY** = your secret (e.g. `00800852` or a new key).
- Add **SUPABASE_SERVICE_ROLE_KEY** = (copy value from **SUPABASE_KEY**).

After that you can remove **SUPABASE_KEY** if you want (the app won’t read it).

---

## Drop (not used by this app)

Safe to remove from this project’s Railway env; they’re for other services or naming:

| Variable | Why not used |
|----------|----------------|
| SECRET_API_KEY | App uses **HINDSIGHT_API_KEY** instead. |
| APIFY_API_TOKEN | Not referenced. |
| RAPIDAPI_HOST | App uses host **instagram-scraper21.p.rapidapi.com** (hardcoded). |
| RAPIDAPI_KEY_INIT | App only reads **RAPIDAPI_KEY**. |
| DAILY_UPDATE_PAGE_LIMIT | Not referenced. |
| GEMINI_API_KEY | Not referenced. |
| PROXY_URL | Not referenced. |
| MAX_CONCURRENT_ACCOUNTS | Not referenced. |
| DAILY_UPDATE_BATCH_SIZE | Not referenced. |

---

## Minimal Railway env for this app

```env
# Auth (required)
HINDSIGHT_API_KEY=your-secret-key

# Server
PORT=8080

# RapidAPI – Instagram Scraper (required)
RAPIDAPI_KEY=<your-rapidapi-key>

# Supabase (required for /ingest uploads)
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<paste the value you had in SUPABASE_KEY>
```

Optional: `LOG_LEVEL` (e.g. `INFO`), `REELS_LIMIT`, `ACCOUNT_DATA_ID` if you use them.
