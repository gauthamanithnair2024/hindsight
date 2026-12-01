# Zernio + Supabase Edge (`zernio-proxy`)

## Secrets (project settings → Edge Functions)

| Secret | Required | Description |
|--------|----------|-------------|
| `ZERNIO_API_KEY` | Yes | Server-side API key from Zernio |
| `ZERNIO_API_BASE` | No | Override default `https://zernio.com/api/v1` if your tenant uses another host |

`SUPABASE_URL`, `SUPABASE_ANON_KEY` are injected automatically.

## Deploy

```bash
supabase db push                    # applies zernio_user_profiles migration
supabase secrets set ZERNIO_API_KEY=your_key_here
supabase functions deploy zernio-proxy
```

## DB

Migrations create `public.zernio_user_profiles` linking **one Zernio API profile per client tag** (`client_tag_id` → `tags.id` where `tag_type = 'client'`). RLS allows access only when `tags.user_id = auth.uid()` and the tag is a client tag — not “one row per auth user.”

After applying `20260321120000_zernio_per_client_tag.sql`, existing Zernio rows are cleared; users recreate a workspace per client from **Your accounts** with that client selected in the sidebar.

### OAuth `redirect_url`

Connect requests pass `redirect_url` back to your app (`{origin}/your-accounts?connected=1`) so Zernio can finish linking the account to the profile. Add that URL (production and local dev) to any **redirect allowlist** in the Zernio dashboard if required.

The edge function also falls back to `GET /accounts` and filters by profile when scoped `?profileId=` returns an empty list (eventual consistency after OAuth).
