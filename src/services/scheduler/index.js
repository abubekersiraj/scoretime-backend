const cron = require('node-cron');

const { syncLiveScores }        = require('./liveEngine');
const { syncFixturesForDate, getDateString } = require('./fixtureSync');
const { syncAllStandings }      = require('./standingsSync');
const { prefetchLineups }       = require('./lineupPrefetch');
const { enrichFinishedFixtures }= require('./postMatchEnrichment');
const { runWeeklySync }         = require('./weeklySync');
const { processPendingTranslations } = require('../translation/batchTranslate');
const logger = require('../../utils/logger');

function startScheduler() {
  logger.info('🚀 Registering scheduled jobs...');

  // Live scores — every 30 seconds
  // node-cron's smallest unit is 1 minute, so we use two jobs
  // offset by 30 seconds to achieve 30s polling
  cron.schedule('* * * * *',   syncLiveScores);  // :00 of every minute
  cron.schedule('30 * * * * *', syncLiveScores); // :30 of every minute

  // Today's fixtures — every 3 hours
  cron.schedule('0 */3 * * *', () => syncFixturesForDate(getDateString(0)));

  // Tomorrow's fixtures — once at midnight
  cron.schedule('0 0 * * *',   () => syncFixturesForDate(getDateString(1)));

  // Standings — 6am and 10pm daily
  cron.schedule('0 6,22 * * *', syncAllStandings);

  // Lineup prefetch — every 30 minutes
  cron.schedule('*/30 * * * *', prefetchLineups);

  // Post-match enrichment — every 5 minutes
  cron.schedule('*/5 * * * *',  enrichFinishedFixtures);

  // Translation jobs — every 2 minutes
  cron.schedule('*/2 * * * *',  processPendingTranslations);

  // Weekly sync — Sunday 3am
  cron.schedule('0 3 * * 0',    runWeeklySync);

  logger.info('✅ All scheduled jobs registered');
}

async function runStartupSync() {
  logger.info('⚡ Running startup sync...');

  // Fetch today and tomorrow immediately so DB is populated
  // before the first user request arrives
  await syncFixturesForDate(getDateString(0));
  await syncFixturesForDate(getDateString(1));

  // Enrich any finished fixtures from yesterday that we may have missed
  await enrichFinishedFixtures();

  // Process any translation jobs that accumulated
  await processPendingTranslations();

  logger.info('✅ Startup sync complete');
}

module.exports = { startScheduler, runStartupSync };
