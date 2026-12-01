"""
Simple rate limiter for RapidAPI: max 4 requests per second.
Tracks API call count per thread for each request.
"""
import threading
import time

_last_request = 0.0
_lock = threading.Lock()
_MIN_INTERVAL = 0.25  # 4 per second

_local = threading.local()


def _get_count() -> int:
    if not hasattr(_local, "api_call_count"):
        _local.api_call_count = 0
    return _local.api_call_count


def _increment_count() -> None:
    if not hasattr(_local, "api_call_count"):
        _local.api_call_count = 0
    _local.api_call_count += 1


def wait_for_rate_limit() -> None:
    """Sleep if needed to respect 4 req/s limit. Call before each RapidAPI request."""
    global _last_request
    with _lock:
        now = time.monotonic()
        elapsed = now - _last_request
        if elapsed < _MIN_INTERVAL:
            time.sleep(_MIN_INTERVAL - elapsed)
        _last_request = time.monotonic()
    _increment_count()


def get_and_reset_api_call_count() -> int:
    """Return and reset the API call count for the current thread."""
    count = _get_count()
    _local.api_call_count = 0
    return count
