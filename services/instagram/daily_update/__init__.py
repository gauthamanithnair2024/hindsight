"""
Daily update: in-app scheduler that runs every 24h (configurable), fetches latest
2 pages per account, upserts posts, and inserts a new instagram_account_data
snapshot row (no edits to existing rows).
"""
from daily_update.scheduler import start_scheduler, stop_scheduler
from daily_update.runner import run_daily_update

__all__ = ["start_scheduler", "stop_scheduler", "run_daily_update"]
