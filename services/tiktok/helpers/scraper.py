"""TikTok profile scraper using Apify actor."""
import csv
import json
import logging
import os
from datetime import datetime
from typing import Any, Dict, List, Optional, Union

from apify_client import ApifyClient


class TikTokScraper:
    """Scrape TikTok profiles using the Apify TikTok scraper actor."""

    def __init__(self, api_token: Optional[str] = None):
        self.logger = logging.getLogger(f"{__name__}.TikTokScraper")
        self.api_token = api_token or os.getenv("APIFY_API_TOKEN")
        if not self.api_token:
            self.logger.error("API token is required")
            raise ValueError("API token is required. Set APIFY_API_TOKEN env var or pass api_token parameter.")
        try:
            self.client = ApifyClient(self.api_token)
            self.actor_id = "ssOXktOBaQQiYfhc4"
            self.logger.info("TikTok scraper initialized successfully")
        except Exception as e:
            self.logger.error(f"Failed to initialize TikTok scraper: {e}")
            raise

    @staticmethod
    def _normalize_hashtag(hashtag: Any) -> Optional[str]:
        """Return a normalized hashtag string, or None if invalid."""
        if hashtag is None:
            return None
        if not isinstance(hashtag, str):
            try:
                hashtag = str(hashtag)
            except (TypeError, ValueError):
                return None
        cleaned = hashtag.strip().lower().lstrip("#")
        return cleaned if cleaned else None

    def scrape_profile(
        self, username: str, max_items: int = 15, output_file: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        if not username or not username.strip():
            raise ValueError("Username cannot be empty")
        username = username.strip().lstrip("@")
        run_input = {"usernames": [username], "maxItems": max_items}
        try:
            self.logger.info(f"Starting scrape for @{username} (max_items: {max_items})")
            run = self.client.actor(self.actor_id).call(run_input=run_input)
            dataset = self.client.dataset(run["defaultDatasetId"])
            data_items = list(dataset.iterate_items())
            self.logger.info(f"Scraped {len(data_items)} items for @{username}")
            if output_file:
                self._save_to_file(data_items, output_file)
            else:
                self._save_to_file(data_items, f"{username}.json")
            return data_items
        except Exception as e:
            self.logger.error(f"Failed to scrape TikTok profile '{username}': {str(e)}")
            raise Exception(f"Failed to scrape TikTok profile '{username}': {str(e)}")

    def _save_to_file(self, data_items: List[Dict[str, Any]], filename: str) -> None:
        self.logger.info(f"File saving disabled for server deployment (would have saved to {filename})")

    def get_profile_info(self, username: str) -> Dict[str, Any]:
        data = self.scrape_profile(username, max_items=1)
        return data[0] if data else {}

    def transform_data(self, raw_data: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        transformed_data = []
        for item in raw_data:
            video_info = {
                "video_id": item.get("id", ""),
                "title": item.get("title", ""),
                "description": item.get("title", ""),
                "language": "",
                "upload_date": self._format_timestamp(item.get("uploadedAt")),
                "upload_date_formatted": item.get("uploadedAtFormatted", ""),
                "post_url": item.get("postPage", ""),
            }
            engagement = {
                "views": item.get("views", 0),
                "likes": item.get("likes", 0),
                "comments": item.get("comments", 0),
                "shares": item.get("shares", 0),
                "bookmarks": item.get("bookmarks", 0),
                "engagement_rate": self._calculate_engagement_rate(item),
            }
            hashtags = item.get("hashtags", [])
            channel_info = self._extract_channel_info(item.get("channel", {}))
            video_details = self._extract_video_details(item.get("video", {}))
            song_info = self._extract_song_info(item.get("song", {}))
            transformed_item = {
                "video_info": video_info,
                "engagement": engagement,
                "hashtags": hashtags,
                "channel": channel_info,
                "video_details": video_details,
                "song": song_info,
                "raw_data": item,
            }
            transformed_data.append(transformed_item)
        return transformed_data

    def _format_timestamp(self, timestamp: Union[int, str, None]) -> str:
        if not timestamp:
            return ""
        try:
            if isinstance(timestamp, str):
                timestamp = int(timestamp)
            return datetime.fromtimestamp(timestamp).strftime("%Y-%m-%d %H:%M:%S")
        except (ValueError, TypeError):
            return str(timestamp) if timestamp else ""

    def _calculate_engagement_rate(self, item: Dict[str, Any]) -> float:
        views = item.get("views", 0)
        if views == 0:
            return 0.0
        total_engagement = (
            item.get("likes", 0) + item.get("comments", 0) + item.get("shares", 0) + item.get("bookmarks", 0)
        )
        return round((total_engagement / views) * 100, 2)

    def _extract_channel_info(self, channel_data: Dict[str, Any]) -> Dict[str, Any]:
        avatar_url = (
            channel_data.get("avatar", "")
            or channel_data.get("avatarLarger", "")
            or channel_data.get("avatarMedium", "")
            or channel_data.get("avatar_url", "")
            or ""
        )
        return {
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

    def _extract_video_details(self, video_data: Dict[str, Any]) -> Dict[str, Any]:
        duration_raw = video_data.get("duration", 0) or 0
        try:
            duration_seconds = int(float(duration_raw))
        except (TypeError, ValueError):
            duration_seconds = 0
        return {
            "width": video_data.get("width", 0) or 0,
            "height": video_data.get("height", 0) or 0,
            "aspect_ratio": video_data.get("ratio", ""),
            "duration_seconds": duration_seconds,
            "video_url": video_data.get("url", ""),
            "cover_url": video_data.get("cover", ""),
            "thumbnail_url": video_data.get("thumbnail", ""),
        }

    def _extract_song_info(self, song_data: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "song_id": song_data.get("id", "") or "",
            "title": song_data.get("title", "") or "",
            "artist": song_data.get("artist", "") or "",
            "album": song_data.get("album", "") or "",
            "duration_seconds": song_data.get("duration", 0) or 0,
            "cover_url": song_data.get("cover", "") or "",
        }

    def export_to_csv(self, data: List[Dict[str, Any]], filename: str) -> None:
        if not data:
            return
        flattened_data = []
        for item in data:
            flat_item = {}
            for key, value in item["video_info"].items():
                flat_item[f"video_{key}"] = value
            for key, value in item["engagement"].items():
                flat_item[f"engagement_{key}"] = value
            tags = item.get("hashtags") or []
            flat_item["hashtags"] = ", ".join(str(h).lstrip("#") for h in tags if h is not None)
            for key, value in item["channel"].items():
                flat_item[f"channel_{key}"] = value
            for key, value in item["video_details"].items():
                flat_item[f"video_details_{key}"] = value
            for key, value in item["song"].items():
                flat_item[f"song_{key}"] = value
            flattened_data.append(flat_item)
        if flattened_data:
            with open(filename, "w", newline="", encoding="utf-8") as csvfile:
                writer = csv.DictWriter(csvfile, fieldnames=flattened_data[0].keys())
                writer.writeheader()
                writer.writerows(flattened_data)

    def export_to_structured_json(self, data: List[Dict[str, Any]], filename: str) -> None:
        try:
            with open(filename, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2, ensure_ascii=False)
        except Exception as e:
            self.logger.error(f"Error exporting to JSON: {e}")

    def get_top_performing_videos(
        self, data: List[Dict[str, Any]], metric: str = "views", limit: int = 10
    ) -> List[Dict[str, Any]]:
        if not data:
            return []
        return sorted(data, key=lambda x: x["engagement"].get(metric, 0), reverse=True)[:limit]

    def get_videos_by_hashtag(self, data: List[Dict[str, Any]], hashtag: str) -> List[Dict[str, Any]]:
        if not data:
            return []
        hashtag_lower = self._normalize_hashtag(hashtag)
        if not hashtag_lower:
            return []
        return [
            item
            for item in data
            if any(self._normalize_hashtag(ht) == hashtag_lower for ht in (item.get("hashtags") or []))
        ]

    def get_engagement_summary(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not data:
            return {}
        total_videos = len(data)
        total_views = sum(item["engagement"]["views"] for item in data)
        total_likes = sum(item["engagement"]["likes"] for item in data)
        total_comments = sum(item["engagement"]["comments"] for item in data)
        total_shares = sum(item["engagement"]["shares"] for item in data)
        total_bookmarks = sum(item["engagement"]["bookmarks"] for item in data)
        avg_er = sum(item["engagement"]["engagement_rate"] for item in data) / total_videos
        return {
            "total_videos": total_videos,
            "total_views": total_views,
            "total_likes": total_likes,
            "total_comments": total_comments,
            "total_shares": total_shares,
            "total_bookmarks": total_bookmarks,
            "average_engagement_rate": round(avg_er, 2),
            "average_views_per_video": round(total_views / total_videos, 2),
        }

    def extract_all_hashtags(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not data:
            return {}
        hashtag_counts = {}
        hashtag_engagement = {}
        videos_with_hashtags = 0
        videos_without_hashtags = 0
        for item in data:
            hashtags = item.get("hashtags") or []
            engagement = item.get("engagement") or {}
            if hashtags:
                videos_with_hashtags += 1
                for hashtag in hashtags:
                    clean_hashtag = self._normalize_hashtag(hashtag)
                    if not clean_hashtag:
                        continue
                    hashtag_counts[clean_hashtag] = hashtag_counts.get(clean_hashtag, 0) + 1
                    if clean_hashtag not in hashtag_engagement:
                        hashtag_engagement[clean_hashtag] = {
                            "total_views": 0,
                            "total_likes": 0,
                            "total_comments": 0,
                            "total_shares": 0,
                            "total_bookmarks": 0,
                            "video_count": 0,
                            "avg_engagement_rate": 0,
                        }
                    hashtag_engagement[clean_hashtag]["total_views"] += engagement.get("views", 0)
                    hashtag_engagement[clean_hashtag]["total_likes"] += engagement.get("likes", 0)
                    hashtag_engagement[clean_hashtag]["total_comments"] += engagement.get("comments", 0)
                    hashtag_engagement[clean_hashtag]["total_shares"] += engagement.get("shares", 0)
                    hashtag_engagement[clean_hashtag]["total_bookmarks"] += engagement.get("bookmarks", 0)
                    hashtag_engagement[clean_hashtag]["video_count"] += 1
            else:
                videos_without_hashtags += 1
        for hashtag, stats in hashtag_engagement.items():
            if stats["video_count"] > 0:
                total_int = (
                    stats["total_likes"]
                    + stats["total_comments"]
                    + stats["total_shares"]
                    + stats["total_bookmarks"]
                )
                stats["avg_engagement_rate"] = (
                    round((total_int / stats["total_views"]) * 100, 2) if stats["total_views"] > 0 else 0
                )
        sorted_hashtags = sorted(hashtag_counts.items(), key=lambda x: x[1], reverse=True)
        sorted_by_engagement = sorted(
            hashtag_engagement.items(), key=lambda x: x[1]["avg_engagement_rate"], reverse=True
        )
        return {
            "total_unique_hashtags": len(hashtag_counts),
            "videos_with_hashtags": videos_with_hashtags,
            "videos_without_hashtags": videos_without_hashtags,
            "hashtag_frequency": dict(sorted_hashtags),
            "hashtag_engagement_stats": hashtag_engagement,
            "top_hashtags_by_frequency": sorted_hashtags[:20],
            "top_hashtags_by_engagement": sorted_by_engagement[:20],
        }

    def get_hashtag_performance(self, data: List[Dict[str, Any]], hashtag: str) -> Dict[str, Any]:
        if not data:
            return {}
        hashtag_lower = self._normalize_hashtag(hashtag)
        if not hashtag_lower:
            return {"hashtag": hashtag or "", "videos_found": 0}
        videos_with_hashtag = [
            item
            for item in data
            if any(self._normalize_hashtag(ht) == hashtag_lower for ht in (item.get("hashtags") or []))
        ]
        if not videos_with_hashtag:
            return {"hashtag": hashtag_lower, "videos_found": 0}
        total_views = sum(v["engagement"]["views"] for v in videos_with_hashtag)
        total_likes = sum(v["engagement"]["likes"] for v in videos_with_hashtag)
        total_comments = sum(v["engagement"]["comments"] for v in videos_with_hashtag)
        total_shares = sum(v["engagement"]["shares"] for v in videos_with_hashtag)
        total_bookmarks = sum(v["engagement"]["bookmarks"] for v in videos_with_hashtag)
        n = len(videos_with_hashtag)
        total_int = total_likes + total_comments + total_shares + total_bookmarks
        avg_er = (total_int / total_views * 100) if total_views > 0 else 0
        return {
            "hashtag": hashtag_lower,
            "videos_found": n,
            "total_views": total_views,
            "total_likes": total_likes,
            "total_comments": total_comments,
            "total_shares": total_shares,
            "total_bookmarks": total_bookmarks,
            "average_views_per_video": round(total_views / n, 2),
            "average_likes_per_video": round(total_likes / n, 2),
            "average_comments_per_video": round(total_comments / n, 2),
            "average_shares_per_video": round(total_shares / n, 2),
            "average_bookmarks_per_video": round(total_bookmarks / n, 2),
            "average_engagement_rate": round(avg_er, 2),
            "video_titles": [v["video_info"]["title"] for v in videos_with_hashtag[:5]],
        }
