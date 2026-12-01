"""TikTok posts client for Supabase tiktok_posts table."""
import logging
import os
from datetime import datetime
from typing import Any, Dict, List, Optional

from supabase import Client, create_client


def _parse_upload_date(upload_date_str: Optional[str]) -> Optional[datetime]:
    """Parse upload date string to datetime. Returns None on parse failure."""
    if not upload_date_str:
        return None
    try:
        return datetime.strptime(upload_date_str, "%Y-%m-%d %H:%M:%S")
    except (ValueError, TypeError):
        return None


class TikTokPostsClient:
    """Manage TikTok posts in the tiktok_posts table."""

    def __init__(self, supabase_url: Optional[str] = None, supabase_key: Optional[str] = None):
        self.logger = logging.getLogger(f"{__name__}.TikTokPostsClient")
        self.supabase_url = supabase_url or os.getenv("SUPABASE_URL")
        self.supabase_key = supabase_key or os.getenv("SUPABASE_KEY")

        if not self.supabase_url or not self.supabase_key:
            self.logger.error("Supabase URL and key are required")
            raise ValueError(
                "Supabase URL and key are required. Set SUPABASE_URL and SUPABASE_KEY env vars or pass them as parameters."
            )

        try:
            self.supabase: Client = create_client(self.supabase_url, self.supabase_key)
            self.logger.info("TikTokPostsClient initialized successfully")
        except Exception as e:
            self.logger.error(f"Failed to initialize TikTokPostsClient: {e}")
            raise

    def upsert_posts(
        self,
        posts_data: List[Dict[str, Any]],
        account_data_id: str,
        platform_user_id: str,
    ) -> Dict[str, Any]:
        if not posts_data:
            self.logger.warning("No posts data to upsert")
            return {"status": "skipped", "message": "No posts data"}

        self.logger.info(f"Upserting {len(posts_data)} posts for platform_user_id: {platform_user_id}")

        try:
            posts_to_upsert = []

            for post in posts_data:
                video_info = post.get("video_info", {})
                engagement = post.get("engagement", {})
                video_details = post.get("video_details", {})

                upload_date = None
                day = None
                month = None
                year = None
                hour = None
                weekday = None

                dt = _parse_upload_date(video_info.get("upload_date"))
                if dt:
                    upload_date = dt.isoformat()
                    day = dt.day
                    month = dt.month
                    year = dt.year
                    hour = dt.hour
                    weekday = dt.strftime("%A")

                engagement_value = engagement.get("engagement_rate", 0)

                post_record = {
                    "account_data_id": account_data_id,
                    "platform_user_id": platform_user_id,
                    "post_id": video_info.get("video_id", ""),
                    "created_time": upload_date,
                    "views": engagement.get("views", 0),
                    "likes": engagement.get("likes", 0),
                    "comments": engagement.get("comments", 0),
                    "shares": engagement.get("shares", 0),
                    "engagement": engagement_value,
                    "duration_seconds": video_details.get("duration_seconds", 0),
                    "url": video_info.get("post_url", ""),
                    "description": video_info.get("description", ""),
                    "day": day,
                    "month": month,
                    "year": year,
                    "hour": hour,
                    "weekday": weekday,
                }

                posts_to_upsert.append(post_record)

            result = self.supabase.table("tiktok_posts").upsert(
                posts_to_upsert,
                on_conflict="account_data_id,post_id",
            ).execute()

            self.logger.info(f"Successfully upserted {len(posts_to_upsert)} posts")
            return {"status": "success", "upserted_count": len(posts_to_upsert)}

        except Exception as e:
            self.logger.error(f"Failed to upsert posts: {e}")
            return {"status": "error", "error": str(e)}
