"""Config for daily update (env only, no external deps)."""
import os

from dotenv import load_dotenv

load_dotenv()

DAILY_UPDATE_ORIGIN = "rapid_api_daily_snapshot"


def get_interval_seconds() -> int:
    """Seconds between daily update runs (default 24h)."""
    return int(os.environ.get("DAILY_UPDATE_INTERVAL_SECONDS", str(24 * 3600)))


def get_delay_seconds() -> int:
    """Seconds to wait between processing each account (0 = one by one, no wait)."""
    return int(os.environ.get("DAILY_UPDATE_DELAY_SECONDS", "0"))


def get_max_pages() -> int:
    """Max pages to fetch for posts and reels (default 2)."""
    return int(os.environ.get("DAILY_UPDATE_MAX_PAGES", "2"))


def get_origins() -> list[str]:
    """Origin values for selecting primary account rows (comma-separated env)."""
    raw = os.environ.get("DAILY_UPDATE_ORIGINS", "rapid_api_full_scrape").strip()
    return [o.strip() for o in raw.split(",") if o.strip()]
