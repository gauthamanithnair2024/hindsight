from googleapiclient.discovery import build
import json
from yt_dlp import YoutubeDL
from collections import Counter
from datetime import datetime
import isodate
import os
import requests
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()
API_KEY = os.getenv("YOUTUBE_API_KEY")  # set this in your .env file as YOUTUBE_API_KEY
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

youtube = build("youtube", "v3", developerKey=API_KEY)
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

tokens_used = 0  # Track API quota units used

def update_social_accounts_table(identifier: str, channel_id: str):
    """Update social_accounts table with channel information"""
    try:
        # Try to find a matching record by username/handle
        existing = supabase.table("social_accounts").select("id", "platform_user_id").eq("username", identifier.replace("@", "")).eq("platform", "youtube").execute()
        
        if existing.data:
            record = existing.data[0]
            # If platform_user_id is different or missing, update it
            if record.get("platform_user_id") != channel_id:
                supabase.table("social_accounts").update({"platform_user_id": channel_id}).eq("id", record["id"]).execute()
                print(f"Updated platform_user_id for '{identifier}' to '{channel_id}'")
        else:
            # If no record exists, create a new one
            supabase.table("social_accounts").insert({
                "username": identifier,
                "platform": "youtube",
                "platform_user_id": channel_id
            }).execute()
            print(f"Created new social_accounts record for '{identifier}' with channel_id '{channel_id}'")
            
    except Exception as e:
        print(f"Warning: Could not update social_accounts table for '{identifier}': {e}")

def username_to_uid(username):
    resp = youtube.channels().list(
        part="id",
        forUsername=username
    ).execute()
    if "items" in resp and resp["items"]:
        uid = resp["items"][0]["id"]
        # Update social_accounts table
        update_social_accounts_table(username, uid)
        return uid
    else:
        return None

def resolve_to_channel_id(url_or_handle):
    # If input is a handle, convert to full channel URL
    if url_or_handle.startswith("@"):
        url_or_handle = f"https://www.youtube.com/{url_or_handle}"
    ydl_opts = {
        "skip_download": True,
        "extract_flat": True,
        "force_generic_extractor": False,
        "quiet": True,
        "no_warnings": True,
    }
    with YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url_or_handle, download=False)
    # Try to get channel id from info
    if "channel_id" in info:
        return info["channel_id"]
    if "id" in info:
        return info["id"]
    raise ValueError(f"Could not resolve channel ID from: {url_or_handle}")

def get_channel_id(identifier):
    # If it's a channel ID (starts with UC), return as is
    if identifier.startswith("UC"):
        # Update social_accounts table even for direct channel IDs
        update_social_accounts_table(identifier, identifier)
        return identifier
    # If it's a handle (starts with @) or a URL, use yt-dlp
    if identifier.startswith("@") or identifier.startswith("http"):
        channel_id = resolve_to_channel_id(identifier)
        # Update social_accounts table for handles/URLs
        update_social_accounts_table(identifier, channel_id)
        return channel_id
    # Otherwise, try as legacy username
    return username_to_uid(identifier)

def get_channel_stats(channel_id):
    global tokens_used
    params = {
        "part": "snippet,statistics,contentDetails",
        "id": channel_id,
        "maxResults": 1
    }
    resp = youtube.channels().list(**params).execute()
    tokens_used += 1  # channels().list costs 1 unit
    if "items" not in resp or not resp["items"]:
        raise ValueError(f"No channel found for identifier: {channel_id}. Response: {resp}")
    ch = resp["items"][0]
    stats = ch["statistics"]
    uploads_pl = ch["contentDetails"]["relatedPlaylists"]["uploads"]
    return {
        "title": stats and ch["snippet"]["title"],
        "subscribers": stats.get("subscriberCount"),
        "views": stats.get("viewCount"),
        "videos": stats.get("videoCount"),
        "uploadsPlaylistId": uploads_pl,
        "description": ch["snippet"].get("description"),
        "thumbnails": ch["snippet"].get("thumbnails"),
        "customUrl": ch["snippet"].get("customUrl")
    }

def get_videos_stats(playlist_id, max_videos=None):
    global tokens_used
    # 1) collect video IDs
    vids, token = [], None
    while True:
        resp = youtube.playlistItems().list(
            part="contentDetails",
            playlistId=playlist_id,
            maxResults=50,
            pageToken=token
        ).execute()
        tokens_used += 1  # playlistItems().list costs 1 unit
        vids += [item["contentDetails"]["videoId"] for item in resp["items"]]
        token = resp.get("nextPageToken")
        if not token or (max_videos and len(vids) >= max_videos):
            break
    if max_videos:
        vids = vids[:max_videos]
    # 2) batch‑fetch stats
    stats = []
    for i in range(0, len(vids), 50):
        batch = vids[i : i + 50]
        resp = youtube.videos().list(
            part="snippet,statistics,contentDetails,status",
            id=",".join(batch)
        ).execute()
        tokens_used += 1  # videos().list costs 1 unit
        for v in resp["items"]:
            s = v.get("statistics", {})
            snip = v.get("snippet", {})
            cd = v.get("contentDetails", {})
            status = v.get("status", {})
            stats.append({
                "id": v.get("id"),
                "title": snip.get("title"),
                "description": snip.get("description"),
                "publishedAt": snip.get("publishedAt"),
                "channelTitle": snip.get("channelTitle"),
                "tags": snip.get("tags"),
                "categoryId": snip.get("categoryId"),
                "thumbnails": snip.get("thumbnails"),
                "views": s.get("viewCount"),
                "likes": s.get("likeCount"),
                "dislikes": s.get("dislikeCount"),  # May not be available
                "comments": s.get("commentCount"),
                "duration": cd.get("duration"),
                "dimension": cd.get("dimension"),
                "definition": cd.get("definition"),
                "caption": cd.get("caption"),
                "licensedContent": cd.get("licensedContent"),
                "projection": cd.get("projection"),
                "contentRating": cd.get("contentRating"),
                "privacyStatus": status.get("privacyStatus"),
                "embeddable": status.get("embeddable"),
                "publicStatsViewable": status.get("publicStatsViewable"),
                "madeForKids": status.get("madeForKids"),
                # Add more as needed
            })
    return stats

def cleanup_old_profile_pictures(channel_id, keep_latest=3):
    """Clean up old profile pictures for a channel, keeping only the latest ones"""
    try:
        # List all files for this channel
        files = supabase.storage.from_("profile-pictures").list(path="")
        channel_files = [f for f in files if f.startswith(f"{channel_id}_")]
        
        if len(channel_files) > keep_latest:
            # Sort by timestamp (newest first) and remove old ones
            channel_files.sort(reverse=True)  # Sort by filename (timestamp is first)
            files_to_delete = channel_files[keep_latest:]
            
            for file_to_delete in files_to_delete:
                try:
                    supabase.storage.from_("profile-pictures").remove([file_to_delete])
                    print(f"Cleaned up old profile picture: {file_to_delete}")
                except Exception as e:
                    print(f"Failed to delete old profile picture {file_to_delete}: {e}")
                    
    except Exception as e:
        print(f"Error cleaning up old profile pictures for {channel_id}: {e}")

def download_and_upload_profile_picture(profile_url, channel_id):
    """Download profile picture and upload to Supabase bucket"""
    if not profile_url:
        return None
    
    try:
        # Download the image
        response = requests.get(profile_url, timeout=10)
        response.raise_for_status()
        
        # Generate unique filename with timestamp and hash
        import hashlib
        from datetime import datetime
        
        # Create a hash of the image content for uniqueness
        content_hash = hashlib.md5(response.content).hexdigest()[:8]
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        
        # Extract file extension from URL
        file_extension = profile_url.split('.')[-1].split('?')[0]  # Extract extension from URL
        if file_extension not in ['jpg', 'jpeg', 'png', 'webp']:
            file_extension = 'jpg'  # Default to jpg if extension not recognized
        
        # Create unique filename: channel_id_timestamp_hash.extension
        filename = f"{channel_id}_{timestamp}_{content_hash}.{file_extension}"
        
        # Check if we already have this exact image (same content hash)
        try:
            files = supabase.storage.from_("profile-pictures").list(path="")
            existing_files = [f for f in files if f"{channel_id}_" in f and content_hash in f]
            
            if existing_files:
                # Use the existing file instead of uploading duplicate
                existing_file = existing_files[0]
                public_url = supabase.storage.from_("profile-pictures").get_public_url(existing_file)
                print(f"Using existing profile picture (same content): {public_url}")
                
                # Clean up old profile pictures for this channel
                cleanup_old_profile_pictures(channel_id)
                
                return public_url
        except Exception as e:
            print(f"Warning: Could not check for existing files: {e}")
        
        # Upload to Supabase bucket
        result = supabase.storage.from_("profile-pictures").upload(
            path=filename,
            file=response.content,
            file_options={"content-type": f"image/{file_extension}"}
        )
        
        if result:
            # Get the public URL
            public_url = supabase.storage.from_("profile-pictures").get_public_url(filename)
            print(f"Profile picture uploaded: {public_url}")
            
            # Clean up old profile pictures for this channel
            cleanup_old_profile_pictures(channel_id)
            
            return public_url
        else:
            print("Failed to upload profile picture to Supabase")
            return None
            
    except Exception as e:
        print(f"Error downloading/uploading profile picture: {e}")
        return None

def structure_data_for_db(channel_stats, video_stats ,channel_id=None):
    """Structure the data according to the youtube_account_data table schema"""
    safe_int = lambda x: int(x) if x and str(x).isdigit() else 0
    get_seconds = lambda d: isodate.parse_duration(d).total_seconds() if d else 0
    
    # Basic counts
    total_posts = len(video_stats)
    total_views = sum(safe_int(v["views"]) for v in video_stats)
    total_likes = sum(safe_int(v["likes"]) for v in video_stats)
    total_comments = sum(safe_int(v["comments"]) for v in video_stats)
    
    # Averages
    avg_views = total_views / total_posts if total_posts else 0
    avg_likes = total_likes / total_posts if total_posts else 0
    avg_comments = total_comments / total_posts if total_posts else 0
    
    # Engagement rate
    engagement_rate = (total_likes + total_comments) / total_views if total_views else 0
    
    # Long vs short videos (defining short as < 60 seconds)
    durations = [get_seconds(v["duration"]) for v in video_stats if v["duration"]]
    short_videos = sum(1 for d in durations if d < 60)
    long_videos = len(durations) - short_videos
    
    # Posts by month
    months = [datetime.fromisoformat(v["publishedAt"].replace("Z", "")) for v in video_stats if v["publishedAt"]]
    month_counts = Counter((dt.year, dt.month) for dt in months)
    posts_by_month = {f"{year}-{month:02d}": count for (year, month), count in month_counts.items()}
    
    # Hourly performance
    hour_views = Counter()
    hour_counts = Counter()
    for v in video_stats:
        if v.get("publishedAt"):
            dt = datetime.fromisoformat(v["publishedAt"].replace("Z", ""))
            hour = dt.hour
            views = safe_int(v["views"])
            hour_views[hour] += views
            hour_counts[hour] += 1
    hourly_performance = {str(h): hour_views[h]/hour_counts[h] for h in hour_views if hour_counts[h] > 0}
    
    # Day performance
    day_views = Counter()
    day_counts = Counter()
    for v in video_stats:
        if v.get("publishedAt"):
            dt = datetime.fromisoformat(v["publishedAt"].replace("Z", ""))
            day = dt.strftime("%A")
            views = safe_int(v["views"])
            day_views[day] += views
            day_counts[day] += 1
    day_performance = {day: day_views[day]/day_counts[day] for day in day_views if day_counts[day] > 0}
    
    # Best posting times
    best_hour = max(hourly_performance.items(), key=lambda x: x[1]) if hourly_performance else (None, None)
    best_day = max(day_performance.items(), key=lambda x: x[1]) if day_performance else (None, None)
    best_posting_times = {
        "best_hour": int(best_hour[0]) if best_hour[0] else None,
        "best_day": best_day[0] if best_day[0] else None,
        "best_hour_avg_views": float(best_hour[1]) if best_hour[1] else 0,
        "best_day_avg_views": float(best_day[1]) if best_day[1] else 0
    }
    
    # Growth analysis (cumulative views over time)
    if months:
        sorted_videos = sorted(zip(months, [safe_int(v["views"]) for v in video_stats]), key=lambda x: x[0])
        cum_views = []
        total = 0
        for dt, v in sorted_videos:
            total += v
            cum_views.append({"date": dt.isoformat(), "cumulative_views": total})
        growth_analysis = {"cumulative_views": cum_views}
    else:
        growth_analysis = {}
    
    # Audience insights (placeholder - could be expanded with more data)
    audience_insights = {
        "total_videos_analyzed": total_posts,
        "date_range": {
            "earliest": min(months).isoformat() if months else None,
            "latest": max(months).isoformat() if months else None
        }
    }
    
    # Best hashtags
    tag_views = {}
    tag_counts = {}
    for v in video_stats:
        views = safe_int(v["views"])
        if v.get("tags"):
            for tag in v["tags"]:
                tag_views[tag] = tag_views.get(tag, 0) + views
                tag_counts[tag] = tag_counts.get(tag, 0) + 1
    avg_views_per_tag = {tag: tag_views[tag]/tag_counts[tag] for tag in tag_views if tag_counts[tag] > 0}
    best_hashtags = [{"tag": tag, "avg_views": float(avg)} for tag, avg in sorted(avg_views_per_tag.items(), key=lambda x: x[1], reverse=True)[:10]]
    
    # Top posts (top 10 by views)
    top_posts = sorted(video_stats, key=lambda v: safe_int(v["views"]), reverse=True)[:10]
    
    # Extract username from custom URL or use channel ID
    username = channel_stats.get("customUrl", "").replace("@", "") if channel_stats.get("customUrl") else None
    
    # Get channel ID for profile picture upload
    if not channel_id:
        channel_id = get_channel_id(username)
    
    # Download and upload profile picture
    thumbnails = channel_stats.get("thumbnails", {})
    original_profile_url = thumbnails.get("high", {}).get("url") if thumbnails else None
    profile_picture_url = download_and_upload_profile_picture(original_profile_url, channel_id)
    
    return {
        "platform_user_id": channel_id,
        "username": username,
        "total_posts": total_posts,
        "total_likes": total_likes,
        "total_comments": total_comments,
        "total_views": total_views,
        "long_videos": long_videos,
        "short_videos": short_videos,
        "avg_likes": float(avg_likes),
        "avg_comments": float(avg_comments),
        "avg_views": float(avg_views),
        "engagement_rate": float(engagement_rate),
        "subscriber_count": safe_int(channel_stats.get("subscribers")),
        "posts_by_month": posts_by_month,
        "hourly_performance": hourly_performance,
        "day_performance": day_performance,
        "best_posting_times": best_posting_times,
        "growth_analysis": growth_analysis,
        "audience_insights": audience_insights,
        "best_hashtags": best_hashtags,
        "top_posts": top_posts,
        "raw_posts_json": video_stats,
        "origin": "youtube_hinsight_main",
        "profile_picture_url": profile_picture_url,
        "full_name": channel_stats.get("title"),
        "biography": channel_stats.get("description")
    }

def upload_to_supabase(data):
    """Upload the structured data to Supabase"""
    try:
        # Always insert new record (allow multiple records for same platform_user_id)
        result = supabase.table("youtube_account_data").insert(data).execute()
        print(f"Inserted new record for {data['platform_user_id']}")
        
        return result
    except Exception as e:
        print(f"Error uploading to Supabase: {e}")
        return None

def update_all_accounts():
    """Update stats for all YouTube accounts in the social_accounts table"""
    try:
        # Get all YouTube accounts from social_accounts table
        resp = supabase.table("social_accounts").select("username", "platform_user_id").eq("platform", "youtube").execute()
        
        if not resp.data:
            print("No YouTube accounts found in social_accounts table")
            return
        
        print(f"Found {len(resp.data)} YouTube accounts to update")
        
        for account in resp.data:
            platform_user_id = account.get("platform_user_id")
            username = account.get("username")
            
            if not platform_user_id:
                print(f"Skipping account {username}: no platform_user_id")
                continue
            
            print(f"\nProcessing account: {username} ({platform_user_id})")
            
            try:
                # Fetch channel stats
                ch_stats = get_channel_stats(platform_user_id)
                video_stats = get_videos_stats(ch_stats["uploadsPlaylistId"])
                
                # Structure data for database
                structured_data = structure_data_for_db(ch_stats, video_stats)
                
                # Upload to Supabase
                upload_result = upload_to_supabase(structured_data)
                if upload_result:
                    print(f"✓ Successfully updated {username}")
                else:
                    print(f"✗ Failed to update {username}")
                    
            except Exception as e:
                print(f"✗ Error processing {username}: {e}")
                continue
        
        print(f"\nCompleted updating {len(resp.data)} accounts")
        
    except Exception as e:
        print(f"Error in update_all_accounts: {e}")

# if __name__ == "__main__":
#     import sys
    
#     if len(sys.argv) > 1 and sys.argv[1] == "--update-all":
#         # Update all accounts
#         print("Updating all YouTube accounts...")
#         update_all_accounts()
#     else:
#         # Single account processing
#         channel_input = input("Enter YouTube channel handle, URL, username, or channel ID: ").strip()
#         channel_id = get_channel_id(channel_input)
#         if not channel_id:
#             raise ValueError(f"Could not resolve channel ID for: {channel_input}")
        
#         print(f"Fetching data for channel: {channel_id}")
#         ch_stats = get_channel_stats(channel_id)
#         video_stats = get_videos_stats(ch_stats["uploadsPlaylistId"])
        
#         print(f"YouTube Data API quota units (tokens) used: {tokens_used}")
        
#         # Structure data for database
#         print("\nStructuring data for database...")
#         structured_data = structure_data_for_db(ch_stats, video_stats)
        
#         # Upload to Supabase
#         print("Uploading to Supabase...")
#         upload_result = upload_to_supabase(structured_data)
#         if upload_result:
#             print("Successfully uploaded to Supabase!")
#         else:
#             print("Failed to upload to Supabase")
        
#         print("Data processing complete!") 