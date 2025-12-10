import IORedis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

// Create a reusable connection configuration
// This points to the 'redis' service in your Docker Compose
export const redisConnection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  maxRetriesPerRequest: null, // Required by BullMQ
});