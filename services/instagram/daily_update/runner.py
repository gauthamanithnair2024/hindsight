"""
Daily update runner: fetch latest 2 pages, upsert posts to primary row, insert new snapshot row.
"""
import logging
import time
from typing import Any

from helpers import (
    fetch_and_combine,
    fetch_profile_info,
    build_account_data_row,
    get_supabase_client,
    upload_profile_picture,
    upload_posts,
    upload_account_data,
    update_social_accounts_not_found,
    update_social_accounts_username_by_platform_user_id,
)
from helpers.supabase_upload import (
    list_accounts_for_daily_update,
    get_posts_by_account_data_id,
)

from daily_update.config import (
    DAILY_UPDATE_ORIGIN,
    get_delay_seconds,
    get_max_pages,
    get_origins,
)

logger = logging.getLogger(__name__)


def run_daily_update_for_account(
    primary_account_id: str,
    username: str,
    platform_user_id: str,
    *,
    supabase: Any,
    max_pages: int = 2,
) -> dict[str, Any]:
    """
    Fetch latest max_pages of posts/reels, upsert to primary row, load all posts,
    build summary, insert new snapshot row. Returns result dict or error info.
    If fetch by username returns 404, pings profile API by platform_user_id to confirm:
    - valid user (e.g. username changed): retries with current username and continues.
    - user null (removed/deactivated): sets social_accounts to 404_NOT_FOUND and returns error.
    """
    try:
        fetched = fetch_and_combine(username, max_pages=max_pages)
    except ValueError as e:
        if str(e) != "404_NOT_FOUND" or not platform_user_id:
            raise
        # Fetch by username failed; confirm by platform_user_id (same /api/v1/info endpoint)
        profile_by_id = fetch_profile_info(platform_user_id)
        if profile_by_id and profile_by_id.get("username"):
            current_username = profile_by_id.get("username", "").strip()
            logger.info(
                "daily update username changed username=%s -> current=%s platform_user_id=%s",
                username,
                current_username,
                platform_user_id,
            )
            # Retry with current username
            try:
                fetched = fetch_and_combine(current_username, max_pages=max_pages)
            except Exception as retry_e:
                logger.exception("daily update retry failed current_username=%s: %s", current_username, retry_e)
                return {"username": username, "error": str(retry_e)}
            if fetched:
                upload_posts(fetched, primary_account_id, supabase=supabase)
            all_posts = get_posts_by_account_data_id(primary_account_id, supabase=supabase)
            if not all_posts:
                return {
                    "username": username,
                    "snapshot_id": None,
                    "posts_updated": len(fetched),
                    "total_posts": 0,
                    "error": "no posts in DB",
                }
            profile_data = profile_by_id
            account_row = build_account_data_row(
                all_posts,
                origin=DAILY_UPDATE_ORIGIN,
                profile_data=profile_data,
            )
            profile_pic_url = account_row.get("profile_picture_url")
            if profile_pic_url and platform_user_id:
                uploaded_url = upload_profile_picture(
                    profile_pic_url,
                    platform_user_id,
                    supabase=supabase,
                )
                if uploaded_url:
                    account_row["profile_picture_url"] = uploaded_url
            inserted = upload_account_data(account_row, supabase=supabase)
            if platform_user_id and current_username:
                try:
                    update_social_accounts_username_by_platform_user_id(
                        platform_user_id,
                        current_username,
                        supabase=supabase,
                    )
                except Exception as upd_e:
                    logger.warning(
                        "could not update social_accounts username platform_user_id=%s current_username=%s: %s",
                        platform_user_id,
                        current_username,
                        upd_e,
                    )
            return {
                "username": username,
                "current_username": current_username,
                "snapshot_id": str(inserted["id"]),
                "posts_updated": len(fetched),
                "total_posts": len(all_posts),
            }
        # user is null: removed / deactivated
        try:
            update_social_accounts_not_found(username, supabase=supabase)
        except Exception as upd_e:
            logger.warning("could not set social_accounts not_found username=%s: %s", username, upd_e)
        return {"username": username, "error": "404_NOT_FOUND"}
    except Exception as e:
        logger.exception("daily update fetch failed username=%s: %s", username, e)
        return {"username": username, "error": str(e)}

    try:
        if fetched:
            upload_posts(fetched, primary_account_id, supabase=supabase)
        all_posts = get_posts_by_account_data_id(primary_account_id, supabase=supabase)
        if not all_posts:
            return {
                "username": username,
                "snapshot_id": None,
                "posts_updated": len(fetched),
                "total_posts": 0,
                "error": "no posts in DB",
            }
        profile_data = fetch_profile_info(username)
        account_row = build_account_data_row(
            all_posts,
            origin=DAILY_UPDATE_ORIGIN,
            profile_data=profile_data,
        )
        profile_pic_url = account_row.get("profile_picture_url")
        if profile_pic_url and platform_user_id:
            uploaded_url = upload_profile_picture(
                profile_pic_url,
                platform_user_id,
                supabase=supabase,
            )
            if uploaded_url:
                account_row["profile_picture_url"] = uploaded_url
        inserted = upload_account_data(account_row, supabase=supabase)
        return {
            "username": username,
            "snapshot_id": str(inserted["id"]),
            "posts_updated": len(fetched),
            "total_posts": len(all_posts),
        }
    except Exception as e:
        logger.exception("daily update failed username=%s: %s", username, e)
        return {"username": username, "error": str(e)}


def run_daily_update(
    *,
    delay_seconds: int | None = None,
    max_pages: int | None = None,
    origins: list[str] | None = None,
) -> dict[str, Any]:
    """
    List primary accounts, run daily update for each (insert snapshot only),
    with delay between accounts. Returns { "processed": N, "results": [...], "errors": [...] }.
    """
    delay = delay_seconds if delay_seconds is not None else get_delay_seconds()
    pages = max_pages if max_pages is not None else get_max_pages()
    origin_list = origins if origins is not None else get_origins()
    try:
        supabase = get_supabase_client()
    except ValueError as e:
        logger.warning("daily update skipped: %s", e)
        return {"processed": 0, "results": [], "errors": [str(e)]}
    accounts = list_accounts_for_daily_update(origins=origin_list, supabase=supabase)
    if not accounts:
        logger.info("daily update: no accounts to process")
        return {"processed": 0, "results": [], "errors": []}
    # Dedupe by platform_user_id so the same account is never updated twice
    seen_platform_user_ids: set[str] = set()
    to_process: list[dict[str, Any]] = []
    for acc in accounts:
        primary_id = acc.get("id")
        username = acc.get("username")
        platform_user_id = acc.get("platform_user_id") or ""
        if not primary_id or not username:
            continue
        if platform_user_id and platform_user_id in seen_platform_user_ids:
            continue
        if platform_user_id:
            seen_platform_user_ids.add(platform_user_id)
        to_process.append(acc)
    results: list[dict[str, Any]] = []
    errors: list[str] = []
    for i, acc in enumerate(to_process):
        primary_id = acc.get("id")
        username = acc.get("username")
        platform_user_id = acc.get("platform_user_id") or ""
        out = run_daily_update_for_account(
            primary_id,
            username,
            platform_user_id,
            supabase=supabase,
            max_pages=pages,
        )
        results.append(out)
        if out.get("error"):
            errors.append(f"{username}: {out['error']}")
        if i < len(to_process) - 1:
            time.sleep(delay)
    logger.info("daily update completed processed=%s errors=%s", len(results), len(errors))
    return {"processed": len(results), "results": results, "errors": errors}
