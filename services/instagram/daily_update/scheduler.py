"""
In-app scheduler: run daily update every N seconds (default 24h). Stdlib only.
"""
import logging
import threading
import time

from daily_update.config import get_interval_seconds
from daily_update.runner import run_daily_update

logger = logging.getLogger(__name__)

_stop = threading.Event()
_thread: threading.Thread | None = None


def _loop() -> None:
    interval = get_interval_seconds()
    logger.info("daily update scheduler started interval_seconds=%s", interval)
    while not _stop.is_set():
        _stop.wait(timeout=interval)
        if _stop.is_set():
            break
        try:
            run_daily_update()
        except Exception as e:
            logger.exception("daily update scheduler run failed: %s", e)
    logger.info("daily update scheduler stopped")


def start_scheduler() -> None:
    """Start the daily update scheduler in a daemon thread."""
    global _thread
    if _thread is not None and _thread.is_alive():
        return
    _thread = threading.Thread(target=_loop, daemon=True)
    _thread.start()
    logger.info("daily update scheduler thread started")


def stop_scheduler() -> None:
    """Signal the scheduler to stop (waits up to 2s)."""
    _stop.set()
    if _thread is not None:
        _thread.join(timeout=2.0)
