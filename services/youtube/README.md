# YouTube Analytics API

A FastAPI-based service for fetching and analyzing YouTube channel data with automatic daily updates.

## Features

- Analyze YouTube channels by username, handle, URL, or channel ID
- Fetch comprehensive channel statistics and video data
- Upload data to Supabase database
- Batch update functionality for all stored accounts
- **Automatic daily updates** - Built-in scheduler runs updates at 2:00 AM daily
- Manual trigger capability for immediate updates

## Setup

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Set up environment variables in a `.env` file:
```env
YOUTUBE_API_KEY=your_youtube_api_key_here
SUPABASE_URL=your_supabase_url_here
SUPABASE_KEY=your_supabase_key_here
API_KEY=your_secret_api_key_here
```

**Important**: The `API_KEY` is required for all API endpoints. This should be a secure, randomly generated string that you'll use to authenticate requests.

## Running the Server

```bash
python main.py
```

The server will start on `http://0.0.0.0:8000` and automatically schedule daily updates at 2:00 AM.

## API Endpoints

All endpoints require Bearer token authentication. Include your API key in the Authorization header:

```
Authorization: Bearer your_secret_api_key_here
```

### Health Check
- **GET** `/health`
- Returns service health status

### Analyze Channel
- **GET** `/analyse/{username}`
- Analyze a YouTube channel by username, handle, URL, or channel ID
- Example: `/analyse/@PewDiePie`

### Update All Channels
- **POST** `/updateall`
- Update statistics for all YouTube accounts in the database

### Scheduler Management
- **GET** `/scheduler/status`
- Check the status of scheduled jobs and next run times
- **POST** `/scheduler/trigger-update`
- Manually trigger the daily update immediately

### Root
- **GET** `/`
- API information and endpoint documentation

## Scheduled Jobs

The API includes a built-in scheduler that automatically runs daily updates:

- **Daily Update**: Runs at 2:00 AM every day
- **Automatic**: No external cron setup required
- **Logging**: All scheduled job activities are logged
- **Manual Trigger**: Can be triggered manually via API endpoint

### Customizing Schedule

To change the schedule time, modify the `CronTrigger` in `main.py`:

```python
# Change hour and minute as needed
CronTrigger(hour=2, minute=0)  # Runs at 2:00 AM
```

## Example Usage

### Using curl:
```bash
# Health check
curl -H "Authorization: Bearer your_secret_api_key_here" http://localhost:8000/health

# Analyze a channel
curl -H "Authorization: Bearer your_secret_api_key_here" http://localhost:8000/analyse/@PewDiePie

# Update all channels
curl -X POST -H "Authorization: Bearer your_secret_api_key_here" http://localhost:8000/updateall

# Check scheduler status
curl -H "Authorization: Bearer your_secret_api_key_here" http://localhost:8000/scheduler/status

# Manually trigger update
curl -X POST -H "Authorization: Bearer your_secret_api_key_here" http://localhost:8000/scheduler/trigger-update
```

### Using Python requests:
```python
import requests

API_KEY = "your_secret_api_key_here"
BASE_URL = "http://localhost:8000"

headers = {"Authorization": f"Bearer {API_KEY}"}

# Health check
response = requests.get(f"{BASE_URL}/health", headers=headers)
print(response.json())

# Check scheduler status
response = requests.get(f"{BASE_URL}/scheduler/status", headers=headers)
print(response.json())

# Manually trigger update
response = requests.post(f"{BASE_URL}/scheduler/trigger-update", headers=headers)
print(response.json())
```

## Alternative: External Cron Job

If you prefer to use external cron instead of the built-in scheduler, you can:

1. **Disable the built-in scheduler** by commenting out the scheduler code in `main.py`
2. **Set up a cron job** on your server:

```bash
# Add to crontab (crontab -e)
0 2 * * * curl -X POST -H "Authorization: Bearer your_secret_api_key_here" http://localhost:8000/updateall
```

## Security

- All endpoints require valid API key authentication
- Use HTTPS in production
- Keep your API key secure and don't commit it to version control
- Consider using environment-specific API keys for different deployments

## Error Handling

The API returns appropriate HTTP status codes:
- `401 Unauthorized`: Invalid or missing API key
- `404 Not Found`: Channel not found
- `500 Internal Server Error`: Server-side errors

## Logging

The scheduler provides detailed logging:
- Startup/shutdown messages
- Daily update execution logs
- Error logging for failed updates
- Manual trigger logs 