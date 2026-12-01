# Daily update cron job (revised: new snapshot row only)

## Goal

- Run once every 24 hours.
- Per account: fetch **latest 2 pages** (2 API calls for posts, 2 for reels), upsert posts into the **primary** account row’s post set, then **recompute summary from all posts** and **insert a new** `instagram_account_data` row (snapshot). **Do not edit existing rows** — many snapshots per account for historical data.
- Space out work so many accounts do not hit the API/DB at once.

## Snapshot model

- **Primary row**: One row per account (oldest by `created_at` per `platform_user_id`) is the “post owner.” All `instagram_posts` rows use that row’s `id` as `account_data_id`. Daily runs **upsert** new posts to this same `account_data_id`.
- **Snapshot rows**: Each daily run **inserts** a new row into `instagram_account_data` with the same `username` / `platform_user_id` and the recalculated summary (e.g. `origin="rapid_api_daily_snapshot"`). No updates to existing rows; `created_at` (DB-generated) gives you the snapshot time for history.

## Architecture

- **In-app scheduler:** A background thread (started in FastAPI lifespan) runs `run_daily_update()` every `DAILY_UPDATE_INTERVAL_SECONDS` (default 24h).
- **Manual trigger:** `POST /daily-update` (same API key as other endpoints) starts `run_daily_update()` in a separate thread and returns immediately with `{ "status": "started" }`. If a run is already in progress, returns **409 Conflict**.

```mermaid
sequenceDiagram
    participant Client_or_Timer
    participant API as FastAPI
    participant Supabase
    participant RapidAPI

    Client_or_Timer->>API: POST /daily-update or scheduler timer
    API->>API: start run_daily_update in background
    API-->>Client_or_Timer: 200 {status: "started"} or 409 if already running

    Note over API: Background thread
    API->>Supabase: list_accounts_for_daily_update (primary row per account)
    loop For each account (with delay)
        API->>RapidAPI: fetch_and_combine(username, max_pages=2)
        API->>Supabase: upload_posts(new_posts) to primary account_data_id
        API->>Supabase: get_posts_by_account_data_id(primary_id)
        API->>RapidAPI: fetch_profile_info(username)
        API->>API: build_account_data_row(all_posts, profile_data)
        API->>Supabase: insert new instagram_account_data row (snapshot)
        API->>API: sleep(delay_seconds)
    end
```

## Implementation plan

### 1. Supabase helpers (helpers/supabase_upload.py)

- **`list_accounts_for_daily_update(supabase=None)`**  
  Return one **primary** row per account (per `platform_user_id`): the row used for post storage and for loading “all posts” when building the daily snapshot. Example: `SELECT DISTINCT ON (platform_user_id) id, username, platform_user_id FROM instagram_account_data WHERE origin IN ('rapid_api_full_scrape') ORDER BY platform_user_id, created_at ASC` — i.e. the **oldest** row per account is primary. Return list of `{ "id", "username", "platform_user_id" }` (this `id` is the primary `account_data_id` for posts).

- **`get_posts_by_account_data_id(account_data_id, supabase=None)`**  
  Select all from `instagram_posts` where `account_data_id = account_data_id`. Return list of dicts matching the shape expected by `build_account_data_row`.

### 2. Daily update logic (helpers/daily_update.py)

- **`run_daily_update_for_account(primary_account_id, username, platform_user_id, supabase)`**
  - `fetch_and_combine(username, max_pages=2)`.
  - `upload_posts(fetched_posts, primary_account_id, supabase)` (upsert; posts stay under primary row).
  - `get_posts_by_account_data_id(primary_account_id, supabase)` → all posts.
  - `fetch_profile_info(username)` for current followers (engagement_rate).
  - `build_account_data_row(all_posts, origin="rapid_api_daily_snapshot", profile_data=profile_data)`.
  - **`upload_account_data(account_row, supabase)`** — **insert** new row only; do **not** call `update_account_data`.
  - Return e.g. `{"username": username, "snapshot_id": new_row_id, "posts_updated": len(fetched_posts), "total_posts": len(all_posts)}`; catch exceptions per account.

- **`run_daily_update(delay_seconds_between_accounts=0)`**  
  List primary accounts, process one by one (no wait by default), call `run_daily_update_for_account`, return `{ "processed": N, "errors": [...] }`.

### 3. Trigger (implemented)

- **In-app scheduler** (`daily_update/scheduler.py`): Started in FastAPI lifespan; runs `run_daily_update()` every `DAILY_UPDATE_INTERVAL_SECONDS` (default 86400).
- **POST /daily-update**: Same API key as other endpoints. Starts `run_daily_update()` in a background thread; returns 200 `{ "status": "started", "message": "Daily update running in background" }`. If a run is already in progress (from scheduler or previous manual call), returns **409 Conflict** so only one run executes at a time.

### 4. Config (env)

- `DAILY_UPDATE_INTERVAL_SECONDS` (default 86400) – seconds between scheduled runs.
- `DAILY_UPDATE_DELAY_SECONDS` (default 0) – seconds between processing each account; 0 = one by one with no wait.
- `DAILY_UPDATE_MAX_PAGES` (default 2) – pages to fetch for posts and reels per account.
- `DAILY_UPDATE_ORIGINS` (optional; default `rapid_api_full_scrape`) – comma-separated origins for selecting primary rows.

### 5. Edge cases

- Only return primary rows with non-null `username`.
- Primary = oldest row per `platform_user_id` by `created_at`.
- Per-account errors: log and append to `errors`; continue with next account.
- **Username changed on platform:** If fetch by username returns 404, the runner calls the profile API with `platform_user_id` (same `/api/v1/info`, `id_or_username` = id). If `data.user` is present, the account exists (username changed): retry fetch with the current username and complete the snapshot. If `data.user` is null (removed/deactivated), call `update_social_accounts_not_found(username)` and record the error.

## File summary

| File | Change |
|------|--------|
| helpers/supabase_upload.py | `list_accounts_for_daily_update` (primary row per account), `get_posts_by_account_data_id`. |
| daily_update/ | Package: `config.py` (env), `runner.py` (`run_daily_update`, `run_daily_update_for_account`), `scheduler.py` (background thread loop), `__init__.py`. |
| main.py | Start scheduler in lifespan; **POST /daily-update** (same API key) runs `run_daily_update` in thread, returns 200 or 409 if already running. |
| README, docs/API.md, docs/FLOW.md | Daily update section, env vars, POST /daily-update, flow diagram. |
