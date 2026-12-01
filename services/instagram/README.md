# RapidAPI Instagram Hindsight Server

Fetch Instagram posts and reels via [RapidAPI Instagram Scraper](https://rapidapi.com/instagram-scraper21/api/instagram-scraper21), combine them with reel view counts, build account summary rows, and upload to Supabase. Designed to be used from a **FastAPI server** (or other app); all logic lives in the `helpers` package. No CLI or `sys.argv`; your server calls the helpers with parameters.

## Setup

1. **Python 3.10+** and a virtualenv (recommended):

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate   # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   ```

2. **Environment variables** – copy the example file and add your keys:

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and set:

   - **`HINDSIGHT_API_KEY`** (required) – API key for authenticating requests; clients send it via `X-API-Key` or `Authorization: Bearer <key>`.
   - **`RAPIDAPI_KEY`** (required) – Your RapidAPI key for [Instagram Scraper API](https://rapidapi.com/instagram-scraper21/api/instagram-scraper21).
   - **`INSTAGRAM_USERNAME`** (optional) – Default username if your app does not pass one.
   - **`ACCOUNT_DATA_ID`** (optional) – UUID to link posts/reels to an existing `instagram_account_data` record.
   - **`REELS_LIMIT`** (optional) – Reels per page (default `20`).
   - **`SUPABASE_URL`** and **`SUPABASE_SERVICE_ROLE_KEY`** (optional) – For uploading to Supabase.
   - **Daily update (optional):** `DAILY_UPDATE_INTERVAL_SECONDS` (default 86400), `DAILY_UPDATE_DELAY_SECONDS` (default 0, no wait between accounts), `DAILY_UPDATE_MAX_PAGES` (default 2), `DAILY_UPDATE_ORIGINS` (default `rapid_api_full_scrape`).

   Do not commit `.env`; it is listed in `.gitignore`.

## Flow diagrams

See [docs/FLOW.md](docs/FLOW.md) for Mermaid sequence diagrams of:

- **Ingest flow** – POST /ingest (queue → worker → fetch → upload)
- **Summary flow** – GET /summary (synchronous fetch + build)
- **Daily update flow** – in-app scheduler or POST /daily-update (fetch 2 pages, upsert posts, insert snapshot rows)
- **fetch_and_combine** – posts + reels merge
- **Upload flow** – Supabase and storage

## Project layout

| Path | Purpose |
|------|--------|
| **helpers/** | Package with all fetch, combine, summary, and upload logic. |
| **helpers/fetch_posts.py** | Fetches posts from `/api/v1/posts`, returns cleaned rows for `instagram_posts`. |
| **helpers/fetch_reels.py** | Fetches reels from `/api/v1/reels`, returns cleaned rows (same schema as posts). |
| **helpers/orchestrator.py** | `fetch_and_combine(username)`, `combine_posts_and_reels(posts, reels)`. |
| **helpers/instagram_summary.py** | `fetch_profile_info(username)`, `build_account_data_row(posts, origin, profile_data)`. |
| **helpers/supabase_upload.py** | `upload_account_data(account_row)`, `upload_posts(posts, account_data_id)`, `upload_all(account_row, posts)`, `list_accounts_for_daily_update`, `get_posts_by_account_data_id`. |
| **daily_update/** | In-app scheduler and runner: runs every 24h (configurable), fetches latest 2 pages per primary account, upserts posts, inserts new snapshot row per account (no edits to existing rows). |
| **main.py** | FastAPI server: health, combined, summary, ingest, queue status, daily-update trigger. |
| **.env.example** | Template for `.env`. |

### Daily update (in-app scheduler + manual trigger)

The **daily_update** package runs inside the app (no external cron). On startup a background thread runs every **24 hours** (configurable via `DAILY_UPDATE_INTERVAL_SECONDS`, default 86400). For each **primary** account (oldest row per `platform_user_id` in `instagram_account_data` with `origin` in `DAILY_UPDATE_ORIGINS`), it: fetches the latest **2 pages** of posts and reels, upserts them to that account’s posts, loads all posts from DB, and **inserts** a new snapshot row with `origin=rapid_api_daily_snapshot`. Existing rows are never updated, so you get multiple snapshots per account over time.

- **Manual trigger:** `POST /daily-update` runs the same logic once in the background and returns immediately. If a run is already in progress, the API returns **409 Conflict**.
- **Env (optional):** `DAILY_UPDATE_INTERVAL_SECONDS` (default 86400), `DAILY_UPDATE_DELAY_SECONDS` (default 0; accounts processed one by one with no wait), `DAILY_UPDATE_MAX_PAGES` (default 2), `DAILY_UPDATE_ORIGINS` (comma-separated, default `rapid_api_full_scrape`).

See [docs/DAILY_UPDATE_PLAN.md](docs/DAILY_UPDATE_PLAN.md) for the snapshot model and implementation details.

## Run the server

```bash
uvicorn main:app --reload
```

- **GET /** or **GET /health** – Health check.
- **GET /ingest/queue** – Current ingest queue size (for frontend load).
- **POST /daily-update** – Run daily update once now (background); 409 if already running.
- **GET /combined/{username}** – Fetch posts+reels for `username`, merge reel views; returns combined list (no upload).
- **GET /summary/{username}** – Fetch combined + profile, build account_data row; returns row (no upload).
- **POST /ingest/{username}** – Full pipeline: fetch, build summary, upload to Supabase; returns `account_id` and `posts_count`.

## Usage from FastAPI (or any Python app)

Import from the `helpers` package; pass username and options as function arguments. No file paths or CLI args.

```python
from dotenv import load_dotenv
load_dotenv()

from helpers import (
    fetch_and_combine,
    fetch_profile_info,
    build_account_data_row,
    upload_all,
)

# Fetch combined posts+reels for a username (passed by your API)
username = "jlo"
posts = fetch_and_combine(username)
profile_data = fetch_profile_info(username)
account_row = build_account_data_row(posts, origin="api", profile_data=profile_data)

# Upload to Supabase (optional)
inserted_account, inserted_posts = upload_all(account_row, posts)
```

```python
from helpers import InstagramPostsFetcher, InstagramReelsFetcher, combine_posts_and_reels

posts_fetcher = InstagramPostsFetcher()
reels_fetcher = InstagramReelsFetcher()
cleaned_posts = posts_fetcher.fetch_cleaned("jlo")
cleaned_reels = reels_fetcher.fetch_cleaned("jlo")
combined = combine_posts_and_reels(cleaned_posts, cleaned_reels)
```

```python
from helpers import get_supabase_client, upload_account_data, upload_posts

client = get_supabase_client()
inserted = upload_account_data(account_row, supabase=client)
upload_posts(posts, inserted["id"], supabase=client)
```

## Supabase tables

- **public.instagram_account_data** – `id`, `origin`, `profile_picture_url`, `username`, `platform_user_id`, `total_posts`, `total_likes`, `posts_by_month`, etc. (`id`, `created_at`, `updated_at` are DB-generated.)
- **public.instagram_posts** – `account_data_id`, `platform_user_id`, `post_id`, `shortcode`, `created_time`, `likes`, `comments`, `views`, `engagement`, `is_video_post`, `url`, `caption`, `day`, `month`, `year`, `hour`, `weekday`.

## API keys and .env

All helpers read **`RAPIDAPI_KEY`** and (for upload) **`SUPABASE_URL`** / **`SUPABASE_SERVICE_ROLE_KEY`** from the environment. Each module calls `load_dotenv()`. Use `.env` at the project root and do not commit it.
