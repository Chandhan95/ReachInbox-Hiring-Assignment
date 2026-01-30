import { Pool } from 'pg';
import { config } from './config';

const pool = new Pool({
  connectionString: config.database.url,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

export async function initializeDatabase() {
  try {
    // Test connection
    const client = await pool.connect();
    console.log('✅ Database connection successful');
    client.release();

    // Initialize schema
    await createTables();
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    process.exit(1);
  }
}

export async function createTables() {
  const client = await pool.connect();

  try {
    // Create scheduled_emails table
    await client.query(`
      CREATE TABLE IF NOT EXISTS scheduled_emails (
        id SERIAL PRIMARY KEY,
        job_id VARCHAR(255) UNIQUE NOT NULL,
        recipient_email VARCHAR(255) NOT NULL,
        sender_email VARCHAR(255) NOT NULL,
        subject TEXT NOT NULL,
        body TEXT NOT NULL,
        scheduled_time TIMESTAMP NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        error_message TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_scheduled_emails_status ON scheduled_emails(status);
      CREATE INDEX IF NOT EXISTS idx_scheduled_emails_scheduled_time ON scheduled_emails(scheduled_time);
      CREATE INDEX IF NOT EXISTS idx_scheduled_emails_job_id ON scheduled_emails(job_id);
    `);

    // Create sent_emails table
    await client.query(`
      CREATE TABLE IF NOT EXISTS sent_emails (
        id SERIAL PRIMARY KEY,
        job_id VARCHAR(255) UNIQUE NOT NULL,
        recipient_email VARCHAR(255) NOT NULL,
        sender_email VARCHAR(255) NOT NULL,
        subject TEXT NOT NULL,
        body TEXT NOT NULL,
        sent_time TIMESTAMP NOT NULL,
        status VARCHAR(50) DEFAULT 'sent',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        error_message TEXT,
        ethereal_message_id VARCHAR(255)
      );

      CREATE INDEX IF NOT EXISTS idx_sent_emails_status ON sent_emails(status);
      CREATE INDEX IF NOT EXISTS idx_sent_emails_sent_time ON sent_emails(sent_time);
      CREATE INDEX IF NOT EXISTS idx_sent_emails_job_id ON sent_emails(job_id);
    `);

    // Create email_rate_limit_counters table
    await client.query(`
      CREATE TABLE IF NOT EXISTS email_rate_limit_counters (
        id SERIAL PRIMARY KEY,
        sender_email VARCHAR(255) NOT NULL,
        hour_window VARCHAR(50) NOT NULL,
        count INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(sender_email, hour_window)
      );

      CREATE INDEX IF NOT EXISTS idx_rate_limit_sender_hour ON email_rate_limit_counters(sender_email, hour_window);
    `);

    console.log('✅ Database tables initialized');
  } catch (error) {
    console.error('❌ Failed to create tables:', error);
    throw error;
  } finally {
    client.release();
  }
}

export function getPool() {
  return pool;
}

export async function closeDatabase() {
  await pool.end();
}
