"""
Orchestrator: fetch posts and reels for a username, then combine into a single list.

- Calls InstagramPostsFetcher and InstagramReelsFetcher for the given username.
- Merges reel view_count into matching posts (by shortcode).
- Appends reels that have no matching post.
Returns one list of rows with the same shape as instagram_posts.
"""
from __future__ import annotations

import logging

from dotenv import load_dotenv

from helpers.fetch_posts import InstagramPostsFetcher
from helpers.fetch_reels import InstagramReelsFetcher
from helpers.instagram_summary import fetch_profile_info

load_dotenv()

logger = logging.getLogger(__name__)


def combine_posts_and_reels(
    posts: list[dict],
    reels: list[dict],
    account_platform_user_id: str | None = None,
) -> list[dict]:
    """
    Merge reel view_count into matching posts (by shortcode) and append reel-only rows.
    Returns combined list (posts first, then appended reels).
    """
    logger.debug("Combining posts=%s reels=%s", len(posts), len(reels))
    reel_views = {}
    reel_by_shortcode = {}
    for r in reels:
        sc = r.get("shortcode")
        if sc is not None:
            reel_views[sc] = r["views"]
            reel_by_shortcode[sc] = r

    post_shortcodes = {p.get("shortcode") for p in posts if p.get("shortcode") is not None}

    for post in posts:
        sc = post.get("shortcode")
        if sc in reel_views:
            post["views"] = reel_views[sc]

    appended = [reel_by_shortcode[sc] for sc in reel_by_shortcode if sc not in post_shortcodes]
    combined = posts + appended

    # Normalize platform_user_id: use account owner's ID (profile pk) when provided; else derive from first numeric row
    canonical_id = account_platform_user_id
    if not canonical_id or not str(canonical_id).isdigit():
        for row in combined:
            pid = row.get("platform_user_id")
            if pid and str(pid).isdigit():
                canonical_id = str(pid)
                break
    if canonical_id:
        for row in combined:
            row["platform_user_id"] = canonical_id

    if appended:
        logger.info("Appended reel-only rows count=%s shortcodes=%s",
                     len(appended), [r.get("shortcode") for r in appended[:5]])
    return combined


def fetch_and_combine(
    username: str,
    max_pages: int | None = None,
) -> list[dict]:
    """
    Fetch posts and reels for username, merge reel views into posts, append reel-only rows.
    Uses the account owner's profile pk as the canonical platform_user_id for all rows.
    Returns combined list of cleaned rows (same shape as instagram_posts).
    If max_pages is set (e.g. 1), only the first page of posts and reels is fetched (fast temp ingest).
    """
    logger.info("fetch_and_combine started username=%s max_pages=%s", username, max_pages)
    profile_data = fetch_profile_info(username)
    account_platform_user_id = None
    if profile_data:
        pk = profile_data.get("pk") or profile_data.get("id")
        account_platform_user_id = str(pk) if pk is not None else None

    posts_fetcher = InstagramPostsFetcher()
    reels_fetcher = InstagramReelsFetcher()

    posts = posts_fetcher.fetch_cleaned(username, max_pages=max_pages)
    reels = reels_fetcher.fetch_cleaned(username, max_pages=max_pages)

    combined = combine_posts_and_reels(
        posts, reels, account_platform_user_id=account_platform_user_id
    )
    reel_only = len(combined) - len(posts)
    logger.info("fetch_and_combine completed username=%s posts=%s reel_only=%s total=%s",
                username, len(posts), reel_only, len(combined))
    return combined
