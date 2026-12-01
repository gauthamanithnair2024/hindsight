# TikTok Apify Hindsight Server

A FastAPI server for TikTok data scraping and analytics using Apify and Supabase.

## Features

- **TikTok profile scraping** via Apify's TikTok scraper actor
- **Data transformation** into structured analytics (engagement, hashtags, posting patterns)
- **Supabase integration** for `tiktok_account_data`, `tiktok_posts`, and `social_accounts`
- **Profile picture** download and upload to Supabase storage (direct, no proxy; HEIC supported)
- **Incremental updates** for existing accounts (latest 25 posts merged with existing data)
- **Scheduled batch update** daily at 2AM IST for all active TikTok accounts
- **Logging** to console only (no file logging)

## Project structure

```
.
├── main.py                 # FastAPI app, routes, scheduler (thin layer)
├── helpers/                # Business logic
│   ├── __init__.py         # Re-exports for main
│   ├── logging_config.py  # Logging setup and env loading
│   ├── posts_client.py     # TikTokPostsClient (tiktok_posts table)
│   ├── database_client.py  # TikTokDatabaseClient (account data, analytics, profile pics)
│   ├── scraper.py          # TikTokScraper (Apify actor, transform)
│   └── accounts.py         # initialise_account, update_account, batch_update_all_tiktok_accounts
├── tiktok_apify_core.py    # Deprecation shim (import from helpers instead)
├── requirements.txt
├── README.md
├── DEPLOYMENT.md
└── docs/
    └── API.md              # API overview
```

## Setup

### 1. Install dependencies

```bash
pip install -r requirements.txt
```

### 2. Environment variables

Create a `.env` file (or export):

```env
APIFY_API_TOKEN=your_apify_api_token
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your_supabase_anon_key
```

### 3. Database

Ensure Supabase has the required tables (e.g. `tiktok_account_data`, `tiktok_posts`, `social_accounts`). See your schema or migration files.

## Usage

### Run the server

```bash
python main.py
# Or:
uvicorn main:app --host 0.0.0.0 --port 8080
```

- **Interactive API docs**: [http://localhost:8080/docs](http://localhost:8080/docs)
- **ReDoc**: [http://localhost:8080/redoc](http://localhost:8080/redoc)
- **OpenAPI JSON**: [http://localhost:8080/openapi.json](http://localhost:8080/openapi.json)

### API overview

| Method | Path           | Description                                |
|--------|----------------|--------------------------------------------|
| GET    | `/`            | API info and list of endpoints             |
| GET    | `/health`      | Health check (Supabase + Apify)             |
| POST   | `/add-account` | Add or update a TikTok account (background) |
| POST   | `/batch-update`| Run batch update for all active accounts   |
| GET    | `/cron-status` | Scheduler and cron jobs status             |

See [docs/API.md](docs/API.md) for request/response details.

### Using the helpers in code

```python
from helpers import initialise_account, update_account, TikTokScraper, TikTokDatabaseClient

# Initialize a new account (full scrape)
initialise_account("username")

# Update existing account (merge latest 25 posts)
update_account("username", "platform_user_id")

# Direct usage
scraper = TikTokScraper()
raw_data = scraper.scrape_profile("username", max_items=100)
transformed = scraper.transform_data(raw_data)
db_client = TikTokDatabaseClient()
db_client.upload_account_data("username", transformed, raw_data, total_posts=100)
```

## Data structure

Transformed posts include:

- **video_info**: title, upload date, URL, description
- **engagement**: views, likes, comments, shares, bookmarks, engagement rate
- **channel**: name, username, bio, followers, verification, avatar
- **video_details**: duration, aspect ratio, dimensions
- **song**: title, artist, duration
- **hashtags**: list of hashtags

## Logging

- **Console only**: all logs go to stdout (no log files).
- **Format**: timestamp, logger name, level, message.
- **Errors**: full tracebacks when exceptions are logged.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for server and Docker deployment.
