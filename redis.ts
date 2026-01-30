import { createClient } from 'redis';
import { config } from './config';

const redisClient = createClient({
  socket: {
    host: config.redis.host,
    port: config.redis.port,
  },
});

redisClient.on('error', (err) => {
  console.error('Redis Client Error', err);
});

export async function initializeRedis() {
  try {
    await redisClient.connect();
    console.log('✅ Redis connection successful');
  } catch (error) {
    console.error('❌ Redis connection failed:', error);
    process.exit(1);
  }
}

export function getRedisClient() {
  return redisClient;
}

export async function closeRedis() {
  await redisClient.quit();
}
