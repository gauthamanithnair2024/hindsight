"""Logging configuration for the helpers package."""
import logging
import sys
from dotenv import load_dotenv

load_dotenv()


def setup_logging(level: int = logging.INFO) -> None:
    """
    Configure root logging once, writing to stdout.

    This avoids platforms treating stderr output as "error" severity.
    """
    root = logging.getLogger()
    if root.handlers:
        root.setLevel(level)
        return

    handler = logging.StreamHandler(stream=sys.stdout)
    handler.setFormatter(
        logging.Formatter("%(asctime)s - %(name)s - %(levelname)s - %(message)s")
    )
    root.addHandler(handler)
    root.setLevel(level)

    # Keep uvicorn loggers consistent with the root handler/level
    for name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        ulogger = logging.getLogger(name)
        ulogger.handlers = []
        ulogger.propagate = True
        ulogger.setLevel(level)
