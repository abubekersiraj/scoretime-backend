const { getFixturesByDate } = require('../apiFootball/fixtures');
const { query, withTransaction } = require('../../config/database');
const { deletePattern } = require('../../config/redis');
const { TRACKED_IDS } = require('../../config/leagues');
const { queueTranslationBatch } = require('../translation/batchTranslate');
const logger = require('../../utils/logger');

async function upsertTeamReturningIsNew(client, team) {
  const result = await client.query(`
    INSERT INTO teams (id, name, logo_url)
    VALUES ($1, $2, $3)
    ON CONFLICT (id) DO UPDATE SET
      name       = EXCLUDED.name,
      logo_url   = EXCLUDED.logo_url,
      updated_at = NOW()
    RETURNING (xmax = 0) AS is_new
  `, [team.id, team.name, team.logo]);
  return result.rows[0]?.is_new === true;
}

async function safeUpsertVenue(client, venue) {
  // Returns the venue id if successful, null if anything fails.
  // A missing venue should never block a fixture from being stored.
  if (!venue?.id) return null;
  try {
    await client.query(`
      INSERT INTO venues (id, name, city)
      VALUES ($1, $2, $3)
      ON CONFLICT (id) DO NOTHING
    `, [venue.id, venue.name || null, venue.city || null]);
    return venue.id;
  } catch (err) {
    logger.warn(`Venue upsert failed for id ${venue.id} — storing fixture without venue`, err.message);
    return null;
  }
}

async function syncFixturesForDate(date) {
  logger.info(`Syncing fixtures for: ${date}`);
  try {
    const data    = await getFixturesByDate(date);
    const all     = data.response || [];
    const tracked = all.filter(item => TRACKED_IDS.has(item.league.id));

    logger.info(`${tracked.length} tracked fixtures out of ${all.length} global on ${date}`);

    const toTranslate = [];

    await withTransaction(async (client) => {
      for (const item of tracked) {
        const f = item.fixture;

        // Upsert league
        await client.query(`
          INSERT INTO leagues (id, name, type, country_name, logo_url, season, is_tracked)
          VALUES ($1,$2,$3,$4,$5,$6,true)
          ON CONFLICT (id) DO UPDATE SET
            name       = EXCLUDED.name,
            updated_at = NOW()
        `, [
          item.league.id, item.league.name,
          item.league.type || 'League', item.league.country,
          item.league.logo, item.league.season
        ]);

        // Upsert teams
        const homeIsNew = await upsertTeamReturningIsNew(client, item.teams.home);
        const awayIsNew = await upsertTeamReturningIsNew(client, item.teams.away);

        if (homeIsNew) toTranslate.push({ entityType: 'team', entityId: item.teams.home.id, entityName: item.teams.home.name });
        if (awayIsNew) toTranslate.push({ entityType: 'team', entityId: item.teams.away.id, entityName: item.teams.away.name });

        // Upsert venue safely — returns null if it fails
        const venueId = await safeUpsertVenue(client, f.venue);

        // Upsert fixture
        await client.query(`
          INSERT INTO fixtures (
            id, league_id, season, round,
            home_team_id, away_team_id,
            status_short, status_long,
            kickoff_at, timezone, venue_id, referee
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
          ON CONFLICT (id) DO UPDATE SET
            status_short = EXCLUDED.status_short,
            status_long  = EXCLUDED.status_long,
            kickoff_at   = EXCLUDED.kickoff_at,
            referee      = EXCLUDED.referee,
            venue_id     = COALESCE(fixtures.venue_id, EXCLUDED.venue_id),
            updated_at   = NOW()
        `, [
          f.id, item.league.id, item.league.season, item.league.round,
          item.teams.home.id, item.teams.away.id,
          f.status.short, f.status.long,
          f.date, f.timezone, venueId, f.referee
        ]);
      }
    });

    if (toTranslate.length > 0) {
      await queueTranslationBatch(toTranslate);
      logger.info(`Queued ${toTranslate.length} translation jobs for new teams`);
    }

    await deletePattern(`fixtures:date:${date}:*`);
    logger.info(`✅ Fixture sync complete for ${date}`);

  } catch (err) {
    logger.error(`Fixture sync failed for ${date}`, err.message);
  }
}

function getDateString(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

module.exports = { syncFixturesForDate, getDateString };
