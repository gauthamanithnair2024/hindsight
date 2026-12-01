"""
Deprecation shim: import from helpers instead.

This module re-exports from the helpers package for backward compatibility.
New code should use: from helpers import ...
"""
import logging

from helpers import (
    batch_update_all_tiktok_accounts,
    initialise_account,
    update_account,
    update_social_account_platform_id,
    TikTokDatabaseClient,
    TikTokPostsClient,
    TikTokScraper,
)

logger = logging.getLogger(__name__)

__all__ = [
    "initialise_account",
    "update_account",
    "update_social_account_platform_id",
    "batch_update_all_tiktok_accounts",
    "TikTokDatabaseClient",
    "TikTokScraper",
    "TikTokPostsClient",
    "logger",
]


# Deprecation warning when this module is loaded
import warnings

warnings.warn(
    "tiktok_apify_core is deprecated. Use: from helpers import initialise_account, update_account, "
    "batch_update_all_tiktok_accounts, TikTokDatabaseClient, TikTokScraper, TikTokPostsClient",
    DeprecationWarning,
    stacklevel=2,
)
