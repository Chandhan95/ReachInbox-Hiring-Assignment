# ⚡ Quick Reference

## 🚀 5-Minute Startup

```bash
# Terminal 1: Infrastructure
docker-compose up -d

# Terminal 2: Backend
cd backend && cp .env.example .env
# Edit .env with Ethereal credentials
npm install && npm run dev

# Terminal 3: Frontend
cd frontend && cp .env.example .env.local
npm install && npm run dev

# Open browser
open http://localhost:3001
```

---

## 📁 Key Files

| File | Purpose |
|------|---------|
| `backend/src/index.ts` | Server entry point |
| `backend/src/queue.ts` | Job scheduling logic |
| `backend/src/rate-limit.ts` | Rate limiting |
| `backend/src/routes.ts` | API endpoints |
| `backend/src/database.ts` | Database schema |
| `frontend/app/page.tsx` | Dashboard & login |
| `docker-compose.yml` | Infrastructure |
| `SETUP.md` | Full setup guide |
| `README.md` | Complete documentation |

---

## 🔧 Configuration

### Backend (.env)
```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/email_scheduler
REDIS_URL=redis://localhost:6379
ETHEREAL_EMAIL=your-email@ethereal.email
ETHEREAL_PASSWORD=your-password
MAX_EMAILS_PER_HOUR=100
WORKER_CONCURRENCY=5
MIN_DELAY_BETWEEN_EMAILS_MS=1000
```

### Frontend (.env.local)
```env
NEXT_PUBLIC_API_URL=http://localhost:3000
```

---

## 📡 API Quick Ref

### Schedule Emails
```bash
POST /api/emails/schedule
{
  "recipients": ["user@example.com"],
  "senderEmail": "from@example.com",
  "subject": "Hello",
  "body": "<h1>Welcome</h1>",
  "startTime": "2024-02-01T10:00:00Z",
  "delayBetweenEmailsMs": 2000,
  "hourlyLimit": 100
}
```

### Get Lists
```bash
GET /api/emails/scheduled?limit=50&offset=0
GET /api/emails/sent?limit=50&offset=0
GET /api/emails/stats
```

---

## 🧪 Quick Test

```bash
# Send test email via curl
curl -X POST http://localhost:3000/api/emails/schedule \
  -H "Content-Type: application/json" \
  -d '{
    "recipients": ["test@example.com"],
    "senderEmail": "demo@ethereal.email",
    "subject": "Test",
    "body": "<h1>Hello</h1>",
    "startTime": "'$(date -u -d '+1 minute' +%Y-%m-%dT%H:%M:%SZ)'",
    "delayBetweenEmailsMs": 1000,
    "hourlyLimit": 100
  }'
```

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| Redis connection failed | `docker-compose restart redis` |
| DB connection failed | `docker-compose restart postgres` |
| Emails not sending | Check Ethereal credentials in .env |
| Rate limiting not working | Verify `MAX_EMAILS_PER_HOUR` is set |
| Frontend can't reach API | Check `NEXT_PUBLIC_API_URL` |

---

## 📊 Database Queries

```sql
-- Check scheduled emails
SELECT * FROM scheduled_emails WHERE status = 'pending';

-- Check sent emails
SELECT * FROM sent_emails ORDER BY sent_time DESC LIMIT 10;

-- Check rate limits
SELECT * FROM email_rate_limit_counters;

-- Delete all test data
DELETE FROM scheduled_emails;
DELETE FROM sent_emails;
DELETE FROM email_rate_limit_counters;
```

---

## 📚 Documentation Map

```
Need quick start?      → SETUP.md (1/3)
Need full overview?    → README.md (1/2)
Need architecture?     → ARCHITECTURE.md
Need Ethereal help?    → ETHEREAL_SETUP.md
Need feature list?     → IMPLEMENTATION_SUMMARY.md
Need navigation?       → INDEX.md
Need this summary?     → PROJECT_SUMMARY.md
```

---

## 🎯 Rate Limiting

**Default**: 100 emails/hour
**How it works**: 
1. Track count per sender per hour
2. When limit reached → reschedule to next hour
3. Safe across multiple instances

**Change limit**: Edit `.env` → `MAX_EMAILS_PER_HOUR`

---

## 🔑 Important Concepts

### BullMQ
Job queue library. Jobs stored in Redis, processed by workers.

### Rate Limiting
Global limit per hour using Redis cache + PostgreSQL counter.

### Idempotency
Unique job IDs prevent duplicate sends even if server crashes.

### Persistence
All jobs in Redis, all metadata in PostgreSQL. Survives restarts.

---

## 🚀 Next Steps

1. **Get running**: Follow SETUP.md
2. **Test emails**: Use dashboard or curl
3. **Check Ethereal**: View email preview
4. **Deploy**: Follow deployment guide in README.md
5. **Scale**: Increase rate limit & concurrency

---

## 💬 Ask AI Assistant

```
"How do I..."
- Change rate limit?
- Add authentication?
- Deploy to production?
- Connect real email provider?
- Scale to 10,000 emails/hour?
- Debug email not sending?
```

---

## ✅ Checklist

- [ ] Docker installed
- [ ] Node.js 18+ installed
- [ ] Project cloned/extracted
- [ ] docker-compose up -d running
- [ ] Backend .env created with Ethereal creds
- [ ] Backend npm install done
- [ ] Frontend npm install done
- [ ] Backend running (npm run dev)
- [ ] Frontend running (npm run dev)
- [ ] Dashboard opens at http://localhost:3001
- [ ] Can compose and schedule emails
- [ ] Emails appear in sent table

---

**Ready to build? Start with SETUP.md!**
