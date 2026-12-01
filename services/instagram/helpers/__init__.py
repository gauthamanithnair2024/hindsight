"""
Instagram fetch, combine, summary, and Supabase upload helpers.

Use from a FastAPI app or other code:

  from helpers import (
      InstagramPostsFetcher,
      InstagramReelsFetcher,
      fetch_and_combine,
      combine_posts_and_reels,
      fetch_profile_info,
      build_account_data_row,
      get_supabase_client,
      upload_account_data,
      upload_posts,
      upload_all,
  )
"""
from helpers.fetch_posts import InstagramPostsFetcher
from helpers.fetch_reels import InstagramReelsFetcher
from helpers.orchestrator import fetch_and_combine, combine_posts_and_reels
from helpers.instagram_summary import (
    fetch_profile_info,
    build_account_data_row,
    build_account_data_row_json_serializable,
)
from helpers.supabase_upload import (
    get_supabase_client,
    get_account_data_by_platform_user_id_and_origin,
    update_account_data,
    upload_account_data,
    upload_posts,
    upload_all,
    upload_profile_picture,
    get_social_account_platform_user_id,
    update_social_accounts_not_found,
    update_social_accounts_platform_user_id,
    update_social_accounts_username_by_platform_user_id,
)

__all__ = [
    "InstagramPostsFetcher",
    "InstagramReelsFetcher",
    "fetch_and_combine",
    "combine_posts_and_reels",
    "fetch_profile_info",
    "build_account_data_row",
    "build_account_data_row_json_serializable",
    "get_supabase_client",
    "get_account_data_by_platform_user_id_and_origin",
    "update_account_data",
    "upload_account_data",
    "upload_posts",
    "upload_all",
    "upload_profile_picture",
    "get_social_account_platform_user_id",
    "update_social_accounts_not_found",
    "update_social_accounts_platform_user_id",
    "update_social_accounts_username_by_platform_user_id",
]
