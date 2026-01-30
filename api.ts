import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

const client = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface ScheduleEmailPayload {
  recipients: string[];
  senderEmail: string;
  subject: string;
  body: string;
  startTime: string;
  delayBetweenEmailsMs?: number;
  hourlyLimit?: number;
}

export interface ScheduledEmail {
  id: number;
  job_id: string;
  recipient_email: string;
  sender_email: string;
  subject: string;
  body: string;
  scheduled_time: string;
  status: 'pending' | 'processing' | 'sent' | 'failed';
  created_at: string;
  error_message?: string;
}

export interface SentEmail {
  id: number;
  job_id: string;
  recipient_email: string;
  sender_email: string;
  subject: string;
  body: string;
  sent_time: string;
  status: 'sent' | 'failed';
  created_at: string;
  error_message?: string;
}

export interface EmailStats {
  pending: number;
  sent: number;
  failed: number;
}

// Schedule emails
export async function scheduleEmails(payload: ScheduleEmailPayload) {
  const response = await client.post('/api/emails/schedule', payload);
  return response.data;
}

// Get scheduled emails
export async function getScheduledEmails(limit = 50, offset = 0) {
  const response = await client.get<{
    emails: ScheduledEmail[];
    pagination: { limit: number; offset: number; total: number };
  }>('/api/emails/scheduled', {
    params: { limit, offset },
  });
  return response.data;
}

// Get sent emails
export async function getSentEmails(limit = 50, offset = 0) {
  const response = await client.get<{
    emails: SentEmail[];
    pagination: { limit: number; offset: number; total: number };
  }>('/api/emails/sent', {
    params: { limit, offset },
  });
  return response.data;
}

// Get stats
export async function getStats() {
  const response = await client.get<{ stats: EmailStats }>('/api/emails/stats');
  return response.data;
}

export default client;
