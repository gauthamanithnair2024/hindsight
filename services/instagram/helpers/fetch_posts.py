"""
Instagram Scraper API - fetch user posts via RapidAPI.

Uses instagram-scraper21.p.rapidapi.com /api/v1/full-posts.
Returns full post objects including comment_count, like_count, view_count.
Paginates using data.next_cursor when present.

Environment: RAPIDAPI_KEY (required), ACCOUNT_DATA_ID (optional). Load .env via python-dotenv.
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


class InstagramPostsFetcher:
    """
    Fetches a user's Instagram posts via RapidAPI full-posts endpoint and maps them
    to cleaned rows matching public.instagram_posts schema.
    """

    BASE_URL = "https://instagram-scraper21.p.rapidapi.com/api/v1/full-posts"

    def __init__(
        self,
        account_data_id: str | None = None,
        api_key: str | None = None,
    ):
        self.account_data_id = account_data_id or os.environ.get("ACCOUNT_DATA_ID")
        self._api_key = api_key or os.environ.get("RAPIDAPI_KEY")
        if not self._api_key:
            logger.error("RAPIDAPI_KEY is required but not set")
            raise ValueError("RAPIDAPI_KEY is required. Set it in .env or pass api_key=.")
        self._headers = {
            "x-rapidapi-key": self._api_key,
            "x-rapidapi-host": "instagram-scraper21.p.rapidapi.com",
        }

    def _caption_text(self, post: dict) -> str | None:
        """Extract caption string; full-posts returns caption as object with 'text'."""
        cap = post.get("caption")
        if cap is None:
            return None
        if isinstance(cap, dict):
            text = cap.get("text") or ""
        else:
            text = str(cap)
        return text.strip() or None

    def _platform_user_id_from_post(self, post: dict, fallback: str) -> str:
        """Extract numeric platform_user_id from post user/owner; fallback to username if missing."""
        for key in ("user", "owner"):
            obj = post.get(key)
            if isinstance(obj, dict):
                pid = obj.get("pk") or obj.get("id")
                if pid is not None:
                    return str(pid)
        return fallback

    def _post_to_row(self, post: dict, fallback_platform_user_id: str) -> dict:
        """Map one raw API post object (full-posts shape) to a row for public.instagram_posts."""
        platform_user_id = self._platform_user_id_from_post(post, fallback_platform_user_id)
        post_id = post.get("id") or ""
        shortcode = post.get("code")
        taken_at = post.get("taken_at")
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

        likes = int(post.get("like_count") or 0)
        comments = int(
            post.get("comment_count")
            or post.get("comments_count")
            or post.get("num_comments")
            or 0
        )
        views = int(post.get("view_count") or post.get("play_count") or 0)
        engagement = (likes + comments) if (likes or comments) else 0

        product_type = (post.get("product_type") or "").lower()
        video_versions = post.get("video_versions") or []
        is_video_post = bool(video_versions) or product_type in ("clips", "reel", "reels")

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
            "is_video_post": is_video_post,
            "url": post.get("link"),
            "caption": self._caption_text(post),
            "day": day,
            "month": month,
            "year": year,
            "hour": hour,
            "weekday": weekday,
        }

    def fetch(self, username: str, max_pages: int | None = None) -> list[dict]:
        """Fetch posts (paginated). Returns raw API post objects (full-posts shape).
        If max_pages is set (e.g. 1), stop after that many pages."""
        logger.info("Fetching posts for username=%s max_pages=%s", username, max_pages)
        all_posts = []
        cursor = None
        page = 0

        while True:
            page += 1
            if max_pages is not None and page > max_pages:
                break
            params = {"username": username, "limit": "20"}
            if cursor:
                params["cursor"] = cursor

            wait_for_rate_limit()
            response = requests.get(self.BASE_URL, headers=self._headers, params=params)
            if response.status_code == 404:
                raise ValueError("404_NOT_FOUND")
            response.raise_for_status()
            data = response.json()

            payload = data.get("data") or {}
            posts = payload.get("posts") or []
            next_cursor = payload.get("next_cursor")

            all_posts.extend(posts)
            logger.debug("Posts page=%s batch=%s total=%s", page, len(posts), len(all_posts))

            if not next_cursor:
                break
            cursor = next_cursor

        logger.info("Fetched posts username=%s total=%s pages=%s", username, len(all_posts), page)
        return all_posts

    def to_cleaned_rows(self, raw_posts: list[dict], username: str) -> list[dict]:
        """Convert raw API posts to cleaned rows for public.instagram_posts."""
        return [self._post_to_row(p, username) for p in raw_posts]

    def fetch_cleaned(self, username: str, max_pages: int | None = None) -> list[dict]:
        """Fetch posts for username and return cleaned rows. max_pages=1 for first page only."""
        raw_posts = self.fetch(username, max_pages=max_pages)
        rows = self.to_cleaned_rows(raw_posts, username)
        logger.info("Cleaned posts username=%s rows=%s", username, len(rows))
        return rows


# import json
# if __name__ == "__main__":
#     fetcher = InstagramPostsFetcher()
#     posts = fetcher.fetch_cleaned("scalewith.abhishek")
#     print(posts)
#     with open("cleaned_posts.json", "w") as f:
#         json.dump(posts, f, indent=2)