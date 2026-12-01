# API Reference

Interactive docs: **[/docs](http://localhost:8080/docs)** (Swagger UI) and **[/redoc](http://localhost:8080/redoc)**.

## Endpoints

### GET /

Root endpoint. Returns server name, version, and a map of endpoint paths.

**Response:** `{ "message", "version", "endpoints": { "health", "add_account", "batch_update", "cron_status", "docs" } }`

---

### GET /health

Health check. Verifies connectivity to Supabase and Apify.

**Response (200):**

- `status`: `"healthy"` if both DB and Apify are connected, else `"unhealthy"`
- `message`: Short status message
- `timestamp`: ISO timestamp
- `database_status`: `"connected"` or error string
- `apify_status`: `"connected"` or error string

---

### POST /add-account

Start adding or updating a TikTok account. Work runs in the background.

**Request body:**

- `username` (string, required): TikTok username (with or without `@`)
- `platform_user_id` (string, optional): Required when `action` is `"update"`
- `action` (string): `"initialize"` or `"update"` (default: `"update"`)

**Response (200):**

- `status`: `"accepted"`
- `message`: Confirmation message
- `username`: Normalized username
- `platform_user_id`: Set when action is update
- `action`: Echo of `action`

**Errors:** 400 if username empty or action invalid / missing `platform_user_id` for update; 500 on server error.

---

### POST /batch-update

Trigger a batch update for all active TikTok accounts (from `social_accounts` where `platform = 'tiktok'`, `status = 'active'`, and `platform_user_id` is set). Runs in the background.

**Response (200):**

- `status`: `"accepted"`
- `message`: `"Batch update started for all active TikTok accounts"`

**Errors:** 500 on server error.

---

### GET /cron-status

Return scheduler status and list of scheduled jobs (e.g. daily 2AM IST batch update).

**Response (200):**

- `scheduler_running`: boolean
- `jobs`: list of `{ "id", "name", "next_run_time", "trigger" }`
- `total_jobs`: number of jobs

**Errors:** 500 on server error.
