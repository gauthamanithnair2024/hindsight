"""
Instagram Scraper API - fetch reels via RapidAPI.

Uses instagram-scraper21.p.rapidapi.com /api/v1/reels.
Returns cleaned rows (same shape as instagram_posts).

Environment: RAPIDAPI_KEY (required), ACCOUNT_DATA_ID, REELS_LIMIT (optional). Load .env.
"""
import logging
import os
from datetime import datetime, timezone

import requests
from dotenv import load_dotenv

from .rate_limit import wait_for_rate_limit

load_dotenv()

logger = logging.getLogger(__name__)

WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")


class InstagramReelsFetcher:
    """
    Fetches a user's Instagram reels via RapidAPI and maps them to cleaned rows
    with the same schema as instagram_posts.
    """

    BASE_URL = "https://instagram-scraper21.p.rapidapi.com/api/v1/reels"

    def __init__(
        self,
        limit: int = 20,
        account_data_id: str | None = None,
        api_key: str | None = None,
    ):
        self.limit = int(os.environ.get("REELS_LIMIT", str(limit)))
        self.account_data_id = account_data_id or os.environ.get("ACCOUNT_DATA_ID")
        self._api_key = api_key or os.environ.get("RAPIDAPI_KEY")
        if not self._api_key:
            logger.error("RAPIDAPI_KEY is required but not set")
            raise ValueError("RAPIDAPI_KEY is required. Set it in .env or pass api_key=.")
        self._headers = {
            "x-rapidapi-key": self._api_key,
            "x-rapidapi-host": "instagram-scraper21.p.rapidapi.com",
        }

    def _platform_user_id_from_reel(self, reel: dict, fallback: str) -> str:
        """Extract numeric platform_user_id from reel user/owner; fallback if missing."""
        for key in ("user", "owner"):
            obj = reel.get(key)
            if isinstance(obj, dict):
                pid = obj.get("pk") or obj.get("id")
                if pid is not None:
                    return str(pid)
        return fallback

    def _reel_to_row(self, reel: dict, fallback_platform_user_id: str) -> dict:
        """Map one raw API reel object to a row (same shape as instagram_posts)."""
        platform_user_id = self._platform_user_id_from_reel(reel, fallback_platform_user_id)
        post_id = reel.get("id") or ""
        shortcode = reel.get("code")
        taken_at = reel.get("taken_at")
        if taken_at is not None:
            dt = datetime.fromtimestamp(taken_at, tz=timezone.utc)
            created_time = dt.isoformat()
            day = dt.day
            month = dt.month
            year = dt.year
            hour = dt.hour
            weekday = WEEKDAYS[dt.weekday()]
        else:
            created_time = None
            day = None
            month = None
            year = None
            hour = None
            weekday = None

        likes = int(reel.get("like_count") or 0)
        comments = int(reel.get("comment_count") or 0)
        views = int(reel.get("view_count") or reel.get("play_count") or 0)
        engagement = (likes + comments) if (likes or comments) else 0

        return {
            "account_data_id": self.account_data_id,
            "platform_user_id": platform_user_id,
            "post_id": post_id,
            "shortcode": shortcode,
            "created_time": created_time,
            "likes": likes,
            "comments": comments,
            "views": views,
            "engagement": engagement,
            "is_video_post": True,
            "url": reel.get("link"),
            "caption": (reel.get("caption") or "").strip() or None,
            "day": day,
            "month": month,
            "year": year,
            "hour": hour,
            "weekday": weekday,
        }

    def _raise_for_error(self, response: requests.Response) -> None:
        """Raise ValueError('404_NOT_FOUND') for 404, else SystemExit with API error message."""
        if response.status_code == 200:
            return
        if response.status_code == 404:
            raise ValueError("404_NOT_FOUND")
        msg = "API returned %d %s" % (response.status_code, response.reason)
        try:
            body = response.json()
            if isinstance(body, dict) and ("message" in body or "error" in body):
                msg += ": %s" % (body.get("message") or body.get("error") or body)
            else:
                msg += "\n%s" % response.text[:500]
        except Exception:
            msg += "\n%s" % (response.text[:500] or response.reason)
        logger.error("Reels API error: %s", msg)
        raise SystemExit(
            msg + "\n\nCheck: RAPIDAPI_KEY, subscription to this API, and rate limits."
        )

    def fetch(self, id_or_username: str, max_pages: int | None = None) -> list[dict]:
        """Fetch reels (paginated). Returns raw API reel objects. max_pages=1 for first page only."""
        logger.info("Fetching reels for id_or_username=%s max_pages=%s", id_or_username, max_pages)
        all_reels = []
        cursor = None
        page = 0

        while True:
            page += 1
            if max_pages is not None and page > max_pages:
                break
            params = {
                "id_or_username": id_or_username,
                "limit": self.limit,
            }
            if cursor:
                params["cursor"] = cursor

            wait_for_rate_limit()
            response = requests.get(self.BASE_URL, headers=self._headers, params=params)
            self._raise_for_error(response)
            data = response.json()

            payload = data.get("data") or {}
            posts = payload.get("posts") or []
            next_cursor = payload.get("next_cursor")

            all_reels.extend(posts)
            logger.debug("Reels page=%s batch=%s total=%s cursor=%s next_cursor=%s",
                         page, len(posts), len(all_reels), cursor, next_cursor)

            if not next_cursor:
                break
            cursor = next_cursor

        logger.info("Fetched reels id_or_username=%s total=%s pages=%s",
                    id_or_username, len(all_reels), page)
        return all_reels

    def to_cleaned_rows(self, raw_reels: list[dict], id_or_username: str) -> list[dict]:
        """Convert raw API reels to cleaned rows (same shape as instagram_posts)."""
        return [self._reel_to_row(r, id_or_username) for r in raw_reels]

    def fetch_cleaned(self, id_or_username: str, max_pages: int | None = None) -> list[dict]:
        """Fetch reels for id_or_username and return cleaned rows. max_pages=1 for first page only."""
        raw_reels = self.fetch(id_or_username, max_pages=max_pages)
        rows = self.to_cleaned_rows(raw_reels, id_or_username)
        logger.info("Cleaned reels id_or_username=%s rows=%s", id_or_username, len(rows))
        return rows
