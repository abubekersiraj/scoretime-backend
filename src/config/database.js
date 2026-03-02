require('dotenv').config();
const { Pool } = require('pg');
const logger = require('../utils/logger');

const pool = new Pool({
  host:                    process.env.DB_HOST,
  port:                    parseInt(process.env.DB_PORT),
  database:                process.env.DB_NAME,
  user:                    process.env.DB_USER,
  password:                process.env.DB_PASSWORD,
  max:                     10,
  idleTimeoutMillis:       30000,
  connectionTimeoutMillis: 5000
});

pool.on('error', (err) => logger.error('Unexpected DB pool error', err.message));

pool.connect((err, client, release) => {
  if (err) {
    logger.error('PostgreSQL connection FAILED', err.message);
    logger.error('Check DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD in .env');
  } else {
    logger.info('✅ PostgreSQL connected');
    release();
  }
});

const query = (text, params) => pool.query(text, params);

async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { query, withTransaction, pool };
