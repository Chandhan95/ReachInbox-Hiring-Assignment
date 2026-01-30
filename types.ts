export interface ScheduleEmailRequest {
  recipients: string[];
  senderEmail: string;
  subject: string;
  body: string;
  startTime: string;
  delayBetweenEmailsMs?: number;
  hourlyLimit?: number;
}

export interface EmailJob {
  recipientEmail: string;
  senderEmail: string;
  subject: string;
  body: string;
  scheduledTime: Date;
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
  updated_at: string;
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
  updated_at: string;
  error_message?: string;
  ethereal_message_id?: string;
}
