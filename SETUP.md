# Email Scheduler - Setup Guide

## Prerequisites

- Node.js 18+ (https://nodejs.org)
- Docker & Docker Compose (https://www.docker.com)
- Git
- Ethereal Email account (https://ethereal.email) - for SMTP testing

## Quick Start (5 minutes)

### 1. Start Infrastructure

```bash
# From project root
docker-compose up -d

# Verify containers are running
docker-compose ps
```

### 2. Setup Backend

```bash
cd backend
cp .env.example .env

# Edit .env and add Ethereal credentials
# ETHEREAL_EMAIL=your-email@ethereal.email
# ETHEREAL_PASSWORD=your-password

npm install
npm run dev

# You should see:
# ✅ Email Scheduler running on http://localhost:3000
```

### 3. Setup Frontend (in a new terminal)

```bash
cd frontend
cp .env.example .env.local

npm install
npm run dev

# You should see:
# ▲ Next.js 14.0.0
# - ready on http://localhost:3001
```

### 4. Open Dashboard

Open [http://localhost:3001](http://localhost:3001) in your browser

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (Next.js)                       │
│                  React Dashboard + Auth UI                   │
│              TypeScript + Tailwind CSS + Next.js             │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP/REST
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  Backend API (Express.js)                    │
│                                                               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  Routes: POST /api/emails/schedule                  │    │
│  │  Routes: GET /api/emails/scheduled                  │    │
│  │  Routes: GET /api/emails/sent                       │    │
│  └─────────────────────────────────────────────────────┘    │
│                           │                                   │
│                    ┌──────┼──────┐                            │
│                    ▼      ▼      ▼                            │
│  ┌──────────┐  ┌──────┐  ┌────┐  ┌──────────────────┐        │
│  │  Routes  │  │Queue │  │DB  │  │ Email Sender     │        │
│  │          │  │      │  │    │  │ (Ethereal SMTP)  │        │
│  └──────────┘  └──────┘  └────┘  └──────────────────┘        │
└─────────────────┬──────────┬──────────────┬────────────────┘
                  │          │              │
        ┌─────────▼──┐ ┌────▼────┐  ┌────▼──────┐
        │   Redis    │ │   PG    │  │  Ethereal │
        │   BullMQ   │ │         │  │   Email   │
        │   (Queue)  │ │ (Data)  │  │  (SMTP)   │
        └────────────┘ └─────────┘  └───────────┘
```

## Rate Limiting Strategy

### How It Works

**Global Rate Limit**: Max emails per hour (configurable)
- Tracked using Redis + PostgreSQL counters
- Safe for multi-instance deployments
- Key: `sender_email + hour_window`
- When exceeded: Job reschedules to next hour (not dropped)

**Delay Between Emails**: Minimum ms between sends
- Prevents provider throttling
- Applied during job processing

**Worker Concurrency**: Parallel job processing
- Configured worker processes
- Rate limiting still applies globally

### Example Configuration

```env
MAX_EMAILS_PER_HOUR=100              # Global limit
WORKER_CONCURRENCY=5                 # 5 parallel workers
MIN_DELAY_BETWEEN_EMAILS_MS=1000    # 1 second between sends

# With this config:
# - Max throughput: 5 jobs × (1/1sec) = 5 emails/second
# - Hour limit: 100 emails max
# - If 1000 emails scheduled: 900 get rescheduled to next hour
```

## API Usage Examples

### Schedule Emails

```bash
curl -X POST http://localhost:3000/api/emails/schedule \
  -H "Content-Type: application/json" \
  -d '{
    "recipients": ["user1@example.com", "user2@example.com"],
    "senderEmail": "from@example.com",
    "subject": "Hello!",
    "body": "<h1>Welcome</h1><p>This is a test email.</p>",
    "startTime": "2024-02-01T10:00:00Z",
    "delayBetweenEmailsMs": 2000,
    "hourlyLimit": 100
  }'

# Response (202 Accepted)
{
  "message": "Emails scheduled successfully",
  "count": 2,
  "jobIds": ["uuid-1", "uuid-2"],
  "startTime": "2024-02-01T10:00:00.000Z",
  "delayBetweenEmailsMs": 2000
}
```

### Get Scheduled Emails

```bash
curl http://localhost:3000/api/emails/scheduled?limit=50&offset=0

# Response (200)
{
  "emails": [
    {
      "id": 1,
      "job_id": "uuid-1",
      "recipient_email": "user@example.com",
      "sender_email": "from@example.com",
      "subject": "Hello!",
      "body": "<h1>Welcome</h1>",
      "scheduled_time": "2024-02-01T10:00:00Z",
      "status": "pending",
      "created_at": "2024-01-31T10:00:00Z"
    }
  ],
  "pagination": {
    "limit": 50,
    "offset": 0,
    "total": 100
  }
}
```

### Get Sent Emails

```bash
curl http://localhost:3000/api/emails/sent?limit=50&offset=0

# Response (200)
{
  "emails": [
    {
      "id": 1,
      "job_id": "uuid-1",
      "recipient_email": "user@example.com",
      "sender_email": "from@example.com",
      "subject": "Hello!",
      "body": "<h1>Welcome</h1>",
      "sent_time": "2024-02-01T10:00:00Z",
      "status": "sent",
      "ethereal_message_id": "<msg-id@ethereal>",
      "created_at": "2024-01-31T10:00:00Z"
    }
  ],
  "pagination": {
    "limit": 50,
    "offset": 0,
    "total": 50
  }
}
```

### Get Stats

```bash
curl http://localhost:3000/api/emails/stats

# Response (200)
{
  "stats": {
    "pending": 50,
    "sent": 100,
    "failed": 2
  }
}
```

## Debugging

### Check if services are running

```bash
# Backend running?
curl http://localhost:3000/health

# Frontend running?
curl http://localhost:3001

# Redis running?
redis-cli ping

# PostgreSQL running?
docker-compose exec postgres psql -U postgres -d email_scheduler -c "SELECT COUNT(*) FROM scheduled_emails;"
```

### View logs

```bash
# Backend logs (if running with npm run dev)
# Check terminal window

# Docker logs
docker-compose logs -f postgres
docker-compose logs -f redis

# Frontend logs (if running with npm run dev)
# Check terminal window
```

### Common Issues

**Issue**: "connect ECONNREFUSED 127.0.0.1:6379"
- Solution: Check Redis is running: `docker-compose ps`

**Issue**: "FATAL: remaining connection slots reserved for non-replication superuser connections"
- Solution: Increase PostgreSQL connections or close other connections

**Issue**: Emails not sending
- Check Ethereal credentials in `.env`
- Verify scheduled time is in the future
- Check backend logs for SMTP errors

## Performance Tuning

### Increase Throughput

```env
# Option 1: More workers
WORKER_CONCURRENCY=10

# Option 2: Lower delay
MIN_DELAY_BETWEEN_EMAILS_MS=500

# Option 3: Higher hourly limit
MAX_EMAILS_PER_HOUR=500

# Use cautiously - email providers may throttle!
```

### Optimize Database

```sql
-- Check indexes
SELECT indexname FROM pg_indexes WHERE tablename = 'scheduled_emails';

-- Add missing indexes
CREATE INDEX idx_scheduled_emails_status ON scheduled_emails(status);
CREATE INDEX idx_rate_limit_sender_hour ON email_rate_limit_counters(sender_email, hour_window);
```

## Production Deployment

### Before deploying:

1. ✅ Use managed PostgreSQL (AWS RDS, Heroku, etc.)
2. ✅ Use managed Redis (AWS ElastiCache, Upstash, etc.)
3. ✅ Enable SSL/TLS
4. ✅ Use environment secrets
5. ✅ Add authentication to API
6. ✅ Setup monitoring & alerting
7. ✅ Database backups
8. ✅ Multi-instance workers (load balanced)

### Example: Deploy to Railway

```bash
# Create account at railway.app

# Add PostgreSQL plugin
# Add Redis plugin

# Deploy backend
git push origin main

# Set env vars via Railway dashboard
# - DATABASE_URL (from PostgreSQL plugin)
# - REDIS_URL (from Redis plugin)
# - ETHEREAL_EMAIL, ETHEREAL_PASSWORD
```

### Example: Deploy Frontend to Vercel

```bash
# Create account at vercel.com

vercel deploy

# Set env vars via Vercel dashboard
# - NEXT_PUBLIC_API_URL (backend URL)
```

## Testing with Load

### Test 1000 emails

1. Open frontend
2. Create CSV with 1000 emails
3. Upload to compose form
4. Set start time to now
5. Click Schedule
6. Monitor dashboard as emails process

### Expected behavior

- First hour: processes up to MAX_EMAILS_PER_HOUR
- Second hour: processes next batch
- Total time: 10+ hours with default config
- Zero duplicate sends
- All emails tracked in database

## Support & Documentation

- **API Docs**: See backend/src/routes.ts
- **Database**: See backend/src/database.ts
- **Queue Logic**: See backend/src/queue.ts
- **Rate Limiting**: See backend/src/rate-limit.ts
- **Frontend**: See frontend/components/

## License

MIT
