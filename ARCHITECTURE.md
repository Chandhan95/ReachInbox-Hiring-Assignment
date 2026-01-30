# 🏗️ Email Scheduler - System Architecture

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                             │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Frontend (Next.js React)                               │   │
│  │  ├─ Dashboard (Tabs: Scheduled, Sent)                   │   │
│  │  ├─ Compose Modal (with CSV upload)                     │   │
│  │  ├─ Email Tables (with pagination)                      │   │
│  │  └─ Login/Logout (Demo auth)                            │   │
│  └──────────────────────┬─────────────────────────────────┘   │
└─────────────────────────┼──────────────────────────────────────┘
                          │ HTTP/REST (Axios)
                          │
┌─────────────────────────▼──────────────────────────────────────┐
│                    API LAYER (Backend)                          │
│                                                                 │
│  Express.js Server on Port 3000                                │
│  ├─ POST /api/emails/schedule    → Queue Service              │
│  ├─ GET  /api/emails/scheduled   → Database Query             │
│  ├─ GET  /api/emails/sent        → Database Query             │
│  └─ GET  /api/emails/stats       → Database Query             │
│                                                                 │
└──────┬────────────────┬────────────────────────────┬──────────┘
       │                │                            │
       ▼                ▼                            ▼
┌────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│  Queue Service │  │  Database Query  │  │   Email Service  │
│                │  │    Service       │  │                  │
│  ├─ Schedule   │  │                  │  │  ├─ Send Email   │
│  ├─ Reschedule │  │  ├─ Fetch        │  │  └─ Store Logs   │
│  └─ Manage     │  │  ├─ Insert       │  │                  │
│                │  │  └─ Update       │  │                  │
└────────┬───────┘  └──────┬───────────┘  └─────────┬────────┘
         │                 │                        │
         ▼                 ▼                        ▼
    ┌─────────────────────────────────────────────────────────┐
    │           DATA & QUEUE LAYER                            │
    │                                                         │
    │  ┌──────────────────┐         ┌──────────────────────┐ │
    │  │ Redis            │         │ PostgreSQL           │ │
    │  │ ├─ BullMQ Queue  │         │ ├─ scheduled_emails  │ │
    │  │ ├─ Job Store     │         │ ├─ sent_emails       │ │
    │  │ └─ Cache         │         │ ├─ rate_limits       │ │
    │  │                  │         │ └─ Indexes           │ │
    │  └──────────────────┘         └──────────────────────┘ │
    │                                                         │
    │                    ┌─────────────────┐                 │
    │                    │  Ethereal SMTP  │                 │
    │                    │  (Email Sender) │                 │
    │                    └─────────────────┘                 │
    │                                                         │
    └─────────────────────────────────────────────────────────┘
```

---

## Data Flow Diagram

### 1. Email Scheduling Flow

```
Frontend User
     │
     ▼ (1) Submit Compose Form
┌─────────────────┐
│ Compose Modal   │
│ - Recipients    │
│ - Subject/Body  │
│ - Start Time    │
│ - Delays        │
└────────┬────────┘
         │
         ▼ (2) POST /api/emails/schedule
    ┌────────────────────────────────┐
    │  Backend: Schedule Emails      │
    │  1. Validate input             │
    │  2. Parse recipients           │
    │  3. Calculate job delays       │
    └────────┬───────────────────────┘
             │
             ├─ (3) For each email:
             │      │
             │      ├─ INSERT into scheduled_emails (DB)
             │      │
             │      └─ Create job in BullMQ
             │         └─ Set delay = scheduled_time - now
             │
             ▼
         ┌──────────────────┐
         │  Job in Queue    │
         │  (Redis BullMQ)  │
         │  Status: Delayed │
         └──────┬───────────┘
                │
                │ (4) Wait until scheduled time
                │
                ▼
         ┌──────────────────┐
         │ Job Ready        │
         │ Status: Waiting  │
         └──────┬───────────┘
                │
                │ (5) Worker picks up job
                │
                ▼
         ┌─────────────────────────────┐
         │ Worker Process Email        │
         │ 1. Check rate limit         │
         │ 2. Apply min delay          │
         │ 3. Send via Ethereal SMTP   │
         │ 4. Update DB (sent_emails)  │
         │ 5. Delete from scheduled    │
         │ 6. Increment rate counter   │
         └──────┬──────────────────────┘
                │
                ▼
         ┌──────────────────┐
         │ Email Sent       │
         │ + Logged in DB   │
         └──────┬───────────┘
                │
                │ (6) Frontend polls API
                │
                ▼
         ┌──────────────────┐
         │ Dashboard        │
         │ Shows in "Sent"  │
         │ Email table      │
         └──────────────────┘
```

---

## Rate Limiting Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    RATE LIMITING SYSTEM                     │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Hourly Window Counter System                       │   │
│  │  Key Format: sender_email + hour_window             │   │
│  │  Example: "user@test.com:2024-1-31-10"             │   │
│  └────────────┬──────────────────────────────────────┘   │
│               │                                           │
│      ┌────────┼────────┐                                 │
│      ▼                 ▼                                 │
│  ┌────────────┐  ┌──────────────┐                       │
│  │ Redis      │  │ PostgreSQL   │                       │
│  │ (Cache)    │  │ (Source of   │                       │
│  │            │  │  Truth)      │                       │
│  │ Fast read/ │  │              │                       │
│  │ write      │  │ Atomic       │                       │
│  │            │  │ increment    │                       │
│  └─────┬──────┘  └──────┬───────┘                       │
│        │                │                               │
│        └────────┬───────┘                               │
│               ┌─▼──────────────────────────────┐        │
│               │ Check & Increment Flow         │        │
│               │                                │        │
│               │ 1. GET count from Redis        │        │
│               │ 2. If not cached → DB query    │        │
│               │ 3. Compare to limit            │        │
│               │ 4. If OK → increment (DB)      │        │
│               │ 5. Invalidate cache            │        │
│               │ 6. Return status               │        │
│               │                                │        │
│               └────────────────────────────────┘        │
│                                                         │
│  Rate Limit Behavior:                                  │
│  ├─ Under limit → Email sends ✅                       │
│  ├─ At limit   → Job reschedules to next hour ⏰      │
│  └─ Safe for multiple instances via DB lock 🔒        │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## Job Queue State Machine

```
                  ┌─ SCHEDULER CREATES JOB ─┐
                  │                         │
                  ▼                         ▼
           ┌─────────────┐          ┌──────────────┐
           │   DELAYED   │          │ DB: pending  │
           │   (Redis)   │          └──────────────┘
           └──────┬──────┘
                  │
         (Wait until scheduled time)
                  │
                  ▼
           ┌─────────────┐
           │   WAITING   │
           │   (Redis)   │
           └──────┬──────┘
                  │
         (Worker picks up job)
                  │
                  ▼
           ┌─────────────────┐
           │   PROCESSING    │
           │   DB: processing│
           └──────┬──────────┘
                  │
                  ├─ Rate limit OK?
                  │  └─ YES → Send email → COMPLETED
                  │  └─ NO  → Reschedule → DELAYED (next hour)
                  │
         (If error: retry with backoff)
                  │
                  ▼
           ┌─────────────┐
           │ COMPLETED   │
           │ DB: sent    │
           │ (Removed    │
           │  from Redis)│
           └─────────────┘

Alternative path (Error):
           ┌─────────────┐
           │   FAILED    │
           │ DB: failed  │
           │ Max retries │
           │ exceeded    │
           └─────────────┘
```

---

## Database Schema Relationships

```
┌──────────────────────────────────────────────────────┐
│                scheduled_emails                      │
├──────────────────────────────────────────────────────┤
│ PK: id                                               │
│ UNIQUE: job_id                                       │
│ ├─ job_id (UUID)                                     │
│ ├─ recipient_email                                   │
│ ├─ sender_email                                      │
│ ├─ subject                                           │
│ ├─ body (HTML)                                       │
│ ├─ scheduled_time (TIMESTAMP)                        │
│ ├─ status (pending|processing|sent|failed)           │
│ ├─ error_message (optional)                          │
│ ├─ created_at                                        │
│ └─ updated_at                                        │
│                                                      │
│ Indexes:                                             │
│ ├─ idx_status (for filtering)                        │
│ ├─ idx_scheduled_time (for sorting)                  │
│ └─ idx_job_id (for uniqueness check)                 │
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────┐
│                sent_emails                           │
├──────────────────────────────────────────────────────┤
│ PK: id                                               │
│ UNIQUE: job_id                                       │
│ ├─ job_id (UUID - links to scheduled_emails)         │
│ ├─ recipient_email                                   │
│ ├─ sender_email                                      │
│ ├─ subject                                           │
│ ├─ body (HTML)                                       │
│ ├─ sent_time (TIMESTAMP)                             │
│ ├─ status (sent|failed)                              │
│ ├─ ethereal_message_id (from SMTP response)          │
│ ├─ error_message (optional)                          │
│ ├─ created_at                                        │
│ └─ updated_at                                        │
│                                                      │
│ Indexes:                                             │
│ ├─ idx_status                                        │
│ ├─ idx_sent_time                                     │
│ └─ idx_job_id                                        │
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────┐
│         email_rate_limit_counters                    │
├──────────────────────────────────────────────────────┤
│ PK: id                                               │
│ UNIQUE: (sender_email, hour_window)                  │
│ ├─ sender_email (VARCHAR)                            │
│ ├─ hour_window (VARCHAR - format: YYYY-M-D-H)        │
│ ├─ count (INT - emails sent this hour)               │
│ ├─ created_at                                        │
│ └─ updated_at                                        │
│                                                      │
│ Indexes:                                             │
│ └─ idx_sender_hour (compound index)                  │
│    (used for rate limit lookups)                     │
└──────────────────────────────────────────────────────┘
```

---

## Concurrency & Scaling

```
┌──────────────────────────────────────────────────────┐
│     MULTI-INSTANCE DEPLOYMENT SCENARIO               │
└──────────────────────────────────────────────────────┘

┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│ Backend #1   │  │ Backend #2   │  │ Backend #3   │
│              │  │              │  │              │
│ Worker       │  │ Worker       │  │ Worker       │
│ Concur: 5    │  │ Concur: 5    │  │ Concur: 5    │
│              │  │              │  │              │
│ Max rate:    │  │ Max rate:    │  │ Max rate:    │
│ 100/hour     │  │ 100/hour     │  │ 100/hour     │
└──────────────┘  └──────────────┘  └──────────────┘
       │                 │                 │
       └─────────────┬───┴────────────┬────┘
                     │                │
           ┌─────────▼────────────────▼────┐
           │       Shared Redis             │
           │                                │
           │   Single Queue (email-scheduler)
           │   All jobs stored here         │
           │   Distributed across workers   │
           └────────────┬────────────────────┘
                        │
           ┌────────────▼────────────┐
           │  Shared PostgreSQL      │
           │                         │
           │  Rate limit counters    │
           │  Email logs             │
           │  Atomic increments      │
           │  (Thread-safe via DB)   │
           └─────────────────────────┘

Behavior:
├─ Jobs distributed by Redis to available workers
├─ Each instance processes up to WORKER_CONCURRENCY jobs
├─ Rate limiting enforced via shared DB counters
├─ Total throughput never exceeds MAX_EMAILS_PER_HOUR
├─ No duplicate sends (unique job_id prevents it)
└─ Scales linearly with more instances
```

---

## Error Handling Flow

```
┌─────────────────────────────────────────┐
│        Job Processing Error             │
└──────────────┬──────────────────────────┘
               │
               ▼
        ┌──────────────────┐
        │  Error Type?     │
        └─────┬───┬───┬────┘
              │   │   │
        ┌─────▼─┐ │   └──────────┐
        │       │ │             │
    Retry?  Partial?       Not Retryable
      │       │               │
      YES    NO              │
      │       │               │
      ▼       ▼               ▼
   ┌─────┐ ┌────────┐  ┌──────────┐
   │Queue│ │  Mark  │  │ Mark as  │
   │job  │ │  as    │  │  Failed  │
   │with │ │  Failed│  │ with     │
   │back-│ │  in DB │  │  Error   │
   │off  │ └────────┘  └──────────┘
   └─────┘      │             │
     │          └────┬────────┘
     │               │
     └───────┬───────┘
             │
             ▼
      ┌──────────────────┐
      │  Log to Database │
      │  scheduled_emails│
      │  .error_message  │
      └──────────────────┘
             │
             ▼
      ┌──────────────────┐
      │ Frontend Shows   │
      │ Error Status in  │
      │ Dashboard        │
      └──────────────────┘
```

---

## Frontend Component Architecture

```
┌─────────────────────────────────────────────────┐
│              App Root (page.tsx)                │
│  ├─ Authentication Check                        │
│  └─ Conditional Render: Login | Dashboard       │
└──────────────┬──────────────────────────────────┘
               │
         ┌─────┴──────┐
         │            │
         ▼            ▼
    ┌──────────┐  ┌─────────────┐
    │LoginPage │  │ Dashboard   │
    │          │  │             │
    │Input:    │  │ ┌─────────┐ │
    │├─Name    │  │ │ Header  │ │
    │├─Email   │  │ │ (User   │ │
    │└─Avatar  │  │ │  Info)  │ │
    │          │  │ └─────────┘ │
    │Button:   │  │             │
    │Continue  │  │ ┌─────────┐ │
    │          │  │ │ Compose │ │
    └──────────┘  │ │ Button  │ │
                  │ └─────────┘ │
                  │             │
                  │ ┌─────────┐ │
                  │ │ Tabs:   │ │
                  │ │├─Schedule   │ │
                  │ │└─Sent   │ │
                  │ └─────────┘ │
                  │             │
                  │ ┌─────────┐ │
                  │ │ Tables  │ │
                  │ │(with    │ │
                  │ │Pagination)
                  │ └─────────┘ │
                  └─────────────┘
                       │
         ┌─────────────┼─────────────┐
         │             │             │
         ▼             ▼             ▼
    ┌─────────┐  ┌──────────┐  ┌──────────┐
    │ Modal   │  │Scheduled │  │  Sent    │
    │Compose  │  │  Emails  │  │  Emails  │
    │         │  │  Table   │  │  Table   │
    │├─Subject│  │          │  │          │
    │├─Body   │  │├─Recipient
    │├─Upload │  │├─Time    │  │├─Recipient
    │├─From   │  │├─Status  │  │├─Status  │
    │├─Time   │  │└─Paginate  │├─Time    │
    │└─Limits │  │          │  │└─Paginate
    │         │  │          │  │          │
    │Button:  │  └──────────┘  └──────────┘
    │Schedule │
    └─────────┘

API Calls:
├─ Login: localStorage only (demo)
├─ Schedule: POST /api/emails/schedule
├─ List Scheduled: GET /api/emails/scheduled
├─ List Sent: GET /api/emails/sent
└─ Stats: GET /api/emails/stats
```

---

## Deployment Architecture (Production)

```
┌──────────────────────────────────────────────────────────┐
│                   CDN / Load Balancer                    │
└────────────────┬──────────────────────┬─────────────────┘
                 │                      │
         ┌───────▼──────────┐   ┌──────▼────────────┐
         │ Vercel / Netlify │   │ Railway / Heroku  │
         │                  │   │ (Backend)         │
         │ Frontend         │   │                   │
         │ (Next.js)        │   │ ├─ Scaled Workers │
         │                  │   │ ├─ API Layer      │
         │ Static + SSR     │   │ └─ Rate Limiter   │
         └──────────────────┘   └────────┬──────────┘
                                         │
                   ┌─────────────────────┘
                   │
         ┌─────────▼──────────┐
         │  AWS RDS / Heroku  │
         │  PostgreSQL        │
         │                    │
         │  ├─ 100+ GB Data   │
         │  ├─ Backups        │
         │  ├─ Read replicas  │
         │  └─ Monitoring     │
         └────────────────────┘
                   
         ┌──────────────────┐
         │  Upstash / AWS   │
         │  Elasticache     │
         │  Redis           │
         │                  │
         │  ├─ High Avail.  │
         │  ├─ Persistence  │
         │  └─ Monitoring   │
         └──────────────────┘

         ┌──────────────────┐
         │  SendGrid /      │
         │  Mailgun /       │
         │  Ethereal        │
         │  SMTP Service    │
         └──────────────────┘
```

---

## Performance Metrics

```
Default Configuration:
├─ Workers: 5 concurrent
├─ Rate Limit: 100 emails/hour
├─ Delay: 1000ms between sends
└─ Throughput: ~5 emails/second

Scaling Scenarios:
├─ 1000 emails/hour
│  └─ Time needed: 10 hours (with default limit)
│  └─ Or: Set MAX_EMAILS_PER_HOUR=1000, runs in 1 hour
│
├─ 10,000 emails/hour
│  └─ Requires: 10 backend instances
│  └─ Each: 1000/hour limit
│  └─ Time: 1 hour total
│
└─ Real-time scaling
   └─ Auto-scale workers based on queue depth
   └─ BullMQ distributes jobs across instances
   └─ Database rate limiting keeps throughput safe
```

---

This architecture ensures **reliability**, **scalability**, and **maintainability** at production scale!
