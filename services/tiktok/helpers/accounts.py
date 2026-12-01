import time

from .database_client import TikTokDatabaseClient
import logging
from .scraper import TikTokScraper

logger = logging.getLogger(__name__)


def initialise_account(username: str) -> None:
    """Initialize a new TikTok account by scraping all available data."""
    logger.info(f"Starting initialization for @{username}")
    try:
        scraper = TikTokScraper()
        db_client = TikTokDatabaseClient()
        logger.info(f"Scraping all data for @{username}")
        raw_data = scraper.scrape_profile(username, max_items=2500)
        if not raw_data:
            logger.warning(f"No data found for @{username}, attempting to upload minimal account record")
            transformed_data = []
            deduplicated_data = []
            total_posts = 0
        else:
            seen_ids = set()
            deduplicated_data = []
            for item in raw_data:
                video_id = item.get("id")
                if video_id and video_id not in seen_ids:
                    seen_ids.add(video_id)
                    deduplicated_data.append(item)
            logger.info(f"Deduplicated: {len(raw_data)} → {len(deduplicated_data)} posts")
            total_posts = 0
            if deduplicated_data and "channel" in deduplicated_data[0]:
                total_posts = deduplicated_data[0]["channel"].get("videos", 0)
                logger.info(f"Total posts on account: {total_posts}")
            transformed_data = scraper.transform_data(deduplicated_data)
        upload_result = db_client.upload_account_data(username, transformed_data, deduplicated_data, total_posts)
        if "error" in upload_result:
            logger.error(f"Upload failed: {upload_result['error']}")
            return
        logger.info(f"Initialization completed successfully: {upload_result['status']}")
    except Exception as e:
        logger.error(f"Initialization failed for @{username}: {e}", exc_info=True)


def update_account(username: str, platform_user_id: str) -> None:
    """Update existing account data by fetching latest 25 posts and deduping via tiktok_posts."""
    logger.info(f"Starting update for @{username} (ID: {platform_user_id})")
    try:
        scraper = TikTokScraper()
        db_client = TikTokDatabaseClient()
        logger.info(f"Fetching existing post IDs for platform_user_id: {platform_user_id}")
        existing_post_ids = db_client.get_existing_post_ids(platform_user_id)
        logger.info(f"Existing post IDs count: {len(existing_post_ids)}")
        logger.info(f"Scraping latest 25 posts for @{username}")
        latest_raw_data = scraper.scrape_profile(username, max_items=25)
        if not latest_raw_data:
            logger.error("No new data found")
            return
        new_posts_count = 0
        duplicate_count = 0
        for post in latest_raw_data:
            post_id = post.get("id")
            if post_id and post_id not in existing_post_ids:
                existing_post_ids.add(post_id)
                new_posts_count += 1
            else:
                duplicate_count += 1

        logger.info(f"New={new_posts_count}, duplicates={duplicate_count}, scraped={len(latest_raw_data)}")
        total_posts = 0
        if latest_raw_data and "channel" in latest_raw_data[0]:
            total_posts = latest_raw_data[0]["channel"].get("videos", 0)
            logger.info(f"Total posts on account: {total_posts}")
        # No full-history raw blob is stored. Analytics are computed from the latest scrape payload.
        logger.info(f"Computing analytics for {len(latest_raw_data)} scraped posts")
        transformed_data = scraper.transform_data(latest_raw_data)
        logger.info("Uploading updated data to Supabase")
        upload_result = db_client.upload_account_data(username, transformed_data, latest_raw_data, total_posts)
        if "error" in upload_result:
            logger.error(f"Upload failed: {upload_result['error']}")
            return
        logger.info(f"Update completed successfully: {upload_result['status']}")
        logger.info(f"Summary: New={new_posts_count}, Duplicates={duplicate_count}")
    except Exception as e:
        logger.error(f"Update failed for @{username}: {e}", exc_info=True)


def update_social_account_platform_id(username: str, platform_user_id: str):
    """Update social account with platform_user_id."""
    logger.info(f"Updating social account for @{username} with platform_user_id: {platform_user_id}")
    try:
        db_client = TikTokDatabaseClient()
        result = db_client.find_and_update_social_account(username, platform_user_id)
        if result:
            logger.info(f"Successfully updated social account for @{username}")
            return result
        logger.warning(f"Could not update social account for @{username}")
        return None
    except Exception as e:
        logger.error(f"Failed to update social account for @{username}: {e}", exc_info=True)
        return None


def batch_update_all_tiktok_accounts() -> None:
    """Fetch all active TikTok accounts from social_accounts and update them in batches of 5."""
    logger.info("Starting batch update for all active TikTok accounts")
    try:
        db_client = TikTokDatabaseClient()
        logger.info("Fetching all active TikTok accounts from social_accounts table")
        result = (
            db_client.supabase.table("social_accounts")
            .select("username, platform_user_id")
            .eq("platform", "tiktok")
            .eq("status", "active")
            .not_.is_("platform_user_id", "null")
            .execute()
        )
        if not result.data:
            logger.warning("No active TikTok accounts found with platform_user_id")
            return
        accounts = result.data
        total_accounts = len(accounts)
        logger.info(f"Found {total_accounts} active TikTok accounts to update")
        batch_size = 5
        successful_updates = 0
        failed_updates = 0
        for i in range(0, total_accounts, batch_size):
            batch = accounts[i : i + batch_size]
            batch_num = (i // batch_size) + 1
            total_batches = (total_accounts + batch_size - 1) // batch_size
            logger.info(f"Processing batch {batch_num}/{total_batches} ({len(batch)} accounts)")
            for account in batch:
                username = account.get("username")
                platform_user_id = account.get("platform_user_id")
                if not username or not platform_user_id:
                    logger.warning(f"Skipping account with missing data: {account}")
                    failed_updates += 1
                    continue
                try:
                    logger.info(f"Updating account: @{username} (ID: {platform_user_id})")
                    update_account(username, platform_user_id)
                    successful_updates += 1
                    logger.info(f"Successfully updated @{username}")
                except Exception as e:
                    logger.error(f"Failed to update @{username}: {e}")
                    failed_updates += 1
                time.sleep(2)
            if i + batch_size < total_accounts:
                logger.info(f"Batch {batch_num} completed. Waiting before next batch...")
                time.sleep(10)
        logger.info("Batch update completed!")
        logger.info(f"Summary: {successful_updates} successful, {failed_updates} failed out of {total_accounts} total")
    except Exception as e:
        logger.error(f"Batch update failed: {e}", exc_info=True)
