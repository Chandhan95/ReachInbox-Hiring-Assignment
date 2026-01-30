# 📧 Email Scheduler - Production-Grade System

A full-stack email scheduling service inspired by ReachInbox's core infrastructure. Built with **TypeScript**, **Express.js**, **BullMQ**, **Redis**, **PostgreSQL**, and **Next.js**.

## 🎯 Features

✅ **Job-Based Scheduling** - BullMQ + Redis for persistent, distributed job scheduling (no cron jobs)
✅ **Rate Limiting** - Global and per-sender rate limiting with Redis-backed counters
✅ **Concurrency Control** - Configurable worker concurrency for parallel email processing
✅ **Email Delays** - Minimum delay between individual email sends to mimic provider throttling
✅ **Server Restart Safety** - All scheduled jobs persist and resume after restart
✅ **Idempotent Processing** - Prevents duplicate email sends
✅ **Frontend Dashboard** - React/Next.js UI for scheduling and tracking emails
✅ **Real SMTP** - Ethereal Email for realistic email sending simulation
✅ **Docker Ready** - PostgreSQL + Redis via Docker Compose

## 🏗 Architecture

### Backend Stack
- **Framework**: Express.js + TypeScript
- **Job Queue**: BullMQ (with Redis backend)
- **Database**: PostgreSQL with connection pooling
- **Email**: Ethereal Email (SMTP)
- **Rate Limiting**: Redis-backed counters for multi-instance safety

### Frontend Stack
- **Framework**: Next.js + TypeScript
- **Styling**: Tailwind CSS
- **State**: React hooks + Context
- **API Client**: Axios with types
- **Auth**: Demo Google OAuth implementation

## 📋 Prerequisites

- **Node.js** 18+ (with npm or yarn)
- **Docker** & **Docker Compose** (or install PostgreSQL + Redis manually)
- **Git**

## 🚀 Quick Start

### 1. Clone and Setup

```bash
# Clone repository
git clone <repo-url>
cd email-scheduler

# Copy environment files
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

### 2. Start Infrastructure

```bash
# Start PostgreSQL + Redis
docker-compose up -d

# Verify containers
docker-compose ps
```

### 3. Setup Backend

```bash
cd backend

# Install dependencies
npm install

# Start development server (with auto-reload)
npm run dev

# Server starts on http://localhost:3000
```

### 4. Setup Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev

# Dashboard opens at http://localhost:3001
```

## ⚙️ Configuration

### Backend Environment Variables

```env
# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/email_scheduler

# Redis
REDIS_URL=redis://localhost:6379

# Server
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:3001

# Email (Ethereal test account - sign up at ethereal.email)
ETHEREAL_EMAIL=your-test-email@ethereal.email
ETHEREAL_PASSWORD=your-test-password

# Queue Configuration
MAX_EMAILS_PER_HOUR=100              # Global rate limit
WORKER_CONCURRENCY=5                # Parallel jobs per worker
MIN_DELAY_BETWEEN_EMAILS_MS=1000    # Delay between individual sends
```

### Frontend Environment Variables

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_google_client_id
```

## 🔄 How It Works

### Email Scheduling Flow

```
1. User submits compose form (recipients, subject, body, start time)
2. Frontend sends POST /api/emails/schedule
3. Backend stores emails in database with "pending" status
4. BullMQ creates delayed jobs for each email
5. Jobs are processed by workers at scheduled times
6. Rate limiting is checked before each send
7. Email is sent via Ethereal SMTP
8. Job is moved to sent_emails table
9. Frontend fetches from API and displays in dashboard
```

### Rate Limiting Strategy

**Global Rate Limit (per hour)**:
- Configured via `MAX_EMAILS_PER_HOUR` (default: 100)
- Tracked using Redis-backed database counters keyed by `sender_email + hour_window`
- **Safe across multiple worker instances** - uses database transaction lock
- When limit exceeded: Jobs are **rescheduled to next hour** (not dropped)

**Per-Email Delay**:
- Minimum `MIN_DELAY_BETWEEN_EMAILS_MS` between individual sends (default: 1000ms)
- Applied in worker before each email send
- Prevents provider throttling issues

**Worker Concurrency**:
- Configured via `WORKER_CONCURRENCY` (default: 5)
- BullMQ processes up to N emails in parallel
- Safe with rate limiting - overall throughput still limited by hourly cap

### Persistence & Restart Handling

1. **Job Persistence**: All jobs stored in Redis by BullMQ
2. **Database Records**: Email metadata in PostgreSQL with status tracking
3. **Restart Safety**: 
   - Worker reconnects to Redis queue on startup
   - Pending jobs in Redis are re-processed
   - Completed jobs marked in database (not reprocessed)
   - Uses `removeOnComplete: true` for cleanup

## 📊 Database Schema

### scheduled_emails
```sql
- id (PK)
- job_id (UUID, unique)
- recipient_email
- sender_email
- subject
- body
- scheduled_time
- status (pending, processing, sent, failed)
- error_message (optional)
- created_at, updated_at
```

### sent_emails
```sql
- id (PK)
- job_id (UUID, unique)
- recipient_email
- sender_email
- subject
- body
- sent_time
- status (sent, failed)
- ethereal_message_id (Ethereal's message ID)
- error_message (optional)
- created_at, updated_at
```

### email_rate_limit_counters
```sql
- id (PK)
- sender_email
- hour_window (format: YYYY-M-D-H)
- count
- created_at, updated_at
- Unique constraint: (sender_email, hour_window)
```

## 🔌 API Endpoints

### Schedule Emails
```http
POST /api/emails/schedule
Content-Type: application/json

{
  "recipients": ["user@example.com"],
  "senderEmail": "from@example.com",
  "subject": "Hello",
  "body": "<h1>Content</h1>",
  "startTime": "2024-01-31T10:00:00Z",
  "delayBetweenEmailsMs": 2000,
  "hourlyLimit": 100
}

Response (202 Accepted):
{
  "message": "Emails scheduled successfully",
  "count": 1,
  "jobIds": ["uuid-1"]
}
```

### Get Scheduled Emails
```http
GET /api/emails/scheduled?limit=50&offset=0

Response (200):
{
  "emails": [...],
  "pagination": {
    "limit": 50,
    "offset": 0,
    "total": 100
  }
}
```

### Get Sent Emails
```http
GET /api/emails/sent?limit=50&offset=0

Response (200):
{
  "emails": [...],
  "pagination": {
    "limit": 50,
    "offset": 0,
    "total": 50
  }
}
```

### Get Stats
```http
GET /api/emails/stats

Response (200):
{
  "stats": {
    "pending": 10,
    "sent": 50,
    "failed": 2
  }
}
```

## 🎨 Frontend Features

### Dashboard Pages

1. **Login Page**
   - Demo auth with name/email input (Google OAuth ready)
   - Shows user info after login

2. **Dashboard**
   - Tabs: Scheduled Emails | Sent Emails
   - Compose button for new emails
   - Auto-refresh tables

3. **Compose Modal**
   - Email form (subject, body, sender)
   - CSV file upload for recipients
   - Scheduling options (start time, delays, limits)
   - Real-time recipient count

4. **Tables**
   - Scheduled emails with status & timing
   - Sent emails with delivery status
   - Pagination support
   - Empty states & loading indicators

## 🧪 Testing

### Manual Testing Flow

```bash
# 1. Start all services
docker-compose up -d
cd backend && npm run dev
cd frontend && npm run dev

# 2. Open http://localhost:3001
# 3. Demo login with test credentials
# 4. Click "Compose New Email"
# 5. Upload CSV or enter emails manually
# 6. Set start time (now or future)
# 7. Click "Schedule Emails"
# 8. View in Scheduled tab
# 9. As time passes, emails move to Sent tab
```

### Test with Ethereal

1. Create test account at [ethereal.email](https://ethereal.email)
2. Update `ETHEREAL_EMAIL` and `ETHEREAL_PASSWORD` in `.env`
3. All emails sent will have Ethereal preview URLs in logs

### Load Testing

```bash
# Test with 1000 emails (adjust via UI)
# Rate limiting keeps throughput under control
# Monitor: docker logs <container>
```

## 📈 Performance Considerations

### Throughput Under Load

**With default config (MAX_EMAILS_PER_HOUR=100, WORKER_CONCURRENCY=5)**:
- Processes 5 emails in parallel
- Applies 1000ms delay between sends
- ~5 emails/second max throughput
- Hourly limit ensures no provider throttling

**Scaling options**:
1. Increase `WORKER_CONCURRENCY` (more parallel workers)
2. Increase `MAX_EMAILS_PER_HOUR` (higher rate limit)
3. Decrease `MIN_DELAY_BETWEEN_EMAILS_MS` (but check provider limits)
4. Run multiple backend instances (Redis distributes jobs)

### Database Optimization

- Indexes on: `status`, `scheduled_time`, `job_id`, `sender_email + hour_window`
- Connection pooling via `pg` (max 20 by default)
- Query optimization: Use `LIMIT` for pagination

## 🐛 Troubleshooting

### Redis Connection Failed
```bash
# Check Redis is running
docker-compose ps

# Restart if needed
docker-compose restart redis
```

### PostgreSQL Connection Failed
```bash
# Check DB is running and healthy
docker-compose logs postgres

# Verify credentials in .env
```

### Jobs Not Processing
```bash
# Check backend logs
npm run dev

# Verify Redis is accessible
redis-cli ping

# Check scheduled_time is in future
```

### Emails Not Sending
```bash
# Verify Ethereal credentials in .env
# Test Ethereal credentials: https://ethereal.email

# Check backend logs for SMTP errors
```

## 📚 Project Structure

```
email-scheduler/
├── backend/
│   ├── src/
│   │   ├── index.ts         # Main server
│   │   ├── config.ts        # Environment config
│   │   ├── database.ts      # PostgreSQL setup
│   │   ├── redis.ts         # Redis client
│   │   ├── queue.ts         # BullMQ implementation
│   │   ├── email.ts         # Ethereal SMTP
│   │   ├── routes.ts        # API endpoints
│   │   └── types.ts         # TypeScript interfaces
│   ├── dist/                # Compiled JS
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
│
├── frontend/
│   ├── app/
│   │   ├── page.tsx         # Dashboard & Login
│   │   ├── layout.tsx       # Root layout
│   │   ├── globals.css      # Global styles
│   │   └── api/auth/        # Auth routes
│   ├── components/
│   │   ├── ui.tsx           # Reusable UI components
│   │   ├── header.tsx       # Header with user info
│   │   ├── compose-modal.tsx
│   │   ├── scheduled-emails-table.tsx
│   │   └── sent-emails-table.tsx
│   ├── lib/
│   │   ├── api.ts           # API client
│   │   └── auth.ts          # Auth hook
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   └── .env.example
│
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## 🏁 Quick Run & Setup (Windows PowerShell)

### 1) Start infrastructure (Postgres + Redis)

```powershell
# From project root
docker-compose up -d
docker-compose ps
```

> Tip: To start only DB and Redis if you need to skip other services:
>
> docker-compose up -d postgres redis


### 2) Start Backend (Express + BullMQ worker)

```powershell
cd .\backend
# copy example env
Copy-Item .env.example .env
# install deps
npm install
# start dev server (ts-node)
npm run dev
```

- The backend will run on `http://localhost:3000` by default.
- If `ETHEREAL_EMAIL` / `ETHEREAL_PASSWORD` are not set, the server will auto-create an Ethereal test account and print the credentials in the logs.


### 3) Start Frontend (Next.js)

```powershell
cd .\frontend
Copy-Item .env.example .env.local
# (optional) ensure API URL points to backend
Set-Content -Path .env.local -Value "NEXT_PUBLIC_API_URL=http://localhost:3000"
# install deps
npm install
# start dev server (port 3001)
$env:PORT = "3001"
npm run dev
```

- Dashboard is available at `http://localhost:3001` (Next will auto-select an available port if 3000 is used).


## ✉️ Setting up Ethereal Email

- Ethereal is a fake SMTP provider for testing. Visit https://ethereal.email and create a test account.
- Set `ETHEREAL_EMAIL` and `ETHEREAL_PASSWORD` in `backend/.env`:

```env
ETHEREAL_EMAIL=you@ethereal.email
ETHEREAL_PASSWORD=yourpassword
```

- If you don't set these, the backend will create a test account at runtime and print the credentials in the logs. Use the Ethereal web UI or the preview URL (printed when a message is sent) to view messages.

> Note: For real delivery use a real SMTP provider (SendGrid, Mailgun, SES) and set appropriate env vars.


## 🏗 Architecture Overview

### How scheduling works

- When a user schedules emails the backend:
  1. Stores each email as a row in `scheduled_emails` (status = `pending`).
  2. Creates a corresponding delayed job in BullMQ (Redis) for each recipient with `delay = scheduledTime - now`.
  3. At job runtime the worker checks rate limits, applies per-email delays, sends the email, then moves the record to `sent_emails` on success (or updates `scheduled_emails` on failure).

### Persistence on restart

- BullMQ persists jobs in Redis. If the backend or worker restarts:
  - The worker reconnects to Redis and resumes processing pending/delayed jobs.
  - Database still contains `scheduled_emails` and `sent_emails` records, so the application can reconcile job state on startup.
  - Idempotency is handled by tracking `job_id` and job statuses to avoid duplicate sends.

### Rate limiting & concurrency

- **Global hourly limit**: Tracked using Redis + Postgres counters keyed by `sender_email + hour_window` (format: `YYYY-M-D-H`).
  - `MAX_EMAILS_PER_HOUR` (env) controls the cap.
  - When the cap is reached, affected jobs are rescheduled to the next hour.
- **Per-email delay**: `MIN_DELAY_BETWEEN_EMAILS_MS` enforces a minimum gap between sends to avoid provider throttling.
- **Concurrency**: `WORKER_CONCURRENCY` sets the number of parallel worker threads.
  - Even with parallel workers, the global hourly cap is enforced so throughput does not exceed limits.


## ✅ Implemented Features (mapped)

| Area | Features implemented |
|------|-----------------------|
| **Backend** | Scheduler (BullMQ + Redis), persistence (Postgres), rate limiting (Redis + counters), concurrency (configurable worker count), email sending (nodemailer + Ethereal), API endpoints (`/api/emails/*`), DB schema and migrations, sanitization & validation. |
| **Frontend** | Demo login (name/email), Dashboard (tabs for scheduled & sent), Compose modal (CSV upload, recipient count, scheduling options), Tables with pagination & status, Toasts & form validation, API client (`lib/api.ts`). |


## 🔁 Quick end-to-end test

1. Start backend and frontend.
2. Open `http://localhost:3001` and demo-login.
3. Compose an email (or upload a CSV), set start time to now, and click **Schedule Emails**.
4. Watch backend logs: `📧 Email sent to ...` and `🔗 Ethereal preview URL: ...` — open the preview URL to view the message.
5. Check the Sent tab in the dashboard to confirm delivery status.


---

## 🚀 Deployment

### Production Checklist

- [ ] Use managed PostgreSQL (AWS RDS, DigitalOcean, etc.)
- [ ] Use managed Redis (AWS ElastiCache, Upstash, etc.)
- [ ] Enable SSL/TLS for API
- [ ] Set strong `ETHEREAL_PASSWORD` (or use SendGrid, Mailgun)
- [ ] Add authentication to API endpoints
- [ ] Monitor job failures and alerting
- [ ] Setup database backups
- [ ] Use environment secrets manager
- [ ] Deploy with multi-instance workers for redundancy

### Deploy Backend (Example: Railway)

```bash
# Set environment variables in Railway dashboard
# Deploy from git
git push origin main
```

### Deploy Frontend (Example: Vercel)

```bash
npm run build
vercel deploy
```

## 🔒 Security Notes

- ⚠️ Demo auth is for development only - integrate real Google OAuth
- ⚠️ Validate email addresses before processing
- ⚠️ Rate limit API endpoints against brute force
- ⚠️ Use CORS with specific origins
- ⚠️ Sanitize email body content (prevent XSS)
- ⚠️ Encrypt sensitive data at rest

## 📄 License

MIT

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request




