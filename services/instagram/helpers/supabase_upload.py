"""
Upload Instagram account data and posts to Supabase.

- Inserts one row into public.instagram_account_data.
- Inserts rows into public.instagram_posts.
- Uploads profile picture to profile-pictures bucket and returns public URL.

Environment: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY). Load .env.
"""
from __future__ import annotations

import logging
import os
import re
from typing import Any

import requests
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

PROFILE_PICTURES_BUCKET = "profile-pictures"

logger = logging.getLogger(__name__)

ACCOUNT_DATA_COLUMNS = frozenset({
    "origin", "profile_picture_url", "username", "platform_user_id", "full_name", "biography",
    "followers_count", "following_count", "posts_count", "is_private", "is_verified",
    "is_business_account", "business_category", "external_urls", "total_posts", "total_likes",
    "total_comments", "total_views", "video_posts", "image_posts", "avg_likes", "avg_comments",
    "avg_views", "engagement_rate", "posts_by_month", "hourly_performance", "day_performance",
    "best_posting_times", "growth_analysis", "audience_insights", "top_posts", "ai_summary",
    "inactive", "incomplete", "BANNED", "new_posts_number",
})

POST_COLUMNS = frozenset({
    "account_data_id", "platform_user_id", "post_id", "shortcode", "created_time",
    "likes", "comments", "views", "engagement", "is_video_post", "url", "caption",
    "day", "month", "year", "hour", "weekday",
})


def upload_profile_picture(
    image_url: str,
    platform_user_id: str,
    *,
    supabase: Client | None = None,
) -> str | None:
    """
    Download profile image from image_url, upload to Supabase bucket profile-pictures,
    return the public URL for the stored image. Returns None on download/upload failure.
    """
    if not image_url or not platform_user_id:
        return None
    try:
        resp = requests.get(image_url, timeout=15)
        resp.raise_for_status()
        data = resp.content
        if not data:
            logger.warning("Profile picture download empty url=%s", image_url[:80])
            return None
        # Safe filename: alphanumeric and underscore only
        safe_id = re.sub(r"[^a-zA-Z0-9_]", "_", str(platform_user_id))
        ext = "jpg"
        path = f"{safe_id}.{ext}"
        client = supabase or get_supabase_client()
        bucket = client.storage.from_(PROFILE_PICTURES_BUCKET)
        content_type = resp.headers.get("content-type") or "image/jpeg"
        if not isinstance(content_type, str):
            content_type = "image/jpeg"
        file_options = {"content-type": content_type, "upsert": "true"}
        bucket.upload(path, data, file_options)
        public_url = bucket.get_public_url(path)
        logger.info("Uploaded profile picture platform_user_id=%s path=%s", platform_user_id, path)
        return public_url
    except Exception as e:
        logger.warning("Profile picture upload failed platform_user_id=%s: %s", platform_user_id, e)
        return None


def get_supabase_client() -> Client:
    """Build Supabase client from env."""
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_ANON_KEY")
    if not url or not key:
        logger.error("Supabase client init failed: SUPABASE_URL or key not set")
        raise ValueError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) must be set in .env"
        )
    logger.debug("Supabase client created url=%s", url[:50] + "..." if len(url or "") > 50 else url)
    return create_client(url, key)


def get_account_data_by_platform_user_id_and_origin(
    platform_user_id: str,
    origin: str,
    *,
    supabase: Client | None = None,
) -> dict[str, Any] | None:
    """Return the first instagram_account_data row for this platform_user_id and origin, or None."""
    if not platform_user_id or not origin:
        return None
    client = supabase or get_supabase_client()
    resp = (
        client.table("instagram_account_data")
        .select("*")
        .eq("platform_user_id", str(platform_user_id))
        .eq("origin", origin)
        .limit(1)
        .execute()
    )
    if resp.data and len(resp.data) > 0:
        return resp.data[0]
    return None


def list_accounts_for_daily_update(
    *,
    origins: list[str] | None = None,
    supabase: Client | None = None,
) -> list[dict[str, Any]]:
    """
    Return one primary row per account (oldest by created_at per platform_user_id)
    for daily snapshot runs. Only rows with non-null username are considered.
    Default origins: ['rapid_api_full_scrape'].
    """
    client = supabase or get_supabase_client()
    origin_list = origins or ["rapid_api_full_scrape"]
    resp = (
        client.table("instagram_account_data")
        .select("id, username, platform_user_id, created_at")
        .in_("origin", origin_list)
        .not_.is_("username", "null")
        .order("created_at", desc=False)
        .execute()
    )
    rows = list(resp.data) if resp.data else []
    seen: set[str] = set()
    result: list[dict[str, Any]] = []
    for row in rows:
        pid = row.get("platform_user_id")
        if not pid or pid in seen:
            continue
        seen.add(str(pid))
        result.append({
            "id": row.get("id"),
            "username": row.get("username"),
            "platform_user_id": str(pid),
        })
    logger.info("list_accounts_for_daily_update found %s primary accounts", len(result))
    return result


def get_posts_by_account_data_id(
    account_data_id: str,
    *,
    supabase: Client | None = None,
) -> list[dict[str, Any]]:
    """Return all instagram_posts rows for this account_data_id (same shape as build_account_data_row expects)."""
    client = supabase or get_supabase_client()
    resp = (
        client.table("instagram_posts")
        .select("*")
        .eq("account_data_id", account_data_id)
        .execute()
    )
    rows = list(resp.data) if resp.data else []
    logger.debug("get_posts_by_account_data_id account_data_id=%s count=%s", account_data_id, len(rows))
    return rows


def update_account_data(
    account_id: str,
    account_row: dict[str, Any],
    *,
    supabase: Client | None = None,
) -> dict[str, Any]:
    """Update existing instagram_account_data row by id. Returns updated row."""
    logger.info("Updating instagram_account_data id=%s", account_id)
    client = supabase or get_supabase_client()
    payload = {k: v for k, v in account_row.items() if k in ACCOUNT_DATA_COLUMNS}
    # Do not update id
    payload.pop("id", None)
    resp = client.table("instagram_account_data").update(payload).eq("id", account_id).execute()
    if not resp.data or len(resp.data) == 0:
        logger.error("instagram_account_data update returned no row id=%s", account_id)
        raise RuntimeError("instagram_account_data update returned no row")
    row = resp.data[0]
    logger.info("Updated instagram_account_data id=%s", account_id)
    return row


def upload_account_data(account_row: dict[str, Any], *, supabase: Client | None = None) -> dict[str, Any]:
    """Insert one row into public.instagram_account_data. Returns inserted row (including id)."""
    logger.info("Uploading instagram_account_data row platform_user_id=%s", account_row.get("platform_user_id"))
    client = supabase or get_supabase_client()
    payload = {k: v for k, v in account_row.items() if k in ACCOUNT_DATA_COLUMNS}
    resp = client.table("instagram_account_data").insert(payload).execute()
    if not resp.data or len(resp.data) == 0:
        logger.error("instagram_account_data insert returned no row")
        raise RuntimeError("instagram_account_data insert returned no row")
    row = resp.data[0]
    logger.info("Inserted instagram_account_data id=%s", row.get("id"))
    return row


POST_UNIQUE_CONFLICT_COLUMNS = "post_id,platform_user_id"


def upload_posts(
    posts: list[dict[str, Any]],
    account_data_id: str,
    *,
    supabase: Client | None = None,
) -> list[dict[str, Any]]:
    """Upsert rows into public.instagram_posts (insert or update on post_id+platform_user_id conflict)."""
    if not posts:
        logger.debug("upload_posts skipped: empty posts list")
        return []
    logger.info("Uploading instagram_posts account_data_id=%s count=%s", account_data_id, len(posts))
    client = supabase or get_supabase_client()
    rows = []
    for p in posts:
        row = {k: v for k, v in p.items() if k in POST_COLUMNS}
        row["account_data_id"] = account_data_id
        rows.append(row)
    resp = (
        client.table("instagram_posts")
        .upsert(rows, on_conflict=POST_UNIQUE_CONFLICT_COLUMNS)
        .execute()
    )
    result = list(resp.data) if resp.data else []
    logger.info("Upserted instagram_posts account_data_id=%s rows=%s", account_data_id, len(result))
    return result


def upload_all(
    account_row: dict[str, Any],
    posts: list[dict[str, Any]],
    *,
    supabase: Client | None = None,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Insert account_data then posts. Returns (inserted_account_row, inserted_posts)."""
    logger.info("upload_all started posts_count=%s", len(posts))
    client = supabase or get_supabase_client()
    inserted_account = upload_account_data(account_row, supabase=client)
    account_id = inserted_account["id"]
    inserted_posts = upload_posts(posts, account_id, supabase=client)
    logger.info("upload_all completed account_id=%s posts_inserted=%s", account_id, len(inserted_posts))
    return inserted_account, inserted_posts


def get_social_account_platform_user_id(
    username: str,
    *,
    platform: str = "instagram",
    supabase: Client | None = None,
) -> str | None:
    """
    Return platform_user_id from social_accounts if a row exists for this username
    with platform_user_id set. Returns None if no such row or platform_user_id is null.
    """
    if not username:
        return None
    client = supabase or get_supabase_client()
    norm_username = username.strip().lower()
    resp = (
        client.table("social_accounts")
        .select("platform_user_id")
        .eq("platform", platform)
        .ilike("username", norm_username)
        .not_.is_("platform_user_id", "null")
        .limit(1)
        .execute()
    )
    if resp.data and len(resp.data) > 0:
        pid = resp.data[0].get("platform_user_id")
        return str(pid) if pid is not None else None
    return None


NOT_FOUND_PLATFORM_USER_ID = "404_NOT_FOUND"


def update_social_accounts_not_found(
    username: str,
    *,
    platform: str = "instagram",
    supabase: Client | None = None,
) -> int:
    """
    Set platform_user_id to 404_NOT_FOUND for social_accounts rows matching username (and platform).
    Use when the account does not exist so the UI/DB can show status. Returns number of rows updated.
    """
    if not username:
        return 0
    client = supabase or get_supabase_client()
    norm_username = username.strip().lower()
    resp = (
        client.table("social_accounts")
        .update({"platform_user_id": NOT_FOUND_PLATFORM_USER_ID})
        .eq("platform", platform)
        .ilike("username", norm_username)
        .execute()
    )
    count = len(resp.data) if resp.data else 0
    if count:
        logger.info(
            "Updated social_accounts not_found username=%s platform=%s count=%s",
            norm_username,
            platform,
            count,
        )
    return count


def update_social_accounts_platform_user_id(
    username: str,
    platform_user_id: str,
    *,
    supabase: Client | None = None,
) -> int:
    """
    Update social_accounts rows where username matches and platform_user_id is null.
    Sets platform_user_id for matching rows (platform='instagram').
    Returns number of rows updated.
    """
    if not username or not platform_user_id:
        return 0
    client = supabase or get_supabase_client()
    norm_username = username.strip().lower()
    resp = (
        client.table("social_accounts")
        .update({"platform_user_id": platform_user_id})
        .eq("platform", "instagram")
        .is_("platform_user_id", "null")
        .ilike("username", norm_username)
        .execute()
    )
    count = len(resp.data) if resp.data else 0
    if count:
        logger.info(
            "Updated social_accounts platform_user_id username=%s platform_user_id=%s count=%s",
            norm_username,
            platform_user_id,
            count,
        )
    return count


def update_social_accounts_username_by_platform_user_id(
    platform_user_id: str,
    new_username: str,
    *,
    platform: str = "instagram",
    supabase: Client | None = None,
) -> int:
    """
    Update username to new_username for all social_accounts rows with this platform_user_id.
    Use when the platform account's username changed (e.g. after daily update retry by profile id).
    Multiple rows can share the same platform_user_id (multiple users track the same account).
    Returns number of rows updated.
    """
    if not platform_user_id or not new_username:
        return 0
    client = supabase or get_supabase_client()
    norm_username = new_username.strip()
    resp = (
        client.table("social_accounts")
        .update({"username": norm_username})
        .eq("platform", platform)
        .eq("platform_user_id", platform_user_id)
        .execute()
    )
    count = len(resp.data) if resp.data else 0
    if count:
        logger.info(
            "Updated social_accounts username by platform_user_id platform_user_id=%s new_username=%s count=%s",
            platform_user_id,
            norm_username,
            count,
        )
    return count
