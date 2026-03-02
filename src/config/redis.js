require('dotenv').config();
const Redis = require('ioredis');
const logger = require('../utils/logger');

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT) || 6379,
  retryStrategy: (times) => {
    const maxRetries = 15;
    if (times > maxRetries) {
      logger.error(`Redis unavailable after ${maxRetries} retries; stopping reconnect attempts`);
      return null;
    }
    const delay = Math.min(times * 100, 3000);
    logger.warn(`Redis retry attempt ${times}, waiting ${delay}ms`);
    return delay;
  },
  maxRetriesPerRequest: 3
});

redis.on('connect', () => logger.info('✅ Redis connected'));
redis.on('error',   (err) => logger.error('Redis error', err.message));

async function getCache(key) {
  try {
    const value = await redis.get(key);
    return value ? JSON.parse(value) : null;
  } catch (err) {
    logger.error(`Cache GET failed: ${key}`, err.message);
    return null;
  }
}

async function setCache(key, data, ttlSeconds) {
  try {
    await redis.setex(key, ttlSeconds, JSON.stringify(data));
  } catch (err) {
    logger.error(`Cache SET failed: ${key}`, err.message);
  }
}

async function deleteCache(key) {
  try {
    await redis.del(key);
  } catch (err) {
    logger.error(`Cache DEL failed: ${key}`, err.message);
  }
}

async function deletePattern(pattern) {
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
      logger.debug(`Deleted ${keys.length} cache keys matching: ${pattern}`);
    }
  } catch (err) {
    logger.error(`Cache pattern delete failed: ${pattern}`, err.message);
  }
}

module.exports = { redis, getCache, setCache, deleteCache, deletePattern };
