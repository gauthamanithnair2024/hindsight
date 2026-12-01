from fastapi import FastAPI, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import Optional, Dict, Any
import logging
import asyncio
from datetime import datetime, timezone, timedelta
from contextlib import asynccontextmanager
import pytz
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from helpers.logging_config import setup_logging
from helpers import (
    batch_update_all_tiktok_accounts,
    initialise_account,
    update_account,
    TikTokDatabaseClient,
    TikTokPostsClient,
    TikTokScraper,
)
import os
# Configure logging (stdout, consistent severity)
setup_logging()

logger = logging.getLogger(__name__)

# Initialize scheduler
scheduler = AsyncIOScheduler()

# IST timezone
IST = pytz.timezone('Asia/Kolkata')

async def scheduled_batch_update():
    """
    Scheduled function to run batch update at 2AM IST daily.
    """
    logger.info("🕐 Scheduled batch update triggered at 2AM IST")
    try:
        await asyncio.to_thread(batch_update_all_tiktok_accounts)
        logger.info("✅ Scheduled batch update completed successfully")
    except Exception as e:
        logger.error(f"❌ Scheduled batch update failed: {e}", exc_info=True)

def setup_cron_job():
    """
    Setup the cron job to run batch update daily at 2AM IST.
    """
    try:
        # Add cron job for 2AM IST daily
        scheduler.add_job(
            scheduled_batch_update,
            trigger=CronTrigger(hour=2, minute=0, timezone=IST),
            id='daily_batch_update',
            name='Daily TikTok Batch Update at 2AM IST',
            replace_existing=True
        )
        
        logger.info("📅 Cron job scheduled: Daily batch update at 2AM IST")
        
        # Start the scheduler
        scheduler.start()
        logger.info("🚀 Scheduler started successfully")
        
    except Exception as e:
        logger.error(f"❌ Failed to setup cron job: {e}", exc_info=True)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Lifespan context manager for FastAPI startup and shutdown events.
    """
    # Startup
    logger.info("🚀 Starting TikTok Apify Hindsight Server")
    setup_cron_job()
    yield
    # Shutdown
    logger.info("🛑 Shutting down TikTok Apify Hindsight Server")
    if scheduler.running:
        scheduler.shutdown()
        logger.info("📅 Scheduler stopped")

# Initialize FastAPI app
app = FastAPI(
    title="TikTok Apify Hindsight Server",
    description="A FastAPI server for TikTok data scraping and analytics",
    version="1.0.0",
    lifespan=lifespan
)

# Pydantic models for request/response
class AddAccountRequest(BaseModel):
    username: str
    platform_user_id: Optional[str] = None
    action: str = "update"  # "initialize" or "update"


class HealthResponse(BaseModel):
    status: str
    message: str
    timestamp: str
    database_status: str
    apify_status: str


class AddAccountResponse(BaseModel):
    status: str
    message: str
    username: str
    platform_user_id: Optional[str] = None
    action: str


class BatchUpdateResponse(BaseModel):
    status: str
    message: str


class CronJobInfo(BaseModel):
    id: str
    name: Optional[str] = None
    next_run_time: Optional[str] = None
    trigger: str


class CronStatusResponse(BaseModel):
    scheduler_running: bool
    jobs: list
    total_jobs: int


@app.get(
    "/health",
    response_model=HealthResponse,
    summary="Health check",
    description="Verify server and dependencies (Supabase, Apify). Returns healthy if both are connected.",
    tags=["Health"],
)
async def check_health():
    logger.info("Health check requested")
    
    try:
        # Check database connection
        try:
            db_client = TikTokDatabaseClient()
            # Simple query to test connection
            db_client.supabase.table("tiktok_account_data").select("id").limit(1).execute()
            database_status = "connected"
        except Exception as e:
            logger.error(f"Database health check failed: {e}")
            database_status = f"error: {str(e)}"
        
        # Check Apify connection
        try:
            scraper = TikTokScraper()
            apify_status = "connected"
        except Exception as e:
            logger.error(f"Apify health check failed: {e}")
            apify_status = f"error: {str(e)}"
        
        # Determine overall status
        overall_status = "healthy" if database_status == "connected" and apify_status == "connected" else "unhealthy"
        
        return HealthResponse(
            status=overall_status,
            message="Server is running" if overall_status == "healthy" else "Server has issues",
            timestamp=datetime.now().isoformat(),
            database_status=database_status,
            apify_status=apify_status
        )
        
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        raise HTTPException(status_code=500, detail=f"Health check failed: {str(e)}")

@app.post(
    "/add-account",
    response_model=AddAccountResponse,
    summary="Add or update account",
    description="Start initialization or update of a TikTok account. Runs in background. Use action 'initialize' for new accounts or 'update' with platform_user_id for existing ones.",
    tags=["Accounts"],
)
async def add_account(request: AddAccountRequest, background_tasks: BackgroundTasks):
    logger.info(f"Add account request received: {request.username}, action: {request.action}")
    
    try:
        username = request.username.strip().lstrip('@')
        
        if not username:
            raise HTTPException(status_code=400, detail="Username cannot be empty")
        
        if request.action == "initialize":
            # Initialize new account
            logger.info(f"Initializing new account: @{username}")
            background_tasks.add_task(initialise_account, username)
            
            return AddAccountResponse(
                status="accepted",
                message=f"Account initialization started for @{username}",
                username=username,
                platform_user_id=request.platform_user_id,
                action="initialize"
            )
            
        elif request.action == "update":
            # Update existing account
            if not request.platform_user_id:
                raise HTTPException(status_code=400, detail="platform_user_id is required for update action")
            
            logger.info(f"Updating account: @{username} (ID: {request.platform_user_id})")
            background_tasks.add_task(update_account, username, request.platform_user_id)
            
            return AddAccountResponse(
                status="accepted",
                message=f"Account update started for @{username}",
                username=username,
                platform_user_id=request.platform_user_id,
                action="update"
            )
            
        else:
            raise HTTPException(status_code=400, detail="Invalid action. Use 'initialize' or 'update'")
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Add account failed for @{request.username}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to process account: {str(e)}")

@app.post(
    "/batch-update",
    response_model=BatchUpdateResponse,
    summary="Trigger batch update",
    description="Start a batch update for all active TikTok accounts (from social_accounts). Runs in background.",
    tags=["Accounts"],
)
async def batch_update(background_tasks: BackgroundTasks):
    logger.info("Batch update requested")
    try:
        background_tasks.add_task(batch_update_all_tiktok_accounts)
        return BatchUpdateResponse(
            status="accepted",
            message="Batch update started for all active TikTok accounts",
        )
    except Exception as e:
        logger.error(f"Batch update failed: {e}")
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")

@app.get(
    "/cron-status",
    response_model=CronStatusResponse,
    summary="Cron status",
    description="Return status of the scheduler and list of scheduled jobs (e.g. daily 2AM IST batch update).",
    tags=["Scheduler"],
)
async def cron_status():
    logger.info("Cron status requested")
    try:
        jobs = scheduler.get_jobs()
        job_info = []
        for job in jobs:
            job_info.append({
                "id": job.id,
                "name": job.name,
                "next_run_time": job.next_run_time.isoformat() if job.next_run_time else None,
                "trigger": str(job.trigger),
            })
        return CronStatusResponse(
            scheduler_running=scheduler.running,
            jobs=job_info,
            total_jobs=len(jobs),
        )
    except Exception as e:
        logger.error(f"Cron status check failed: {e}")
        raise HTTPException(status_code=500, detail=f"Cron status check failed: {str(e)}")

@app.get(
    "/",
    summary="API info",
    description="Root endpoint with server name, version, and list of available endpoints.",
    tags=["Health"],
)
async def root():
    return {
        "message": "TikTok Apify Hindsight Server",
        "version": "1.0.0",
        "endpoints": {
            "health": "/health",
            "add_account": "/add-account",
            "batch_update": "/batch-update",
            "cron_status": "/cron-status",
            "docs": "/docs"
        }
    }


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8080))
    uvicorn.run(app, host="0.0.0.0", port=port)
