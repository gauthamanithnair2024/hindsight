# Instagram Hindsight API

API for fetching Instagram posts and reels, building account summaries, and (optionally) uploading to Supabase. Use this from Lovable or any frontend by calling the endpoints below.

**Base URL:** `https://instagram-server-hindsight.up.railway.app` (dev: `http://localhost:8080`)

**Authentication:** All endpoints require an API key.

- Set **`HINDSIGHT_API_KEY`** in the server environment (e.g. in `.env` or your host’s env).
- Send the same value on every request using either:
  - **Header:** `X-API-Key: <your-key>`
  - **Header:** `Authorization: Bearer <your-key>`
- Missing or invalid key → **401 Unauthorized**. If the server has no key configured → **503 Service Unavailable**.

**Daily update:** The server runs an in-app scheduler that every 24h (configurable) fetches the latest 2 pages of posts/reels per primary account, upserts them, and **inserts** a new snapshot row into `instagram_account_data` (no edits to existing rows). You can trigger the same run manually with **POST /daily-update** (returns immediately; work runs in background; 409 if a run is already in progress). Use **GET /ingest/queue** to show ingest queue load; the daily update runs independently of the ingest queue.

---

## Endpoints

### Health check

#### `GET /`
#### `GET /health`

Check that the server is running.

**Response:** `200 OK`

```json
{
  "status": "ok",
  "service": "instagram-hindsight"
}
```

(`GET /health` returns only `{"status": "ok"}`.)

---

### Ingest queue status

#### `GET /ingest/queue`

Returns the current number of ingest jobs waiting in the queue. Use this so the frontend can show load (e.g. “N jobs queued”) and decide whether to show a waiting state.

**Response:** `200 OK`

```json
{
  "queue_size": 2
}
```

- **No path or query params.**  
- `queue_size` is the number of usernames currently queued (one may also be processing in the worker; that is not included in this count).

---

### Trigger daily update manually

#### `POST /daily-update`

Runs the daily update once in the background (same logic as the in-app scheduler: fetch latest 2 pages per primary account, upsert posts, insert new snapshot rows). Returns immediately; work runs in a separate thread.

**Response:** `200 OK`

```json
{
  "status": "started",
  "message": "Daily update running in background"
}
```

- **No request body.**  
- If a daily update is already running (from a previous manual call), the API returns **409 Conflict** with `{"detail": "Daily update already running"}`.

**Errors:**

- **409 Conflict** – A daily update run is already in progress.

---

### Get combined posts and reels

#### `GET /combined/{username}`

Fetches posts and reels for the given Instagram **username**, merges reel view counts, and returns a single list. Does **not** upload to Supabase.

| Part        | Type   | Description                    |
|------------|--------|--------------------------------|
| Path param | string | Instagram username (e.g. `jlo`) |

**Response:** `200 OK`

```json
{
  "username": "jlo",
  "count": 12,
  "posts": [
    {
      "id": "123_456",
      "shortcode": "ABC123",
      "created_at": "2025-01-15T14:30:00+00:00",
      "likes": 100,
      "comments": 5,
      "views": 5000,
      "engagement": 105,
      "is_video_post": true,
      "url": "https://www.instagram.com/p/ABC123",
      "caption": "...",
      "day": 15,
      "month": 1,
      "year": 2025,
      "hour": 14,
      "weekday": "Wednesday"
    }
  ]
}
```

**Errors:**

- `400` – Invalid request (e.g. bad parameter). Body: `{"detail": "..."}`.
- `404` – Account not found (username does not exist or is invalid). Body: `{"detail": "404_NOT_FOUND"}`. Frontend can check `detail === "404_NOT_FOUND"` to show “Account not found”.
- `502` – Upstream or server error. Body: `{"detail": "..."}`.

---

### Get account summary

#### `GET /summary/{username}`

Fetches combined posts + profile for the **username**, builds the account summary row (aggregates, best posting times, top posts, etc.). Does **not** upload to Supabase. Use this when you only need the summary data in the API response.

| Part        | Type   | Description                    |
|------------|--------|--------------------------------|
| Path param | string | Instagram username             |

**Response:** `200 OK`

```json
{
  "username": "jlo",
  "account_data": {
    "origin": "rapid_api_full_scrape",
    "username": "jlo",
    "platform_user_id": "12345678",
    "profile_picture_url": "https://...",
    "full_name": "Jennifer Lopez",
    "biography": "...",
    "followers_count": 250000000,
    "following_count": 200,
    "posts_count": 150,
    "is_private": false,
    "is_verified": true,
    "is_business_account": true,
    "business_category": "Public Figure",
    "external_urls": ["https://..."],
    "total_posts": 150,
    "total_likes": 5000000,
    "total_comments": 120000,
    "total_views": 10000000,
    "video_posts": 80,
    "image_posts": 70,
    "avg_likes": 33333.33,
    "avg_comments": 800,
    "avg_views": 125000,
    "engagement_rate": 1.37,
    "posts_by_month": { "2025-01": 10, "2024-12": 12 },
    "hourly_performance": { "0": 1, "8": 5, "18": 3, ... },
    "day_performance": { "Monday": 20, "Tuesday": 25, ... },
    "best_posting_times": [
      { "hour": 8, "weekday": "Tuesday", "post_count": 5 },
      { "hour": 18, "weekday": "Friday", "post_count": 4 }
    ],
    "top_posts": [
      {
        "id": "123_456",
        "shortcode": "ABC123",
        "created_at": "2025-01-15T14:30:00+00:00",
        "likes": 100,
        "comments": 5,
        "views": 5000,
        "engagement": 105,
        "is_video_post": true,
        "url": "https://www.instagram.com/p/ABC123",
        "day": 15,
        "month": 1,
        "year": 2025,
        "hour": 14,
        "weekday": "Wednesday"
      }
    ],
    "growth_analysis": null,
    "audience_insights": null,
    "ai_summary": null,
    "inactive": false,
    "incomplete": null,
    "BANNED": null,
    "new_posts_number": null
  }
}
```

**Metrics formula (used everywhere):**

- `avg_likes` = `total_likes` / `total_posts`
- `avg_comments` = `total_comments` / `total_posts`
- `engagement_rate` = ((`avg_likes` + `avg_comments`) / `followers_count`) × 100 (percentage; `null` if no followers or no posts)

**Errors:** Same as `/combined/{username}` – `400`, `404` (detail `404_NOT_FOUND` when account does not exist), `502`.

---

### Full ingest (temp immediately + full in background)

#### `POST /ingest/{username}`

1. **Immediate:** Fetches **first page only** of posts/reels and profile, builds a **temporary** account row with `origin: "temp_insert_rapid_api"`, uploads it to Supabase (if configured), and returns it in the response so the UI can show something right away.
2. **Background:** Queues a **full ingest** job. The worker fetches all pages, builds the full account row with `origin: "rapid_api_full_scrape"`, and either **updates** the same row (if a temp row existed) or inserts a new one. When done, `social_accounts` is updated with `platform_user_id`.

So accounts with many posts show temp stats immediately; the full stats replace the temp when the worker finishes.

| Part        | Type   | Description                    |
|------------|--------|--------------------------------|
| Path param | string | Instagram username             |

**Response:** `200 OK`

```json
{
  "username": "scalewith.abhishek",
  "status": "queued",
  "queue_size": 0,
  "temp": {
    "account_data": { "origin": "temp_insert_rapid_api", "username": "...", "total_posts": 20, ... },
    "account_id": "uuid-if-uploaded",
    "posts_count": 20
  }
}
```

- **No request body.**  
- **`temp`** is present when the quick fetch and (if Supabase is set) temp upload succeed; use it to render the account immediately. If the quick fetch fails (e.g. private account), `temp` is omitted but the job is still queued.
- If the account already exists in `social_accounts` with a `platform_user_id`, the worker **skips** the full fetch/upload and only syncs; check server logs for `ingest skipped` or `ingest completed`.

**Errors:**

- `400` – Invalid request.
- `404` – Account not found. Body: `{"detail": "404_NOT_FOUND"}`. The job is **not** queued; frontend can show “Account not found”.
- `502` – Upstream or server error. Rare on the POST itself; most failures happen in the worker and are logged server-side.

---

## Summary

| Method | Path                  | Purpose                                      |
|--------|------------------------|----------------------------------------------|
| GET    | `/`                   | Health (with service name)                   |
| GET    | `/health`             | Health check                                 |
| GET    | `/ingest/queue`       | Current ingest queue size (for frontend load)|
| POST   | `/daily-update`       | Run daily update once now (background)       |
| GET    | `/combined/{username}`| Raw posts + reels list (no upload)           |
| GET    | `/summary/{username}` | Account summary + aggregates (no upload)     |
| POST   | `/ingest/{username}`  | Queue full ingest → Supabase (async)         |

---

## Usage from Lovable

1. **Base URL:** `https://instagram-server-hindsight.up.railway.app` (set in Lovable’s API config).
2. **API key:** Set `HINDSIGHT_API_KEY` on the server; send it on every request via `X-API-Key` or `Authorization: Bearer <key>`.
3. **Health:** Call `GET /health` (with the API key header) to verify the server is up.
4. **Queue load:** Call `GET /ingest/queue` to get `queue_size` and show “N jobs queued” or a waiting state in the UI.
5. **Show summary in UI:** Call `GET /summary/{username}` with the Instagram username; use `account_data` for profile, stats, `best_posting_times`, `top_posts`, etc.
6. **Trigger full ingest:** Call `POST /ingest/{username}`. The response includes `temp` (temporary stats from the first page) so you can show the account immediately; the full ingest runs in the background and replaces the temp row when done. Polling or “Refresh” can call `/summary/{username}` or read from Supabase to get full data later.

**Example (fetch summary for a username):**

```ts
const API_BASE_URL = "https://instagram-server-hindsight.up.railway.app";
const HINDSIGHT_API_KEY = "your-secret-key"; // from server env, store in Lovable env

const username = "scalewith.abhishek";
const res = await fetch(`${API_BASE_URL}/summary/${encodeURIComponent(username)}`, {
  headers: { "X-API-Key": HINDSIGHT_API_KEY },
});
if (!res.ok) throw new Error(await res.text());
const { username: u, account_data } = await res.json();
// use account_data.followers_count, account_data.top_posts, etc.
```

**Example (queue ingest):**

```ts
const res = await fetch(`${API_BASE_URL}/ingest/${encodeURIComponent(username)}`, {
  method: "POST",
  headers: { "X-API-Key": HINDSIGHT_API_KEY },
});
if (!res.ok) throw new Error(await res.text());
const { status, queue_size } = await res.json();
// status === "queued", queue_size is number of jobs in queue
```

---

## Error response format

All error responses use a JSON body with a `detail` string:

```json
{
  "detail": "Profile not found or private"
}
```

**Auth-related status codes:**

- **401 Unauthorized** – Missing or invalid API key (`Invalid or missing API key`).
- **503 Service Unavailable** – Server has no API key configured (`API key not configured (HINDSIGHT_API_KEY)`).

**Account not found:**

- **404 Not Found** – `{"detail": "404_NOT_FOUND"}` when the Instagram account does not exist or the username is invalid. Returned by `GET /combined/{username}`, `GET /summary/{username}`, and `POST /ingest/{username}` (ingest is not queued). When Supabase is configured, the server also updates **social_accounts**: any row matching that username and `platform = 'instagram'` has `platform_user_id` set to `404_NOT_FOUND` so the UI/DB can show status.

Use `detail` in the frontend for user-facing or debug messages.
