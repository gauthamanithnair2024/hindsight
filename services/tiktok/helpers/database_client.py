"""TikTok database client for Supabase tiktok_account_data and related operations."""
import logging
import io
import os
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import requests
from supabase import Client, create_client
from urllib.parse import urlparse

from .posts_client import TikTokPostsClient

try:
    from PIL import Image  # type: ignore
except Exception:  # Pillow is optional at runtime
    Image = None  # type: ignore

try:
    import pillow_heif  # type: ignore

    pillow_heif.register_heif_opener()
except Exception:
    pillow_heif = None  # type: ignore


def _parse_upload_date(upload_date_str: Optional[str]) -> Optional[datetime]:
    """Parse upload date string to datetime. Returns None on parse failure."""
    if not upload_date_str:
        return None
    try:
        return datetime.strptime(upload_date_str, "%Y-%m-%d %H:%M:%S")
    except (ValueError, TypeError):
        return None


class TikTokDatabaseClient:
    """
    A class for managing TikTok data in Supabase database.
    """

    def __init__(self, supabase_url: Optional[str] = None, supabase_key: Optional[str] = None):
        self.logger = logging.getLogger(f"{__name__}.TikTokDatabaseClient")
        self.supabase_url = supabase_url or os.getenv("SUPABASE_URL")
        self.supabase_key = supabase_key or os.getenv("SUPABASE_KEY")

        if not self.supabase_url or not self.supabase_key:
            self.logger.error("Supabase URL and key are required")
            raise ValueError(
                "Supabase URL and key are required. Set SUPABASE_URL and SUPABASE_KEY env vars or pass them as parameters."
            )

        try:
            self.supabase: Client = create_client(self.supabase_url, self.supabase_key)
            self.logger.info("Supabase client initialized successfully")
        except Exception as e:
            self.logger.error(f"Failed to initialize Supabase client: {e}")
            raise

    def upload_account_data(
        self,
        username: str,
        transformed_data: List[Dict[str, Any]],
        raw_data: List[Dict[str, Any]],
        total_posts: int = None,
    ) -> Dict[str, Any]:
        self.logger.info(f"Starting upload for username: {username}")

        channel_info = {}

        if transformed_data and len(transformed_data) > 0:
            channel_info = transformed_data[0].get("channel", {})
            self.logger.debug(f"Channel info from transformed_data: {list(channel_info.keys()) if channel_info else 'EMPTY'}")
        elif raw_data and len(raw_data) > 0:
            first_item = raw_data[0]
            if "channel" in first_item:
                channel_data = first_item["channel"]
                self.logger.debug(f"Channel data keys from raw_data: {list(channel_data.keys()) if channel_data else 'EMPTY'}")
                avatar_url = (
                    channel_data.get("avatar", "")
                    or channel_data.get("avatarLarger", "")
                    or channel_data.get("avatarMedium", "")
                    or channel_data.get("avatar_url", "")
                    or ""
                )
                self.logger.debug(f"Extracted avatar_url: {avatar_url if avatar_url else 'NOT FOUND'}")
                channel_info = {
                    "name": channel_data.get("name", ""),
                    "username": channel_data.get("username", ""),
                    "bio": "",
                    "channel_id": channel_data.get("id", ""),
                    "url": channel_data.get("url", ""),
                    "avatar_url": avatar_url,
                    "avatar": avatar_url,
                    "verified": channel_data.get("verified", False),
                    "followers": channel_data.get("followers", 0),
                    "following": channel_data.get("following", 0),
                    "total_videos": channel_data.get("videos", 0),
                }
            else:
                self.logger.warning(f"No channel info found in raw_data for @{username}")
                channel_info = {
                    "name": username,
                    "username": username,
                    "bio": "",
                    "channel_id": f"tiktok_{username}",
                    "url": f"https://www.tiktok.com/@{username}",
                    "avatar_url": "",
                    "verified": False,
                    "followers": 0,
                    "following": 0,
                    "total_videos": 0,
                }
        else:
            self.logger.warning(f"No data available for @{username}, creating minimal account record")
            channel_info = {
                "name": username,
                "username": username,
                "bio": "",
                "channel_id": f"tiktok_{username}",
                "url": f"https://www.tiktok.com/@{username}",
                "avatar_url": "",
                "verified": False,
                "followers": 0,
                "following": 0,
                "total_videos": 0,
            }

        original_profile_pic_url = (
            channel_info.get("avatar_url", "")
            or channel_info.get("avatar", "")
            or channel_info.get("avatarLarger", "")
            or channel_info.get("avatarMedium", "")
            or ""
        )

        self.logger.info(f"Processing profile picture for @{username}")
        self.logger.info(f"Avatar URL from channel_info: {original_profile_pic_url if original_profile_pic_url else 'NOT FOUND'}")

        uploaded_profile_pic_url = None
        if original_profile_pic_url and original_profile_pic_url.strip():
            uploaded_profile_pic_url = self.download_and_upload_profile_picture(original_profile_pic_url, username)
        else:
            self.logger.warning(f"No avatar URL found in channel info for @{username}")
            if raw_data and len(raw_data) > 0:
                first_item = raw_data[0]
                if "channel" in first_item:
                    channel_data = first_item["channel"]
                    alt_avatar_url = (
                        channel_data.get("avatar", "")
                        or channel_data.get("avatarLarger", "")
                        or channel_data.get("avatarMedium", "")
                        or channel_data.get("avatar_url", "")
                        or ""
                    )
                    if alt_avatar_url and alt_avatar_url.strip():
                        self.logger.info(f"Found alternative avatar URL in raw_data: {alt_avatar_url}")
                        uploaded_profile_pic_url = self.download_and_upload_profile_picture(alt_avatar_url, username)

        # Only use our Supabase public URL so the UI gets a stable, non-expiring image.
        # Do not fall back to TikTok CDN URL (expires and can be blocked by referrer in the app).
        final_profile_pic_url = uploaded_profile_pic_url if uploaded_profile_pic_url else ""
        self.logger.info(f"Final profile picture URL for @{username}: {final_profile_pic_url or 'NONE (upload failed or no source)'}")

        aggregated_metrics = self._calculate_aggregated_metrics(transformed_data)
        analyses = self._perform_comprehensive_analysis(transformed_data)

        account_data = {
            "platform_user_id": channel_info.get("channel_id", "") or f"tiktok_{username}",
            "username": username,
            "nickname": channel_info.get("name", "") or username,
            "signature": channel_info.get("bio", ""),
            "profile_picture_url": final_profile_pic_url,
            "avatar_larger": final_profile_pic_url,
            "verified": channel_info.get("verified", False),
            "is_private": False,
            "is_business_account": False,
            "follower_count": channel_info.get("followers", 0),
            "following_count": channel_info.get("following", 0),
            "total_posts": total_posts or channel_info.get("total_videos", len(raw_data)),
            "total_likes": aggregated_metrics["total_likes"],
            "total_comments": aggregated_metrics["total_comments"],
            "total_shares": aggregated_metrics["total_shares"],
            "total_views": aggregated_metrics["total_views"],
            "total_bookmarks": aggregated_metrics["total_bookmarks"],
            "avg_likes": aggregated_metrics["avg_likes"],
            "avg_comments": aggregated_metrics["avg_comments"],
            "avg_views": aggregated_metrics["avg_views"],
            "engagement_rate": aggregated_metrics["avg_engagement_rate"],
            "best_posting_times": analyses["best_posting_times"],
            "day_performance": analyses["day_performance"],
            "hourly_performance": analyses["hourly_performance"],
            "posts_by_month": analyses["posts_by_month"],
            "top_posts": analyses["top_posts"],
            "growth_analysis": analyses["growth_analysis"],
            "audience_insights": analyses["audience_insights"],
            "music_analysis": analyses["music_analysis"],
            "hashtag_analysis": analyses["hashtag_analysis"],
            "video_duration_analysis": analyses["video_duration_analysis"],
            "last_scraped_at": datetime.now(timezone.utc).isoformat(),
            "scraping_status": "completed",
            "scraping_completion_rate": round(
                (len(raw_data) / (total_posts or channel_info.get("total_videos", len(raw_data)))) * 100, 2
            )
            if (total_posts or channel_info.get("total_videos", len(raw_data))) > 0
            else 100.0,
            "posts_fetched": len(transformed_data),
        }

        try:
            self.logger.info(f"Creating new record for @{username}")
            result = self.supabase.table("tiktok_account_data").insert(account_data).execute()
            self.logger.info(f"Successfully created new record for @{username}")

            account_data_id = result.data[0]["id"] if result.data else None
            platform_user_id = channel_info.get("channel_id", "") or f"tiktok_{username}"

            if account_data_id and transformed_data:
                self.logger.info(f"Uploading {len(transformed_data)} posts to tiktok_posts table")
                posts_client = TikTokPostsClient()
                posts_result = posts_client.upsert_posts(transformed_data, account_data_id, platform_user_id)
                if posts_result.get("status") == "success":
                    self.logger.info(f"Successfully uploaded {posts_result.get('upserted_count', 0)} posts")
                else:
                    self.logger.warning(f"Posts upload had issues: {posts_result}")

            social_account_result = self.find_and_update_social_account(username, platform_user_id)
            if social_account_result:
                self.logger.info(f"Updated social account for @{username}")
            else:
                self.logger.warning(f"Could not update social account for @{username}")

            return {"status": "created", "data": result.data[0] if result.data else None}

        except Exception as e:
            self.logger.error(f"Database operation failed for @{username}: {str(e)}")
            return {"error": str(e)}

    def _calculate_aggregated_metrics(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not data:
            return {
                "total_views": 0,
                "total_likes": 0,
                "total_comments": 0,
                "total_shares": 0,
                "total_bookmarks": 0,
                "avg_views": 0,
                "avg_likes": 0,
                "avg_comments": 0,
                "avg_engagement_rate": 0,
            }
        total_videos = len(data)
        total_views = sum(item["engagement"]["views"] for item in data)
        total_likes = sum(item["engagement"]["likes"] for item in data)
        total_comments = sum(item["engagement"]["comments"] for item in data)
        total_shares = sum(item["engagement"]["shares"] for item in data)
        total_bookmarks = sum(item["engagement"]["bookmarks"] for item in data)
        return {
            "total_views": total_views,
            "total_likes": total_likes,
            "total_comments": total_comments,
            "total_shares": total_shares,
            "total_bookmarks": total_bookmarks,
            "avg_views": round(total_views / total_videos, 2) if total_videos > 0 else 0,
            "avg_likes": round(total_likes / total_videos, 2) if total_videos > 0 else 0,
            "avg_comments": round(total_comments / total_videos, 2) if total_videos > 0 else 0,
            "avg_engagement_rate": round(
                sum(item["engagement"]["engagement_rate"] for item in data) / total_videos, 2
            )
            if total_videos > 0
            else 0,
        }

    def _perform_comprehensive_analysis(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not data:
            return {
                "best_posting_times": {},
                "day_performance": {},
                "hourly_performance": {},
                "posts_by_month": {},
                "top_posts": {},
                "growth_analysis": {},
                "audience_insights": {},
                "music_analysis": {},
                "hashtag_analysis": {},
                "video_duration_analysis": {},
            }
        return {
            "best_posting_times": self._analyze_posting_times(data),
            "day_performance": self._analyze_day_performance(data),
            "hourly_performance": self._analyze_hourly_performance(data),
            "posts_by_month": self._analyze_posts_by_month(data),
            "top_posts": self._analyze_top_posts(data),
            "growth_analysis": self._analyze_growth(data),
            "audience_insights": self._analyze_audience_insights(data),
            "music_analysis": self._analyze_music(data),
            "hashtag_analysis": self._analyze_hashtags(data),
            "video_duration_analysis": self._analyze_video_duration(data),
        }

    def _analyze_posting_times(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        hour_counts = {}
        hour_engagement = {}
        for item in data:
            upload_date = item["video_info"]["upload_date"]
            dt = _parse_upload_date(upload_date)
            if dt:
                hour = dt.hour
                hour_counts[hour] = hour_counts.get(hour, 0) + 1
                if hour not in hour_engagement:
                    hour_engagement[hour] = []
                hour_engagement[hour].append(item["engagement"]["engagement_rate"])
        avg_engagement_by_hour = {h: round(sum(rates) / len(rates), 2) for h, rates in hour_engagement.items()}
        best_hours = sorted(avg_engagement_by_hour.items(), key=lambda x: x[1], reverse=True)[:3]
        return {
            "hourly_distribution": hour_counts,
            "avg_engagement_by_hour": avg_engagement_by_hour,
            "best_posting_hours": [h for h, _ in best_hours],
        }

    def _analyze_day_performance(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        day_names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
        day_counts = {}
        day_engagement = {}
        for item in data:
            upload_date = item["video_info"]["upload_date"]
            dt = _parse_upload_date(upload_date)
            if dt:
                day = day_names[dt.weekday()]
                day_counts[day] = day_counts.get(day, 0) + 1
                if day not in day_engagement:
                    day_engagement[day] = []
                day_engagement[day].append(item["engagement"]["engagement_rate"])
        avg_engagement_by_day = {d: round(sum(rates) / len(rates), 2) for d, rates in day_engagement.items()}
        return {"posts_by_day": day_counts, "avg_engagement_by_day": avg_engagement_by_day}

    def _analyze_hourly_performance(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        return self._analyze_posting_times(data)

    def _analyze_posts_by_month(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        month_counts = {}
        month_engagement = {}
        for item in data:
            upload_date = item["video_info"]["upload_date"]
            dt = _parse_upload_date(upload_date)
            if dt:
                month_key = f"{dt.year}-{dt.month:02d}"
                month_counts[month_key] = month_counts.get(month_key, 0) + 1
                if month_key not in month_engagement:
                    month_engagement[month_key] = []
                month_engagement[month_key].append(item["engagement"]["engagement_rate"])
        avg_engagement_by_month = {m: round(sum(rates) / len(rates), 2) for m, rates in month_engagement.items()}
        return {"posts_by_month": month_counts, "avg_engagement_by_month": avg_engagement_by_month}

    def _analyze_top_posts(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        sorted_by_views = sorted(data, key=lambda x: x["engagement"]["views"], reverse=True)[:10]
        sorted_by_engagement = sorted(data, key=lambda x: x["engagement"]["engagement_rate"], reverse=True)[:10]
        return {
            "top_by_views": [
                {
                    "title": item["video_info"]["title"],
                    "views": item["engagement"]["views"],
                    "engagement_rate": item["engagement"]["engagement_rate"],
                    "upload_date": item["video_info"]["upload_date"],
                }
                for item in sorted_by_views
            ],
            "top_by_engagement": [
                {
                    "title": item["video_info"]["title"],
                    "views": item["engagement"]["views"],
                    "engagement_rate": item["engagement"]["engagement_rate"],
                    "upload_date": item["video_info"]["upload_date"],
                }
                for item in sorted_by_engagement
            ],
        }

    def _analyze_growth(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        return {
            "total_videos_analyzed": len(data),
            "avg_views_per_video": round(sum(item["engagement"]["views"] for item in data) / len(data), 2) if data else 0,
            "avg_engagement_rate": round(
                sum(item["engagement"]["engagement_rate"] for item in data) / len(data), 2
            )
            if data
            else 0,
        }

    def _analyze_audience_insights(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        return {
            "avg_video_duration": round(
                sum(item["video_details"]["duration_seconds"] for item in data) / len(data), 2
            )
            if data
            else 0,
            "most_common_video_ratio": self._get_most_common_ratio(data),
            "total_hashtags_used": len(
                set(
                    h
                    for item in data
                    for ht in (item.get("hashtags") or [])
                    for h in [self._normalize_hashtag(ht)]
                    if h
                )
            ),
        }

    def _analyze_music(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        music_counts = {}
        music_engagement = {}
        for item in data:
            song_title = item["song"]["title"]
            if song_title:
                music_counts[song_title] = music_counts.get(song_title, 0) + 1
                if song_title not in music_engagement:
                    music_engagement[song_title] = []
                music_engagement[song_title].append(item["engagement"]["engagement_rate"])
        avg_engagement_by_music = {s: round(sum(rates) / len(rates), 2) for s, rates in music_engagement.items()}
        return {
            "music_usage_counts": music_counts,
            "avg_engagement_by_music": avg_engagement_by_music,
            "most_used_music": sorted(music_counts.items(), key=lambda x: x[1], reverse=True)[:10],
        }

    @staticmethod
    def _normalize_hashtag(hashtag: Any) -> Optional[str]:
        if hashtag is None:
            return None
        if not isinstance(hashtag, str):
            try:
                hashtag = str(hashtag)
            except (TypeError, ValueError):
                return None
        cleaned = hashtag.strip().lower().lstrip("#")
        return cleaned if cleaned else None

    def _analyze_hashtags(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        hashtag_counts = {}
        hashtag_engagement = {}
        for item in data:
            for hashtag in item.get("hashtags") or []:
                clean_hashtag = self._normalize_hashtag(hashtag)
                if not clean_hashtag:
                    continue
                hashtag_counts[clean_hashtag] = hashtag_counts.get(clean_hashtag, 0) + 1
                if clean_hashtag not in hashtag_engagement:
                    hashtag_engagement[clean_hashtag] = []
                hashtag_engagement[clean_hashtag].append(item["engagement"]["engagement_rate"])
        avg_engagement_by_hashtag = {ht: round(sum(rates) / len(rates), 2) for ht, rates in hashtag_engagement.items()}
        return {
            "hashtag_counts": hashtag_counts,
            "avg_engagement_by_hashtag": avg_engagement_by_hashtag,
            "top_hashtags": sorted(hashtag_counts.items(), key=lambda x: x[1], reverse=True)[:20],
        }

    def _analyze_video_duration(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        durations = [
            item["video_details"]["duration_seconds"]
            for item in data
            if item["video_details"]["duration_seconds"] > 0
        ]
        if not durations:
            return {}
        return {
            "avg_duration": round(sum(durations) / len(durations), 2),
            "min_duration": min(durations),
            "max_duration": max(durations),
            "duration_distribution": {
                "short_videos": len([d for d in durations if d < 30]),
                "medium_videos": len([d for d in durations if 30 <= d <= 60]),
                "long_videos": len([d for d in durations if d > 60]),
            },
        }

    def _get_most_common_ratio(self, data: List[Dict[str, Any]]) -> str:
        ratios = [item["video_details"]["aspect_ratio"] for item in data if item["video_details"]["aspect_ratio"]]
        if not ratios:
            return ""
        ratio_counts = {}
        for ratio in ratios:
            ratio_counts[ratio] = ratio_counts.get(ratio, 0) + 1
        return max(ratio_counts.items(), key=lambda x: x[1])[0] if ratio_counts else ""

    def download_and_upload_profile_picture(self, profile_pic_url: str, username: str) -> Optional[str]:
        if not profile_pic_url or not profile_pic_url.strip():
            self.logger.warning(f"No profile picture URL provided for @{username}")
            return None
        try:
            self.logger.info(f"Downloading profile picture for @{username} from: {profile_pic_url}")
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                "Accept": "image/webp,image/apng,image/*,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.9",
            }
            response = None
            for attempt in range(3):
                try:
                    self.logger.info(f"Download attempt {attempt + 1}")
                    response = requests.get(profile_pic_url, timeout=30, headers=headers, stream=True)
                    response.raise_for_status()
                    self.logger.info("Download successful")
                    break
                except requests.exceptions.RequestException as e:
                    self.logger.warning(f"Download attempt {attempt + 1} failed: {e}")
                    if attempt == 2:
                        raise
                    time.sleep(2)
            if not response or not response.content:
                self.logger.error(f"Empty response for profile picture: {profile_pic_url}")
                return None
            content_type = response.headers.get("content-type", "").lower()
            allowed_types = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif", "image/heic"]
            if not any(t in content_type for t in allowed_types):
                self.logger.warning(f"Invalid content type for profile picture: {content_type}")
                return None

            upload_bytes = response.content
            upload_content_type = content_type
            parsed_url = urlparse(profile_pic_url)
            file_extension = os.path.splitext(parsed_url.path)[1].lower()
            if not file_extension:
                if "image/heic" in content_type:
                    file_extension = ".heic"
                else:
                    file_extension = ".jpg"

            # HEIC is not reliably supported in browsers; convert to JPEG before upload.
            if "image/heic" in content_type or file_extension == ".heic":
                if Image is None:
                    self.logger.warning(
                        "Profile picture is HEIC but Pillow is not available. Skipping avatar upload."
                    )
                    return None
                try:
                    img = Image.open(io.BytesIO(response.content))
                    rgb = img.convert("RGB")
                    buf = io.BytesIO()
                    rgb.save(buf, format="JPEG", quality=90, optimize=True)
                    upload_bytes = buf.getvalue()
                    upload_content_type = "image/jpeg"
                    file_extension = ".jpg"
                    self.logger.info("Converted HEIC avatar to JPEG for browser compatibility")
                except Exception as e:
                    self.logger.warning(f"Failed to convert HEIC avatar to JPEG: {e}")
                    return None

            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"{username}_{timestamp}{file_extension}"
            self.logger.info(f"Uploading to Supabase storage as: {filename}")
            for upload_attempt in range(3):
                try:
                    self.supabase.storage.from_("profile-pictures").upload(
                        filename,
                        upload_bytes,
                        file_options={"content-type": upload_content_type, "cache-control": "3600"},
                    )
                    public_url = self.supabase.storage.from_("profile-pictures").get_public_url(filename)
                    self.logger.info(f"Profile picture uploaded successfully: {public_url}")
                    return public_url
                except Exception as e:
                    self.logger.warning(f"Upload attempt {upload_attempt + 1} failed: {e}")
                    if upload_attempt < 2:
                        time.sleep(1)
            self.logger.error("Failed to upload profile picture to Supabase after all attempts")
            return None
        except requests.exceptions.RequestException as e:
            self.logger.error(f"Failed to download profile picture: {e}")
            return None
        except Exception as e:
            self.logger.error(f"Failed to upload profile picture: {e}")
            return None

    def get_latest_account_data(self, platform_user_id: str) -> Optional[Dict[str, Any]]:
        try:
            result = (
                self.supabase.table("tiktok_account_data")
                .select("*")
                .eq("platform_user_id", platform_user_id)
                .order("updated_at", desc=True)
                .limit(1)
                .execute()
            )
            return result.data[0] if result.data else None
        except Exception as e:
            self.logger.error(f"Failed to fetch account data: {e}")
            return None

    def get_existing_post_ids(self, platform_user_id: str) -> set[str]:
        """
        Return known post_ids for a TikTok account from the tiktok_posts table.
        Used for deduplication during incremental updates.
        """
        try:
            result = (
                self.supabase.table("tiktok_posts")
                .select("post_id")
                .eq("platform_user_id", platform_user_id)
                .execute()
            )
            return {row.get("post_id") for row in (result.data or []) if row.get("post_id")}
        except Exception as e:
            self.logger.warning(f"Failed to fetch existing post_ids for {platform_user_id}: {e}")
            return set()

    def find_and_update_social_account(self, username: str, platform_user_id: str) -> Optional[Dict[str, Any]]:
        try:
            self.logger.info(f"Searching for social account with username: {username}")
            result = (
                self.supabase.table("social_accounts")
                .select("*")
                .eq("username", username)
                .eq("platform", "tiktok")
                .is_("platform_user_id", "null")
                .execute()
            )
            if not result.data:
                self.logger.warning(f"No social account found for username: {username} with NULL platform_user_id")
                return None
            if len(result.data) > 1:
                self.logger.warning(f"Multiple social accounts found for username: {username}, using first one")
            social_account = result.data[0]
            account_id = social_account.get("id")
            if not account_id:
                self.logger.error(f"No ID found for social account: {username}")
                return None
            self.logger.info(f"Updating social account {account_id} with platform_user_id: {platform_user_id}")
            update_result = (
                self.supabase.table("social_accounts").update({"platform_user_id": platform_user_id}).eq("id", account_id).execute()
            )
            if update_result.data:
                self.logger.info(f"Successfully updated social account for @{username}")
                return update_result.data[0]
            self.logger.error(f"Failed to update social account for @{username}")
            return None
        except Exception as e:
            self.logger.error(f"Error finding/updating social account for @{username}: {str(e)}")
            return None
