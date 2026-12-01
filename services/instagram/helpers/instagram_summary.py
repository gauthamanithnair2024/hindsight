"""
Build a row for public.instagram_account_data from the combined post/reel result.

- Computes aggregates and JSONB fields from posts.
- Optionally merges profile data from /api/v1/info.
"""
from __future__ import annotations

import logging
import os
from collections import defaultdict
from typing import Any

import requests
from dotenv import load_dotenv

from .rate_limit import wait_for_rate_limit

load_dotenv()

logger = logging.getLogger(__name__)

INFO_URL = "https://instagram-scraper21.p.rapidapi.com/api/v1/info"


def fetch_profile_info(id_or_username: str, api_key: str | None = None) -> dict | None:
    """
    Fetch profile (user) data from RapidAPI Instagram Scraper /api/v1/info.
    Returns data["data"]["user"] or None on error / non-200 / missing RAPIDAPI_KEY.
    """
    logger.debug("Fetching profile id_or_username=%s", id_or_username)
    key = api_key or os.environ.get("RAPIDAPI_KEY")
    if not key:
        logger.warning("fetch_profile_info skipped: RAPIDAPI_KEY not set")
        return None
    headers = {
        "x-rapidapi-key": key,
        "x-rapidapi-host": "instagram-scraper21.p.rapidapi.com",
    }
    wait_for_rate_limit()
    resp = requests.get(INFO_URL, headers=headers, params={"id_or_username": id_or_username})
    if resp.status_code != 200:
        logger.warning("Profile API returned status=%s id_or_username=%s", resp.status_code, id_or_username)
        return None
    data = resp.json()
    payload = data.get("data") or {}
    user = payload.get("user")
    if user:
        logger.info("Fetched profile id_or_username=%s username=%s", id_or_username, user.get("username"))
    else:
        logger.warning("Profile API returned no user id_or_username=%s", id_or_username)
    return user


def map_profile_to_row_fields(api_user: dict) -> dict[str, Any]:
    """Map API /api/v1/info user object to instagram_account_data column names."""
    username = (api_user.get("username") or "").strip()
    platform_user_id = api_user.get("pk") or api_user.get("id")
    full_name = (api_user.get("full_name") or "").strip() or None
    biography = (api_user.get("biography") or "").strip() or None
    profile_pic = (api_user.get("profile_pic_url") or "").strip() or None
    external_url = (api_user.get("external_url") or "").strip() or None
    category = (api_user.get("category") or "").strip() or None

    # external_urls: list of URL strings e.g. ["https://linktr.ee/noltefze"]
    external_urls = []
    if external_url:
        external_urls.append(external_url)
    for link in api_user.get("bio_links") or []:
        url = (link.get("url") or link.get("link") or "").strip() if isinstance(link, dict) else None
        if url and url not in external_urls:
            external_urls.append(url)
    external_urls = external_urls if external_urls else None

    return {
        "profile_picture_url": profile_pic,
        "username": username.lower() if username else None,
        "platform_user_id": str(platform_user_id) if platform_user_id is not None else None,
        "full_name": full_name,
        "biography": biography,
        "followers_count": api_user.get("follower_count"),
        "following_count": api_user.get("following_count"),
        "posts_count": api_user.get("media_count"),
        "is_private": api_user.get("is_private"),
        "is_verified": api_user.get("is_verified"),
        "is_business_account": api_user.get("is_business"),
        "business_category": category if category else None,
        "external_urls": external_urls,
    }


def build_account_data_row(
    posts: list[dict],
    origin: str = "rapid_api_full_scrape",
    profile_data: dict | None = None,
) -> dict[str, Any]:
    """
    Build a single dict suitable for inserting into public.instagram_account_data.
    posts: combined list of cleaned post/reel rows from orchestrator.
    profile_data: optional user dict from /api/v1/info.
    """
    if not posts:
        logger.info("build_account_data_row: empty posts list, returning empty row")
        row = _empty_row(origin)
        if profile_data:
            row.update(map_profile_to_row_fields(profile_data))
        return row

    platform_user_id = posts[0].get("platform_user_id")
    logger.debug("Building account_data_row posts=%s origin=%s has_profile=%s",
                 len(posts), origin, profile_data is not None)
    username = (platform_user_id or "").strip().lower() or None

    total_posts = len(posts)
    total_likes = sum(p.get("likes") or 0 for p in posts)
    total_comments = sum((p.get("comments") or p.get("comment_count") or 0) for p in posts)
    total_views = sum(p.get("views") or 0 for p in posts)
    video_posts = sum(1 for p in posts if p.get("is_video_post"))
    image_posts = total_posts - video_posts

    # Canonical formula (used everywhere):
    #   avg_likes = total_likes / total_posts
    #   avg_comments = total_comments / total_posts
    #   engagement_rate = ((avg_likes + avg_comments) / followers_count) * 100
    avg_likes = (total_likes / total_posts) if total_posts else None
    avg_comments = (total_comments / total_posts) if total_posts else None
    avg_views = (total_views / total_posts) if total_posts else None
    followers_count = profile_data.get("follower_count") if profile_data else None
    if total_posts and followers_count is not None and followers_count > 0 and avg_likes is not None and avg_comments is not None:
        engagement_rate = ((avg_likes + avg_comments) / followers_count) * 100
    else:
        engagement_rate = None

    posts_with_time = [p for p in posts if p.get("year") is not None and p.get("month") is not None]
    posts_with_hour = [p for p in posts_with_time if p.get("hour") is not None]
    posts_with_weekday = [p for p in posts_with_time if p.get("weekday")]

    by_month: dict[str, int] = defaultdict(int)
    for p in posts_with_time:
        key = "%04d-%02d" % (p["year"], p["month"])
        by_month[key] += 1
    posts_by_month = dict(sorted(by_month.items()))

    by_hour: dict[int, int] = defaultdict(int)
    for p in posts_with_hour:
        by_hour[p["hour"]] += 1
    hourly_performance = {str(h): by_hour.get(h, 0) for h in range(24)}

    by_weekday: dict[str, int] = defaultdict(int)
    for p in posts_with_weekday:
        by_weekday[p["weekday"]] += 1
    weekdays = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
    day_performance = {d: by_weekday.get(d, 0) for d in weekdays}

    hour_weekday_count: dict[tuple[int, str], int] = defaultdict(int)
    for p in posts_with_hour:
        if p.get("weekday"):
            hour_weekday_count[(p["hour"], p["weekday"])] += 1
    best_posting_times = [
        {"hour": h, "weekday": w, "post_count": c}
        for (h, w), c in sorted(hour_weekday_count.items(), key=lambda x: -x[1])
    ][:20]

    # top_posts: list of dicts with id, day, url, hour, year, likes, month, views, weekday, comments, shortcode, created_at, engagement, is_video_post
    with_engagement = [
        {
            "id": p.get("post_id"),
            "day": p.get("day"),
            "url": p.get("url"),
            "hour": p.get("hour"),
            "year": p.get("year"),
            "likes": p.get("likes"),
            "month": p.get("month"),
            "views": p.get("views") or 0,
            "weekday": p.get("weekday"),
            "comments": p.get("comments") or 0,
            "shortcode": p.get("shortcode"),
            "created_at": p.get("created_time"),
            "engagement": p.get("engagement") or 0,
            "is_video_post": p.get("is_video_post") or False,
        }
        for p in posts
    ]
    top_posts = sorted(
        with_engagement,
        key=lambda x: (x.get("engagement") or 0) + (x.get("views") or 0),
        reverse=True,
    )[:20]

    row: dict[str, Any] = {
        "origin": origin,
        "username": username,
        "platform_user_id": platform_user_id,
        "profile_picture_url": None,
        "full_name": None,
        "biography": None,
        "followers_count": None,
        "following_count": None,
        "posts_count": total_posts,
        "is_private": None,
        "is_verified": None,
        "is_business_account": None,
        "business_category": None,
        "external_urls": None,
        "total_posts": total_posts,
        "total_likes": total_likes,
        "total_comments": total_comments,
        "total_views": total_views,
        "video_posts": video_posts,
        "image_posts": image_posts,
        "avg_likes": avg_likes,
        "avg_comments": avg_comments,
        "avg_views": avg_views,
        "engagement_rate": engagement_rate,
        "posts_by_month": posts_by_month,
        "hourly_performance": hourly_performance,
        "day_performance": day_performance,
        "best_posting_times": best_posting_times,
        "growth_analysis": None,
        "audience_insights": None,
        "top_posts": top_posts,
        "ai_summary": None,
        "inactive": False,
        "incomplete": None,
        "BANNED": None,
        "new_posts_number": None,
    }
    if profile_data:
        profile_fields = map_profile_to_row_fields(profile_data)
        for k, v in profile_fields.items():
            if v is not None:
                row[k] = v
    logger.info("build_account_data_row completed platform_user_id=%s total_posts=%s total_likes=%s total_views=%s",
                platform_user_id, row["total_posts"], row["total_likes"], row["total_views"])
    return row


def _empty_row(origin: str) -> dict[str, Any]:
    """Return a row of nulls/zeros for empty post list."""
    return {
        "origin": origin,
        "username": None,
        "platform_user_id": None,
        "profile_picture_url": None,
        "full_name": None,
        "biography": None,
        "followers_count": None,
        "following_count": None,
        "posts_count": 0,
        "is_private": None,
        "is_verified": None,
        "is_business_account": None,
        "business_category": None,
        "external_urls": None,
        "total_posts": 0,
        "total_likes": 0,
        "total_comments": 0,
        "total_views": 0,
        "video_posts": 0,
        "image_posts": 0,
        "avg_likes": None,
        "avg_comments": None,
        "avg_views": None,
        "engagement_rate": None,
        "posts_by_month": {},
        "hourly_performance": {str(h): 0 for h in range(24)},
        "day_performance": {d: 0 for d in ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")},
        "best_posting_times": [],
        "growth_analysis": None,
        "audience_insights": None,
        "top_posts": [],
        "ai_summary": None,
        "inactive": False,
        "incomplete": None,
        "BANNED": None,
        "new_posts_number": None,
    }


def build_account_data_row_json_serializable(posts: list[dict], origin: str = "rapid_api_full_scrape") -> dict[str, Any]:
    """Alias for build_account_data_row (row is JSON-serializable as-is)."""
    return build_account_data_row(posts, origin)
