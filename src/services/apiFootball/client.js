require('dotenv').config();
const axios = require('axios');
const { query } = require('../../config/database');
const logger = require('../../utils/logger');

const apiClient = axios.create({
  baseURL:  process.env.API_FOOTBALL_BASE_URL,
  timeout:  15000,
  headers:  { 'x-apisports-key': process.env.API_FOOTBALL_KEY }
});

// Track if we've hit the daily limit — stops all calls for the session
let rateLimitHit = false;
let rateLimitResetTime = null;

function isRateLimited() {
  if (!rateLimitHit) return false;
  // Reset after midnight UTC (when API resets)
  const now = new Date();
  const midnight = new Date();
  midnight.setUTCHours(24, 0, 0, 0);
  if (now >= midnight) {
    rateLimitHit = false;
    logger.info('🔓 API rate limit reset — resuming calls');
    return false;
  }
  return true;
}

async function fetchFromAPI(endpoint, params = {}) {
  if (isRateLimited()) {
    logger.warn(`⛔ Skipping API call — daily limit hit. Endpoint: ${endpoint}`);
    throw new Error('RATE_LIMIT_HIT');
  }

  const startTime = Date.now();
  let status = 'success';
  let resultsCount = 0;
  let errorMessage = null;

  try {
    const response = await apiClient.get(endpoint, { params });
    const data = response.data;
    resultsCount = data.results || 0;

    if (data.errors && Object.keys(data.errors).length > 0) {
      const errMsg = JSON.stringify(data.errors);
      if (errMsg.includes('token')) {
        throw new Error('Invalid API key — check API_FOOTBALL_KEY in .env');
      }
      if (errMsg.includes('requests') || errMsg.includes('limit')) {
        rateLimitHit = true;
        logger.error('⛔ Daily API limit reached — pausing all calls until midnight UTC');
        throw new Error('RATE_LIMIT_HIT');
      }
      throw new Error(`API error: ${errMsg}`);
    }

    return data;

  } catch (err) {
    if (err.response?.status === 429) {
      rateLimitHit = true;
      status = 'rate_limited';
      logger.error('⛔ HTTP 429 — Daily API limit reached');
    } else if (err.message === 'RATE_LIMIT_HIT') {
      status = 'rate_limited';
    } else {
      status = 'error';
    }
    errorMessage = err.message;
    throw err;

  } finally {
    const responseTimeMs = Date.now() - startTime;
    try {
      await query(
        `INSERT INTO scheduler_log
         (endpoint, params, status, results_count, response_time_ms, error_message)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [endpoint, JSON.stringify(params), status, resultsCount, responseTimeMs, errorMessage]
      );
    } catch (logErr) {
      logger.error('Failed to write scheduler_log', logErr.message);
    }
  }
}

module.exports = { fetchFromAPI };
