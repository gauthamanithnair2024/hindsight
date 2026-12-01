from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import asyncio
import uvicorn
from typing import Optional
import sys
import os
from dotenv import load_dotenv
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
import logging

# Load environment variables
load_dotenv()

# Import functions from the existing script
from youtube_channel_full_report import (
    get_channel_id, 
    get_channel_stats, 
    get_videos_stats, 
    structure_data_for_db, 
    upload_to_supabase,
    update_all_accounts
)

# API Key configuration
API_KEY = os.getenv("API_KEY")
if not API_KEY:
    raise ValueError("API_KEY environment variable is required")

# Security scheme
security = HTTPBearer()

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize scheduler
scheduler = AsyncIOScheduler()

async def verify_api_key(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Verify the API key from the Authorization header"""
    if credentials.credentials != API_KEY:
        raise HTTPException(
            status_code=401,
            detail="Invalid API key",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return credentials.credentials

async def scheduled_update_all():
    """Scheduled task to update all YouTube accounts"""
    try:
        logger.info("Starting scheduled daily update of all YouTube accounts")
        update_all_accounts()
        logger.info("Scheduled daily update completed successfully")
    except Exception as e:
        logger.error(f"Error in scheduled daily update: {str(e)}")

app = FastAPI(
    title="YouTube Analytics API",
    description="API for fetching and analyzing YouTube channel data",
    version="1.0.0"
)

@app.on_event("startup")
async def start_scheduler():
    """Start the scheduler when the app starts"""
    # Schedule daily update at 2:00 AM (you can change this time)
    scheduler.add_job(
        scheduled_update_all,
        CronTrigger(hour=2, minute=0),  # Runs at 2:00 AM daily
        id="daily_update",
        name="Daily YouTube accounts update",
        replace_existing=True
    )
    scheduler.start()
    logger.info("Scheduler started - daily update scheduled for 2:00 AM")

@app.on_event("shutdown")
async def shutdown_scheduler():
    """Shutdown the scheduler when the app stops"""
    scheduler.shutdown()
    logger.info("Scheduler shutdown")

@app.get("/health", dependencies=[Depends(verify_api_key)])
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "service": "youtube-analytics-api"}

@app.get("/analyse/{username}", dependencies=[Depends(verify_api_key)])
async def analyse_channel(username: str):
    """Analyze a YouTube channel by username, handle, URL, or channel ID"""
    logger.info(f"🚀 Starting analysis for channel: {username}")
    
    try:
        # Step 1: Resolve channel ID
        logger.info(f"📋 Step 1: Resolving channel ID for '{username}'")
        channel_id = get_channel_id(username)
        if not channel_id:
            logger.error(f"❌ Failed to resolve channel ID for: {username}")
            raise HTTPException(status_code=404, detail=f"Could not resolve channel ID for: {username}")
        
        logger.info(f"✅ Channel ID resolved: {channel_id}")
        
        # Step 2: Fetch channel stats
        logger.info(f"📊 Step 2: Fetching channel statistics for {channel_id}")
        try:
            ch_stats = get_channel_stats(channel_id)
            logger.info(f"✅ Channel stats fetched successfully")
            logger.info(f"   - Title: {ch_stats.get('title', 'N/A')}")
            logger.info(f"   - Subscribers: {ch_stats.get('subscribers', 'N/A')}")
            logger.info(f"   - Views: {ch_stats.get('views', 'N/A')}")
            logger.info(f"   - Videos: {ch_stats.get('videos', 'N/A')}")
        except Exception as e:
            logger.error(f"❌ Failed to fetch channel stats: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Failed to fetch channel statistics: {str(e)}")
        
        # Step 3: Fetch video stats
        logger.info(f"🎬 Step 3: Fetching video statistics for playlist: {ch_stats['uploadsPlaylistId']}")
        try:
            video_stats = get_videos_stats(ch_stats["uploadsPlaylistId"])
            logger.info(f"✅ Video stats fetched successfully")
            logger.info(f"   - Total videos analyzed: {len(video_stats)}")
            
            if video_stats:
                # Log some video statistics
                total_views = sum(int(v.get("views", 0)) for v in video_stats if v.get("views"))
                total_likes = sum(int(v.get("likes", 0)) for v in video_stats if v.get("likes"))
                logger.info(f"   - Total video views: {total_views:,}")
                logger.info(f"   - Total video likes: {total_likes:,}")
        except Exception as e:
            logger.error(f"❌ Failed to fetch video stats: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Failed to fetch video statistics: {str(e)}")
        
        # Step 4: Structure data for database
        logger.info(f"🏗️ Step 4: Structuring data for database")
        try:
            structured_data = structure_data_for_db(ch_stats, video_stats , channel_id)
            logger.info(f"✅ Data structured successfully")
            logger.info(f"   - Platform User ID: {structured_data.get('platform_user_id')}")
            logger.info(f"   - Username: {structured_data.get('username')}")
            logger.info(f"   - Total Posts: {structured_data.get('total_posts')}")
            logger.info(f"   - Total Views: {structured_data.get('total_views'):,}")
            logger.info(f"   - Engagement Rate: {structured_data.get('engagement_rate', 0):.4f}")
        except Exception as e:
            logger.error(f"❌ Failed to structure data: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Failed to structure data: {str(e)}")
        
        # Step 5: Upload to Supabase
        logger.info(f"💾 Step 5: Uploading data to Supabase")
        try:
            upload_result = upload_to_supabase(structured_data)
            
            if upload_result:
                logger.info(f"✅ Data uploaded to Supabase successfully")
                logger.info(f"   - Record ID: {upload_result.data[0].get('id') if upload_result.data else 'N/A'}")
            else:
                logger.error(f"❌ Failed to upload data to Supabase")
                raise HTTPException(status_code=500, detail="Failed to upload data to Supabase")
                
        except Exception as e:
            logger.error(f"❌ Error during Supabase upload: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Failed to upload data to Supabase: {str(e)}")
        
        # Success response
        logger.info(f"🎉 Analysis completed successfully for {username}")
        logger.info(f"   - Channel ID: {channel_id}")
        logger.info(f"   - Total processing time: [calculated in response]")
        
        return {
            "success": True,
            "message": f"Successfully analyzed and uploaded data for {username}",
            "channel_id": channel_id,
            "analysis_summary": {
                "channel_title": ch_stats.get("title"),
                "subscribers": ch_stats.get("subscribers"),
                "total_videos": len(video_stats),
                "total_views": structured_data.get("total_views"),
                "engagement_rate": structured_data.get("engagement_rate")
            },
            "data": structured_data
        }
            
    except HTTPException:
        logger.error(f"❌ HTTP Exception occurred during analysis of {username}")
        raise
    except Exception as e:
        logger.error(f"❌ Unexpected error during analysis of {username}: {str(e)}")
        logger.error(f"   Error type: {type(e).__name__}")
        import traceback
        logger.error(f"   Traceback: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error analyzing channel: {str(e)}")

@app.post("/updateall", dependencies=[Depends(verify_api_key)])
async def update_all_channels():
    """Update stats for all YouTube accounts in the social_accounts table"""
    try:
        # Run the update_all_accounts function
        update_all_accounts()
        
        return {
            "success": True,
            "message": "Batch update completed successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error in batch update: {str(e)}")

@app.get("/scheduler/status", dependencies=[Depends(verify_api_key)])
async def get_scheduler_status():
    """Get the status of scheduled jobs"""
    jobs = []
    for job in scheduler.get_jobs():
        jobs.append({
            "id": job.id,
            "name": job.name,
            "next_run_time": str(job.next_run_time),
            "trigger": str(job.trigger)
        })
    
    return {
        "scheduler_running": scheduler.running,
        "jobs": jobs
    }

@app.post("/scheduler/trigger-update", dependencies=[Depends(verify_api_key)])
async def trigger_manual_update():
    """Manually trigger the daily update"""
    try:
        await scheduled_update_all()
        return {
            "success": True,
            "message": "Manual update triggered and completed successfully"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error in manual update: {str(e)}")

@app.get("/", dependencies=[Depends(verify_api_key)])
async def root():
    """Root endpoint with API information"""
    return {
        "message": "YouTube Analytics API",
        "endpoints": {
            "health": "/health",
            "analyse": "/analyse/{username}",
            "update_all": "/updateall",
            "scheduler_status": "/scheduler/status",
            "trigger_update": "/scheduler/trigger-update"
        },
        "usage": {
            "analyse": "GET /analyse/{username} - Analyze a YouTube channel (username, handle, URL, or channel ID)",
            "update_all": "POST /updateall - Update all YouTube accounts from social_accounts table",
            "scheduler_status": "GET /scheduler/status - Check scheduled jobs status",
            "trigger_update": "POST /scheduler/trigger-update - Manually trigger daily update",
            "health": "GET /health - Health check"
        },
        "authentication": "All endpoints require Bearer token authentication with API_KEY",
        "scheduled_jobs": "Daily update runs automatically at 2:00 AM"
    }

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8080) 