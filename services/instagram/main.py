"""
FastAPI server for Instagram fetch, summary, and Supabase upload.

Run: uvicorn main:app --reload
"""
import logging
import os
import queue
import sys
import threading

from contextlib import asynccontextmanager
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request, Security
from fastapi.security import APIKeyHeader

load_dotenv()

API_KEY_HEADER = APIKeyHeader(name="X-API-Key", auto_error=False)


def verify_api_key(request: Request, api_key_header: str | None = Security(API_KEY_HEADER)) -> None:
    """Require X-API-Key header to match HINDSIGHT_API_KEY from env. Rejects with 401 if missing or invalid."""
    expected = os.environ.get("HINDSIGHT_API_KEY", "").strip()
    if not expected:
        raise HTTPException(status_code=503, detail="API key not configured (HINDSIGHT_API_KEY)")
    # Accept header X-API-Key or Authorization: Bearer <key>
    provided = api_key_header or ""
    auth = request.headers.get("Authorization") or ""
    if auth.startswith("Bearer "):
        provided = provided or auth[7:].strip()
    if not provided or not (provided == expected):
        raise HTTPException(status_code=401, detail="Invalid or missing API key")


def configure_logging() -> None:
    """Configure production-style logging: ISO timestamp, level, logger name, message."""
    log_level = os.environ.get("LOG_LEVEL", "INFO").upper()
    level = getattr(logging, log_level, logging.INFO)
    log_format = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
    date_format = "%Y-%m-%dT%H:%M:%S%z"
    logging.basicConfig(
        level=level,
        format=log_format,
        datefmt=date_format,
        stream=sys.stdout,
        force=True,
    )
    # Reduce noise from third-party loggers
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    logging.getLogger("urllib3").setLevel(logging.WARNING)


configure_logging()
logger = logging.getLogger(__name__)

from helpers import (
    fetch_and_combine,
    fetch_profile_info,
    build_account_data_row,
    get_supabase_client,
    get_account_data_by_platform_user_id_and_origin,
    update_account_data,
    upload_profile_picture,
    upload_all,
    upload_posts,
    get_social_account_platform_user_id,
    update_social_accounts_not_found,
    update_social_accounts_platform_user_id,
)
from daily_update import run_daily_update

ingest_queue: queue.Queue[str] = queue.Queue()
_daily_update_lock = threading.Lock()
_daily_update_running = False


def _run_daily_update_background() -> None:
    global _daily_update_running
    try:
        run_daily_update()
    finally:
        with _daily_update_lock:
            _daily_update_running = False
        logger.info("manual daily update completed")


_ingest_worker_stop = threading.Event()


def _ingest_worker() -> None:
    """Worker thread: process ingest jobs from queue one at a time."""
    while not _ingest_worker_stop.is_set():
        try:
            username = ingest_queue.get(timeout=1.0)
            try:
                _do_ingest_sync(username)
            except Exception as e:
                logger.exception("ingest worker failed username=%s: %s", username, e)
            finally:
                ingest_queue.task_done()
        except queue.Empty:
            continue


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Start ingest worker; stop on shutdown."""
    worker = threading.Thread(target=_ingest_worker, daemon=True)
    worker.start()
    logger.info("ingest worker started")
    yield
    _ingest_worker_stop.set()
    worker.join(timeout=5.0)


app = FastAPI(
    title="Instagram Hindsight API",
    description="Fetch Instagram posts/reels, build account summary, upload to Supabase.",
    version="1.0.0",
    lifespan=lifespan,
    dependencies=[Depends(verify_api_key)],
)


@app.get("/")
def root():
    """Health check."""
    logger.debug("Health check /")
    return {"status": "ok", "service": "instagram-hindsight"}


@app.get("/health")
def health():
    """Health check alias."""
    return {"status": "ok"}


@app.get("/ingest/queue")
def get_ingest_queue():
    """Return current ingest queue size so the frontend can show load."""
    return {"queue_size": ingest_queue.qsize()}


@app.post("/daily-update")
def trigger_daily_update():
    """
    Run the daily update once now (in background). Returns immediately.
    If a daily update is already running, returns 409.
    """
    global _daily_update_running
    with _daily_update_lock:
        if _daily_update_running:
            raise HTTPException(
                status_code=409,
                detail="Daily update already running",
            )
        _daily_update_running = True
    thread = threading.Thread(target=_run_daily_update_background, daemon=True)
    thread.start()
    logger.info("manual daily update started")
    return {"status": "started", "message": "Daily update running in background"}


@app.get("/combined/{username}")
def get_combined(username: str):
    """
    Fetch posts and reels for username, merge reel views, return combined list.
    Does not upload to Supabase.
    """
    try:
        logger.info("get_combined username=%s", username)
        posts = fetch_and_combine(username)
        return {"username": username, "count": len(posts), "posts": posts}
    except ValueError as e:
        if str(e) == "404_NOT_FOUND":
            _set_social_account_not_found(username)
            raise HTTPException(status_code=404, detail="404_NOT_FOUND")
        logger.warning("get_combined ValueError username=%s detail=%s", username, e)
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.exception("get_combined failed username=%s", username)
        raise HTTPException(status_code=502, detail=str(e))


def _set_social_account_not_found(username: str) -> None:
    """Set social_accounts.platform_user_id to 404_NOT_FOUND for this username when Supabase is configured."""
    try:
        supabase = get_supabase_client()
        update_social_accounts_not_found(username, supabase=supabase)
    except ValueError:
        pass
    except Exception as e:
        logger.warning("Could not update social_accounts not_found username=%s: %s", username, e)


@app.get("/summary/{username}")
def get_summary(username: str):
    """
    Fetch combined posts + profile for username, build account_data row.
    Does not upload to Supabase.
    """
    try:
        logger.info("get_summary username=%s", username)
        posts = fetch_and_combine(username)
        profile_data = fetch_profile_info(username)
        row = build_account_data_row(posts, origin="rapid_api_full_scrape", profile_data=profile_data)
        return {"username": username, "account_data": row}
    except ValueError as e:
        if str(e) == "404_NOT_FOUND":
            _set_social_account_not_found(username)
            raise HTTPException(status_code=404, detail="404_NOT_FOUND")
        logger.warning("get_summary ValueError username=%s detail=%s", username, e)
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.exception("get_summary failed username=%s", username)
        raise HTTPException(status_code=502, detail=str(e))


TEMP_ORIGIN = "temp_insert_rapid_api"
FULL_ORIGIN = "rapid_api_full_scrape"


def _do_temp_ingest(username: str) -> dict | None:
    """
    Quick fetch (first page only), build temp row with origin=temp_insert_rapid_api,
    upload to Supabase, return temp account_data for immediate response. Returns None on failure.
    """
    try:
        posts = fetch_and_combine(username, max_pages=1)
        profile_data = fetch_profile_info(username)
        if not profile_data and not posts:
            return None
        account_row = build_account_data_row(
            posts, origin=TEMP_ORIGIN, profile_data=profile_data
        )
        supabase_client = None
        try:
            supabase_client = get_supabase_client()
        except ValueError:
            pass
        if supabase_client and account_row.get("profile_picture_url") and account_row.get("platform_user_id"):
            uploaded_url = upload_profile_picture(
                account_row["profile_picture_url"],
                account_row["platform_user_id"],
                supabase=supabase_client,
            )
            if uploaded_url:
                account_row["profile_picture_url"] = uploaded_url
        if supabase_client:
            inserted_account, inserted_posts = upload_all(
                account_row, posts, supabase=supabase_client
            )
            return {
                "account_data": account_row,
                "account_id": str(inserted_account["id"]),
                "posts_count": len(inserted_posts),
            }
        return {"account_data": account_row, "account_id": None, "posts_count": len(posts)}
    except ValueError:
        raise
    except Exception as e:
        logger.warning("temp ingest failed username=%s: %s", username, e)
        return None


def _do_ingest_sync(username: str):
    """Blocking ingest logic; run in thread pool."""
    logger.info("ingest started username=%s", username)
    # Pre-check: skip full ingest if social_accounts already has platform_user_id for this username
    existing = get_social_account_platform_user_id(username)
    if existing:
        # Still update any other rows with same username but null platform_user_id
        update_social_accounts_platform_user_id(username, existing)
        logger.info("ingest skipped username=%s platform_user_id already set=%s", username, existing)
        return {
            "username": username,
            "skipped": True,
            "reason": "platform_user_id already set in social_accounts",
            "platform_user_id": existing,
        }
    posts = fetch_and_combine(username)
    profile_data = fetch_profile_info(username)
    account_row = build_account_data_row(posts, origin=FULL_ORIGIN, profile_data=profile_data)
    platform_user_id = account_row.get("platform_user_id")
    supabase_client = None
    try:
        supabase_client = get_supabase_client()
    except ValueError:
        pass

    # If a temp row exists for this account, update it in place instead of inserting
    existing_temp = None
    if supabase_client and platform_user_id:
        existing_temp = get_account_data_by_platform_user_id_and_origin(
            platform_user_id, TEMP_ORIGIN, supabase=supabase_client
        )

    if existing_temp:
        account_id = existing_temp["id"]
        # Upload profile picture and use public URL in row
        if account_row.get("profile_picture_url") and platform_user_id:
            uploaded_url = upload_profile_picture(
                account_row["profile_picture_url"],
                platform_user_id,
                supabase=supabase_client,
            )
            if uploaded_url:
                account_row["profile_picture_url"] = uploaded_url
        update_account_data(account_id, account_row, supabase=supabase_client)
        inserted_posts = upload_posts(posts, account_id, supabase=supabase_client)
        logger.info("ingest completed (updated temp) username=%s account_id=%s posts_count=%s",
                    username, account_id, len(inserted_posts))
    else:
        # No temp row: insert new account and posts
        profile_pic_url = account_row.get("profile_picture_url")
        if profile_pic_url and platform_user_id and supabase_client:
            uploaded_url = upload_profile_picture(
                profile_pic_url,
                platform_user_id,
                supabase=supabase_client,
            )
            if uploaded_url:
                account_row["profile_picture_url"] = uploaded_url
        inserted_account, inserted_posts = upload_all(
            account_row, posts, supabase=supabase_client
        )
        account_id = inserted_account["id"]
        logger.info("ingest completed username=%s account_id=%s posts_count=%s",
                    username, account_id, len(inserted_posts))

    if platform_user_id and supabase_client:
        update_social_accounts_platform_user_id(
            username,
            str(platform_user_id),
            supabase=supabase_client,
        )
    return {
        "username": username,
        "account_id": str(account_id),
        "posts_count": len(inserted_posts),
    }


@app.post("/ingest/{username}")
def ingest(username: str):
    """
    Upload a temporary stats row (origin=temp_insert_rapid_api) from first page only, return it
    immediately, then queue full ingest. UI can show temp data right away; background worker
    replaces it with full data when done. Returns 404 with detail 404_NOT_FOUND if account does not exist.
    """
    try:
        temp = _do_temp_ingest(username)
    except ValueError as e:
        if str(e) == "404_NOT_FOUND":
            _set_social_account_not_found(username)
            raise HTTPException(status_code=404, detail="404_NOT_FOUND")
        raise HTTPException(status_code=400, detail=str(e))
    ingest_queue.put(username)
    queue_size = ingest_queue.qsize()
    logger.info("ingest queued username=%s queue_size=%s temp=%s", username, queue_size, temp is not None)
    out = {
        "username": username,
        "status": "queued",
        "queue_size": queue_size,
    }
    if temp is not None:
        out["temp"] = temp
    return out

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8080))
    uvicorn.run(app, host="0.0.0.0", port=port)   