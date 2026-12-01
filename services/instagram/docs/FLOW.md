# Flow Diagrams

## Daily update flow (in-app scheduler or POST /daily-update)

Runs every 24h (scheduler) or once when `POST /daily-update` is called. For each primary account: fetch latest 2 pages, upsert posts to primary row, load all posts from DB, build summary, insert new snapshot row (no updates to existing rows).

```mermaid
sequenceDiagram
    participant Scheduler as Scheduler_or_Client
    participant API
    participant Supabase
    participant RapidAPI

    Scheduler->>API: POST /daily-update (or timer fires)
    API->>API: start run_daily_update in background thread
    API-->>Scheduler: 200 {status: "started"}

    Note over API: Background thread
    API->>Supabase: list_accounts_for_daily_update (primary row per account)
    Supabase-->>API: list of {id, username, platform_user_id}

    loop For each account (with delay between)
        API->>RapidAPI: fetch_and_combine(username, max_pages=2)
        RapidAPI-->>API: new posts
        API->>Supabase: upload_posts(new_posts, primary_account_id)
        API->>Supabase: get_posts_by_account_data_id(primary_id)
        Supabase-->>API: all posts
        API->>RapidAPI: fetch_profile_info(username)
        RapidAPI-->>API: profile_data
        API->>API: build_account_data_row(all_posts, origin=rapid_api_daily_snapshot)
        API->>Supabase: insert new instagram_account_data row (snapshot)
        API->>API: sleep(delay_seconds)
    end
```

## Ingest flow (POST /ingest/{username})

Client enqueues job; worker runs the full pipeline in the background.

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Queue
    participant Worker

    Client->>API: POST /ingest/{username}
    API->>Queue: put(username)
    API-->>Client: 200 {status: "queued", queue_size: N}

    Note over Worker: Background worker (separate thread)
    Worker->>Queue: get()
    Queue-->>Worker: username

    Worker->>Worker: get_social_account_platform_user_id
    alt platform_user_id already set
        Worker->>Worker: update_social_accounts_platform_user_id
        Worker-->>Worker: return {skipped: true}
    else full ingest
        Worker->>Worker: fetch_and_combine(username)
        Worker->>Worker: fetch_profile_info(username)
        Worker->>Worker: build_account_data_row
        Worker->>Worker: upload_profile_picture
        Worker->>Worker: upload_all(account_row, posts)
        Worker->>Worker: update_social_accounts_platform_user_id
    end
```

## Summary flow (GET /summary/{username})

Synchronous fetch and build; no upload.

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Helpers

    Client->>API: GET /summary/{username}
    API->>Helpers: fetch_and_combine(username)
    Helpers-->>API: posts
    API->>Helpers: fetch_profile_info(username)
    Helpers-->>API: profile_data
    API->>Helpers: build_account_data_row(posts, profile_data)
    Helpers-->>API: account_row
    API-->>Client: 200 {username, account_data}
```

## fetch_and_combine flow (posts + reels)

Internal flow for combining posts and reels with view counts.

```mermaid
sequenceDiagram
    participant Orchestrator
    participant PostsFetcher
    participant ReelsFetcher
    participant RapidAPI

    Orchestrator->>PostsFetcher: fetch_cleaned(username)
    PostsFetcher->>RapidAPI: GET /api/v1/full-posts (paginated)
    RapidAPI-->>PostsFetcher: raw posts
    PostsFetcher-->>Orchestrator: cleaned posts

    Orchestrator->>ReelsFetcher: fetch_cleaned(username)
    ReelsFetcher->>RapidAPI: GET /api/v1/reels (paginated)
    RapidAPI-->>ReelsFetcher: raw reels
    ReelsFetcher-->>Orchestrator: cleaned reels

    Note over Orchestrator: combine_posts_and_reels
    Orchestrator->>Orchestrator: merge reel views into matching posts (by shortcode)
    Orchestrator->>Orchestrator: append reel-only rows (no matching post)
    Orchestrator-->>Orchestrator: combined list
```

## Upload flow (upload_all)

```mermaid
sequenceDiagram
    participant Worker
    participant Supabase
    participant Storage

    Worker->>Supabase: insert(instagram_account_data)
    Supabase-->>Worker: inserted row (id)

    Worker->>Storage: download profile picture
    Worker->>Storage: upload to profile-pictures bucket
    Storage-->>Worker: public URL

    Worker->>Supabase: upsert(instagram_posts, on_conflict)
    Supabase-->>Worker: result

    Worker->>Supabase: update social_accounts SET platform_user_id WHERE username AND platform_user_id IS NULL
```
