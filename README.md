# HindSight

**Social media analytics for creators and agencies: track Instagram, TikTok and YouTube accounts, see what content works, and get alerts and reports without opening each app.**

[![CI](https://github.com/gauthamanithnair2024/hindsight/actions/workflows/ci.yml/badge.svg)](https://github.com/gauthamanithnair2024/hindsight/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-React%20%2B%20Vite-3178C6)
![Python](https://img.shields.io/badge/Python-FastAPI-3776AB)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Edge%20Functions-3ECF8E)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

HindSight was a SaaS I built and ran in 2025–2026. This repository is the full product: the web app, its Supabase backend, and the three data services that collect posts from each platform.

![HindSight preview](app/public/hindsight-preview.png)

## What it does

- **Track accounts across platforms.** Add any public Instagram, TikTok or YouTube account; HindSight pulls its profile, posts and reels, and refreshes them daily.
- **Find what works.** Engagement over time, top posts, side-by-side account comparison, hashtag and posting-pattern breakdowns, starred posts.
- **Reel transcription.** The top-performing reels are transcribed automatically, so hooks and scripts can be searched and reused.
- **AI Brain.** Chat over your tracked accounts, posts and transcripts.
- **Alerts and reports.** Watchlist alerts when an account spikes, and scheduled email reports.
- **YouTube discovery.** Find channels in a niche by size, age, region and language.
- **Public API.** Per-user API keys and a documented v1 HTTP API (`/api-docs` in the app).
- **Business features.** Razorpay subscriptions, referral codes, white-label branding for agencies, banners, and an admin panel with user management and an API tester.

## Architecture

```mermaid
flowchart LR
    U[Web app<br/>React · Vite · Tailwind] -->|supabase-js| DB[(Supabase Postgres<br/>RLS · pg_cron)]
    U --> EF[31 Edge Functions<br/>Deno]
    EF --> DB
    EF -->|HINDSIGHT_API_KEY| IG[services/instagram<br/>FastAPI · RapidAPI]
    EF --> TT[services/tiktok<br/>FastAPI · Apify]
    EF --> YT[services/youtube<br/>FastAPI · YouTube Data API]
    IG --> DB
    TT --> DB
    YT --> DB
    EF --> X[OpenAI · AssemblyAI<br/>Razorpay · Resend]
    CRON[pg_cron + GitHub Actions] --> EF
    CRON --> IG
```

| Part | Path | Stack | Role |
|---|---|---|---|
| Web app | [`app/`](app) | React 18, TypeScript, Vite, Tailwind, shadcn/ui, TanStack Query, Recharts, Vitest | Dashboard, analytics, AI chat, admin |
| Database | [`app/supabase/migrations/`](app/supabase/migrations) | Postgres, row-level security, pg_cron | 101 migrations: accounts, posts, subscriptions, API keys, alerts, white-label |
| Edge Functions | [`app/supabase/functions/`](app/supabase/functions) | Deno, TypeScript | Account analysis queue, payments, alerts, reports, transcription, public API |
| Instagram service | [`services/instagram/`](services/instagram) | Python, FastAPI | Posts and reels via a RapidAPI scraper, account summaries, daily refresh |
| TikTok service | [`services/tiktok/`](services/tiktok) | Python, FastAPI, APScheduler | Profiles and posts via an Apify actor, incremental updates |
| YouTube service | [`services/youtube/`](services/youtube) | Python, FastAPI | Channel and video stats via the YouTube Data API |

**How an account gets analysed.** Adding an account inserts a row into a queue. A pg_cron job calls `process-account-queue` every two minutes, which calls the right platform service. The service fetches the data, computes summary metrics and writes them to Postgres, and the app reads them through row-level-security policies. A daily job refreshes every active account.

## Running it

You need a Supabase project, Node 20 and Python 3.11.

```bash
# 1. Database and Edge Functions
cd app
supabase link --project-ref <your-project-ref>
supabase db push                                    # applies migrations
cp supabase/functions/.env.example supabase/functions/.env   # fill in
supabase secrets set --env-file supabase/functions/.env
supabase functions deploy

# 2. Web app
cp .env.example .env.local                          # Supabase URL and anon key
npm install
npm run dev                                         # http://localhost:8080

# 3. A data service (same for tiktok and youtube)
cd ../services/instagram
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                                # fill in
uvicorn main:app --port 8080
```

Two migrations schedule pg_cron jobs that call Edge Functions; replace `<project-ref>` and `<anon-key>` in them with your project's values before pushing. Set `CRON_SECRET` and add it to those calls as an `x-cron-secret` header so only your scheduler can trigger the jobs. `send-email` only accepts calls carrying the service-role key.

Tests: `cd app && npm run test:run`.

## Notes

- **Data collection.** Instagram and TikTok data comes from third-party scraping APIs (RapidAPI and Apify), not the platforms' official APIs. Check those providers' terms, and the platforms', before running this yourself.
- **History.** The first version of the frontend was generated with an AI app builder, then extended by hand: the public API, payments, white-label, transcription, alerts and all three data services. This repository starts from a clean history.
- **Secrets.** Every key is read from the environment; see the `.env.example` file in each part.

## License

MIT. See [LICENSE](LICENSE).
