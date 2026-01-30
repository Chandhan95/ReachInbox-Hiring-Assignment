/**
 * Rate Limiting Utilities
 * 
 * Implements thread-safe rate limiting using Redis and database
 * for multi-instance deployments.
 */

import { getRedisClient } from './redis';
import { getPool } from './database';
import { config } from './config';

/**
 * Get current hour window for rate limiting
 * Format: YYYY-M-D-H (e.g., "2024-1-31-10")
 */
export function getHourWindow(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
}

/**
 * Get next hour window
 */
export function getNextHourWindow(): string {
  const nextHour = new Date();
  nextHour.setHours(nextHour.getHours() + 1);
  return `${nextHour.getFullYear()}-${nextHour.getMonth()}-${nextHour.getDate()}-${nextHour.getHours()}`;
}

/**
 * Get sent email count for current hour
 * Uses Redis cache with DB fallback for accuracy
 */
export async function getSentCountThisHour(senderEmail: string): Promise<number> {
  const hourWindow = getHourWindow();
  const cacheKey = `rate-limit:${senderEmail}:${hourWindow}`;

  try {
    // Try Redis cache first
    const redis = getRedisClient();
    const cached = await redis.get(cacheKey);
    if (cached) {
      return parseInt(cached, 10);
    }

    // Fallback to database
    const pool = getPool();
    const result = await pool.query(
      `SELECT count FROM email_rate_limit_counters 
       WHERE sender_email = $1 AND hour_window = $2`,
      [senderEmail, hourWindow]
    );

    const count = result.rows[0]?.count || 0;

    // Cache in Redis for 1 hour with 30s TTL
    await redis.setEx(cacheKey, 3600, count.toString());

    return count;
  } catch (error) {
    console.error('Failed to get sent count:', error);
    return 0;
  }
}

/**
 * Increment sent count and check if under limit
 * Returns true if still under limit, false if limit reached
 */
export async function incrementAndCheckLimit(senderEmail: string): Promise<boolean> {
  const hourWindow = getHourWindow();
  const currentCount = await getSentCountThisHour(senderEmail);
  const remaining = config.queue.maxEmailsPerHour - currentCount;

  if (remaining <= 0) {
    return false;
  }

  // Increment in database (atomic)
  const pool = getPool();
  try {
    await pool.query(
      `INSERT INTO email_rate_limit_counters (sender_email, hour_window, count)
       VALUES ($1, $2, 1)
       ON CONFLICT (sender_email, hour_window) DO UPDATE SET count = count + 1, updated_at = NOW()`,
      [senderEmail, hourWindow]
    );

    // Invalidate Redis cache
    const redis = getRedisClient();
    const cacheKey = `rate-limit:${senderEmail}:${hourWindow}`;
    await redis.del(cacheKey);

    return true;
  } catch (error) {
    console.error('Failed to increment rate limit:', error);
    return false;
  }
}

/**
 * Calculate delay until next hour window
 */
export function getDelayUntilNextHour(): number {
  const now = new Date();
  const nextHour = new Date(now);
  nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
  return nextHour.getTime() - now.getTime();
}

/**
 * Check if sender has capacity in current hour
 */
export async function hasCapacity(senderEmail: string): Promise<boolean> {
  const currentCount = await getSentCountThisHour(senderEmail);
  return currentCount < config.queue.maxEmailsPerHour;
}

/**
 * Get remaining capacity for sender this hour
 */
export async function getRemainingCapacity(senderEmail: string): Promise<number> {
  const currentCount = await getSentCountThisHour(senderEmail);
  return Math.max(0, config.queue.maxEmailsPerHour - currentCount);
}
