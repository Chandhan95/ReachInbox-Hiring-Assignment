import { Queue, Worker, QueueEvents } from 'bullmq';
import { getRedisClient } from './redis';
import { sendEmail } from './email';
import { getPool } from './database';
import { config } from './config';
import { v4 as uuidv4 } from 'uuid';
import { hasCapacity, incrementAndCheckLimit, getDelayUntilNextHour } from './rate-limit';

const QUEUE_NAME = 'email-scheduler';
let queue: Queue | null = null;
let worker: Worker | null = null;
let queueEvents: QueueEvents | null = null;

interface EmailJobData {
  recipientEmail: string;
  senderEmail: string;
  subject: string;
  body: string;
  scheduledTime: Date;
  jobId: string;
}

export async function initializeQueue() {
  const redis = getRedisClient();

  // BullMQ expects connection options or a compatible client (ioredis).
  // Use plain connection options derived from config and cast to `any` to satisfy TypeScript.
  const connectionOptions = {
    host: config.redis.host,
    port: config.redis.port,
  } as any;

  queue = new Queue(QUEUE_NAME, {
    connection: connectionOptions,
  });

  // Queue events for monitoring
  queueEvents = new QueueEvents(QUEUE_NAME, {
    connection: connectionOptions,
  });

  // Initialize worker
  worker = new Worker(QUEUE_NAME, handleEmailJob, {
    connection: connectionOptions,
    concurrency: config.queue.workerConcurrency,
    limiter: {
      max: config.queue.maxEmailsPerHour,
      duration: 60 * 60 * 1000, // 1 hour
    },
  });

  // Log events
  worker.on('completed', (job) => {
    console.log(`✅ Job ${job.id} completed`);
  });

  worker.on('failed', (job, err) => {
    console.error(`❌ Job ${job?.id} failed:`, err.message);
  });

  console.log('✅ Queue and worker initialized');

  // Drain queue on graceful shutdown
  process.on('SIGTERM', async () => {
    await closeQueue();
  });

  process.on('SIGINT', async () => {
    await closeQueue();
  });
}

/**
 * Handle email job - called by BullMQ worker
 */
async function handleEmailJob(job: any): Promise<void> {
  const data: EmailJobData = job.data;
  const pool = getPool();
  const client = await pool.connect();

  try {
    // Check rate limit before sending
    const capacity = await hasCapacity(data.senderEmail);

    if (!capacity) {
      // Reschedule to next available hour
      const delayMs = getDelayUntilNextHour();
      const nextHour = new Date(Date.now() + delayMs);

      console.log(
        `⏱️  Rate limit reached for ${data.senderEmail}, rescheduling to ${nextHour.toISOString()}`
      );

      // Update job data with new time
      await job.updateData({
        ...data,
        scheduledTime: nextHour,
      });
      await job.moveToDelayed(Date.now() + delayMs);
      return;
    }

    // Apply min delay between emails
    if (config.queue.minDelayBetweenEmailsMs > 0) {
      await new Promise((resolve) =>
        setTimeout(resolve, config.queue.minDelayBetweenEmailsMs)
      );
    }

    // Send email via Ethereal
    const emailResult = await sendEmail(
      data.recipientEmail,
      data.subject,
      data.body,
      data.senderEmail
    );

    if (emailResult.success) {
      // Move to sent_emails table
      await client.query(
        `INSERT INTO sent_emails (job_id, recipient_email, sender_email, subject, body, sent_time, status, ethereal_message_id)
         VALUES ($1, $2, $3, $4, $5, NOW(), 'sent', $6)`,
        [
          data.jobId,
          data.recipientEmail,
          data.senderEmail,
          data.subject,
          data.body,
          emailResult.messageId,
        ]
      );

      // Delete from scheduled_emails
      await client.query('DELETE FROM scheduled_emails WHERE job_id = $1', [data.jobId]);

      // Increment rate limit counter
      await incrementAndCheckLimit(data.senderEmail);

      console.log(`📧 Email sent to ${data.recipientEmail}`);
      if (emailResult.previewUrl) {
        console.log(`🔗 Ethereal preview URL: ${emailResult.previewUrl}`);
      }
    } else {
      // Update scheduled_emails with error
      await client.query(
        `UPDATE scheduled_emails SET status = 'failed', error_message = $1 WHERE job_id = $2`,
        [emailResult.error, data.jobId]
      );

      throw new Error(`Failed to send email: ${emailResult.error}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error(`❌ Error processing job ${data.jobId}:`, errorMessage);

    // Update database with error
    await client.query(
      `UPDATE scheduled_emails SET status = 'failed', error_message = $1, updated_at = NOW() WHERE job_id = $2`,
      [errorMessage, data.jobId]
    );

    throw error;
  } finally {
    client.release();
  }
}

/**
 * Schedule email for sending
 */
export async function scheduleEmail(
  recipientEmail: string,
  senderEmail: string,
  subject: string,
  body: string,
  scheduledTime: Date
): Promise<string> {
  if (!queue) {
    throw new Error('Queue not initialized');
  }

  const jobId = uuidv4();
  const pool = getPool();

  try {
    // Sanitize inputs to avoid problematic byte sequences (e.g., NUL 0x00) and normalize
    const sanitize = (s: string) => {
      if (!s) return s;
      // Remove NUL bytes and normalize to NFC
      const cleaned = s.replace(/\u0000|\x00/g, '').normalize('NFC');
      return cleaned;
    };

    const cleanRecipient = sanitize(recipientEmail);
    const cleanSender = sanitize(senderEmail);
    const cleanSubject = sanitize(subject);
    const cleanBody = sanitize(body);

    if (cleanRecipient !== recipientEmail || cleanSender !== senderEmail || cleanSubject !== subject || cleanBody !== body) {
      console.warn('⚠️ Sanitized input values to remove invalid characters before DB insert');
    }

    // If data still contains NUL (unexpected), log bytes for debugging
    const containsNull = (s: string) => s && /\u0000|\x00/.test(s);
    if (containsNull(cleanRecipient) || containsNull(cleanSender) || containsNull(cleanSubject) || containsNull(cleanBody)) {
      const toHex = (s: string) => Array.from(s).slice(0, 50).map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0')).join(' ');
      console.error('❌ Post-sanitization data still contains NUL bytes. Hex preview:');
      if (containsNull(cleanRecipient)) console.error('recipient hex:', toHex(cleanRecipient));
      if (containsNull(cleanSender)) console.error('sender hex:', toHex(cleanSender));
      if (containsNull(cleanSubject)) console.error('subject hex:', toHex(cleanSubject));
      if (containsNull(cleanBody)) console.error('body hex:', toHex(cleanBody));
      throw new Error('Sanitization failed: invalid byte sequence remains');
    }
    // Store in database
    await pool.query(
      `INSERT INTO scheduled_emails (job_id, recipient_email, sender_email, subject, body, scheduled_time, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending')`,
      [jobId, cleanRecipient, cleanSender, cleanSubject, cleanBody, scheduledTime]
    );

    // Calculate delay
    const delayMs = Math.max(0, scheduledTime.getTime() - Date.now());

    // Add to queue
    const job = await queue.add(
      `email-${jobId}`,
      {
        recipientEmail,
        senderEmail,
        subject,
        body,
        scheduledTime,
        jobId,
      } as EmailJobData,
      {
        delay: delayMs,
        jobId,
        removeOnComplete: true,
        removeOnFail: false,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      }
    );

    console.log(`📅 Email scheduled with job ID: ${jobId}, delay: ${delayMs}ms`);

    return jobId;
  } catch (error) {
    console.error('❌ Failed to schedule email:', error);
    throw error;
  }
}

/**
 * Check if sender has capacity to send email this hour
 */
async function checkRateLimit(senderEmail: string, client: any): Promise<boolean> {
  return hasCapacity(senderEmail);
}

/**
 * Increment rate limit counter
 */
async function incrementRateLimit(senderEmail: string, client: any): Promise<void> {
  await incrementAndCheckLimit(senderEmail);
}

export function getQueue() {
  return queue;
}

export async function closeQueue() {
  if (worker) {
    await worker.close();
  }
  if (queueEvents) {
    await queueEvents.close();
  }
  if (queue) {
    await queue.close();
  }
  console.log('✅ Queue closed');
}
