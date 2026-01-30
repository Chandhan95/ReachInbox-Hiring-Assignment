# 🧪 Ethereal Email Setup Guide

## What is Ethereal Email?

Ethereal Email is a **fake SMTP service** that allows you to:
- Send emails without a real mail provider
- Preview emails in a web interface
- Test email sending in development
- Get message IDs and tracking info
- **No rate limiting** - perfect for testing

---

## 🔑 Getting Ethereal Credentials

### Step 1: Visit Ethereal Website
Go to: https://ethereal.email

### Step 2: Create Test Account
1. Scroll down and click **"Create Ethereal Account"**
2. You'll see credentials appear instantly:
   ```
   Email: generated-email@ethereal.email
   Password: generated-password123456
   ```

### Step 3: Copy Credentials
Save both the **email address** and **password** somewhere safe

### Step 4: Update Backend .env

Edit `backend/.env`:
```env
ETHEREAL_EMAIL=generated-email@ethereal.email
ETHEREAL_PASSWORD=generated-password123456
```

---

## 🧪 Testing Ethereal

### Verify Connection

```bash
cd backend
npm run dev

# Look for in the logs:
# ✅ Email transporter initialized successfully
```

### Send Test Email via API

```bash
curl -X POST http://localhost:3000/api/emails/schedule \
  -H "Content-Type: application/json" \
  -d '{
    "recipients": ["recipient@example.com"],
    "senderEmail": "generated-email@ethereal.email",
    "subject": "Test Email",
    "body": "<h1>Hello!</h1><p>This is a test email.</p>",
    "startTime": "'$(date -u -d '+1 minute' +%Y-%m-%dT%H:%M:%SZ)'",
    "delayBetweenEmailsMs": 1000,
    "hourlyLimit": 100
  }'

# Response:
# {
#   "message": "Emails scheduled successfully",
#   "count": 1,
#   "jobIds": ["uuid"]
# }
```

### View Email Preview

After email is sent, check backend logs for message like:

```
📧 Email sent to recipient@example.com
Preview URL: https://ethereal.email/message/XXXXX
```

Click the URL to see email preview!

---

## 🎨 Email Preview Features

In the Ethereal preview, you can see:
- ✅ Sender email
- ✅ Recipient email
- ✅ Subject line
- ✅ HTML body rendering
- ✅ Plain text version
- ✅ Headers & metadata
- ✅ Attachment list (if any)

---

## 💡 Pro Tips

### Create Multiple Test Accounts
You can create unlimited test accounts:
```
account1@ethereal.email
account2@ethereal.email
account3@ethereal.email
```

Use different accounts to test multi-sender scenarios.

### Save Credentials Somewhere Safe
```bash
# Never commit .env to git!
# But save credentials somewhere:
# - Password manager
# - Notes app
# - Local encrypted file
```

### Test Bulk Emails
Schedule 50+ emails and they all go through instantly:
```bash
curl -X POST http://localhost:3000/api/emails/schedule \
  -H "Content-Type: application/json" \
  -d '{
    "recipients": [
      "user1@example.com",
      "user2@example.com",
      "user3@example.com",
      ... (add more)
    ],
    "senderEmail": "test@ethereal.email",
    "subject": "Bulk Test",
    "body": "<h1>Hello {{name}}</h1>",
    "startTime": "'$(date -u +%Y-%m-%dT%H:%M:%SZ)'",
    "delayBetweenEmailsMs": 100,
    "hourlyLimit": 1000
  }'

# All emails send immediately via Ethereal
# Check dashboard for all previews
```

### Check Message IDs
In the dashboard database, each sent email has:
```sql
SELECT ethereal_message_id FROM sent_emails;
```

This is the ID Ethereal returns from SMTP.

---

## 🔧 Troubleshooting Ethereal

### Issue: "Invalid email/password"

**Solution**: Double-check credentials
```bash
# Print what you have
echo $ETHEREAL_EMAIL
echo $ETHEREAL_PASSWORD

# Compare with what Ethereal shows
# Make sure no extra spaces
```

### Issue: "Connection refused on port 587"

**Solution**: Ethereal SMTP is down (rare)
1. Try again in 5 minutes
2. Create new test account
3. Visit https://ethereal.email to verify service is up

### Issue: Emails not appearing in preview

**Solution**: Check these:
1. Email scheduled in past? Set to future time
2. Email status is `sent` in database?
   ```sql
   SELECT job_id, status, ethereal_message_id FROM sent_emails;
   ```
3. Check logs for errors:
   ```
   npm run dev
   ```

### Issue: Cannot create test account

**Solution**: Refresh page or try incognito mode
- Clear cookies
- Try different browser
- Check if JavaScript is enabled

---

## 📨 Ethereal Message Types

### Successful Send
```
Message ID: <msg-id@ethereal.email>
Status: 250 Message accepted
Preview: https://ethereal.email/message/XXXXX
```

### Failed Send
```
Error: SMTP Error: Invalid recipient
Reason: Email address syntax issue
```

### Rate Limit (won't happen with Ethereal)
```
Error: 452 Service temporarily unavailable
Reason: Too many messages
```

---

## 🚀 Moving to Production

When you're ready for **real emails**, replace Ethereal with:

### Option 1: SendGrid
```bash
npm install @sendgrid/mail

# Update .env
SENDGRID_API_KEY=SG.xxxxx
```

### Option 2: Mailgun
```bash
npm install mailgun.js

# Update .env
MAILGUN_DOMAIN=mg.example.com
MAILGUN_API_KEY=key-xxxx
```

### Option 3: AWS SES
```bash
npm install aws-sdk

# Update .env
AWS_ACCESS_KEY_ID=xxxx
AWS_SECRET_ACCESS_KEY=yyyy
AWS_SES_REGION=us-east-1
```

The backend code structure makes it easy to swap email providers!

---

## ✅ Verification Checklist

- [ ] Created Ethereal test account
- [ ] Copied email address
- [ ] Copied password
- [ ] Updated backend/.env
- [ ] Backend starts without errors
- [ ] Test email sends successfully
- [ ] Email preview shows in Ethereal
- [ ] All fields render correctly

---

## 📝 Example Full Email

Here's what a complete test looks like:

### Send Request
```json
{
  "recipients": ["john@example.com", "jane@example.com"],
  "senderEmail": "demo@ethereal.email",
  "subject": "Welcome to Our Platform",
  "body": "<h1>Welcome!</h1><p>Thanks for signing up.</p>",
  "startTime": "2024-01-31T14:30:00Z",
  "delayBetweenEmailsMs": 2000,
  "hourlyLimit": 100
}
```

### Email 1
- To: john@example.com
- From: demo@ethereal.email
- Subject: Welcome to Our Platform
- Preview URL: https://ethereal.email/message/XXX1

### Email 2 (sent 2 seconds later)
- To: jane@example.com
- From: demo@ethereal.email
- Subject: Welcome to Our Platform
- Preview URL: https://ethereal.email/message/XXX2

Both preview URLs show the rendered HTML email.

---

## 🎓 Why Use Ethereal?

| Feature | Ethereal | Real SMTP |
|---------|----------|-----------|
| Cost | FREE | $$$ |
| Setup Time | <1 min | 30 min+ |
| Rate Limiting | None | Yes |
| Deliverability | N/A | Real |
| Testing | Perfect | Risky |
| Preview | Web UI | Email client |
| Development | 🟢 Best | 🔴 Not ideal |
| Production | 🔴 Not ideal | 🟢 Best |

**Use Ethereal in development, real SMTP in production!**

---

## 💬 Ethereal Support

- **Website**: https://ethereal.email
- **FAQ**: https://ethereal.email/faq
- **Status**: https://ethereal.email/status

---

## 🎉 You're Ready!

You now have everything needed to:
1. Send test emails
2. Preview them in Ethereal
3. Test your email scheduler
4. Scale to production

**Happy email scheduling!**
