const { getLiveFixtures } = require('../apiFootball/fixtures');
const { query, withTransaction } = require('../../config/database');
const { setCache } = require('../../config/redis');
const { TRACKED_IDS } = require('../../config/leagues');
const { queueTranslation } = require('../translation/batchTranslate');
const logger = require('../../utils/logger');

async function isLiveWindowActive() {
  const result = await query(`
    SELECT COUNT(*) AS count FROM fixtures
    WHERE
      status_short IN ('1H','2H','HT','ET','BT','P','LIVE')
      OR (
        status_short = 'NS'
        AND kickoff_at <= NOW()
        AND kickoff_at >= NOW() - INTERVAL '3 hours'
      )
  `);
  return parseInt(result.rows[0].count) > 0;
}

async function safeUpsertLeague(client, league) {
  try {
    await client.query(`
      INSERT INTO leagues (id, name, type, country_name, logo_url, season, is_tracked)
      VALUES ($1,$2,$3,$4,$5,$6, $7)
      ON CONFLICT (id) DO UPDATE SET
        name       = EXCLUDED.name,
        updated_at = NOW()
    `, [
      league.id, league.name, league.type || 'League',
      league.country, league.logo, league.season,
      TRACKED_IDS.has(league.id)
    ]);
  } catch (err) {
    logger.warn(`League upsert failed id ${league.id}`, err.message);
  }
}

async function safeUpsertVenue(client, venue) {
  if (!venue?.id) return null;
  try {
    await client.query(`
      INSERT INTO venues (id, name, city)
      VALUES ($1,$2,$3)
      ON CONFLICT (id) DO NOTHING
    `, [venue.id, venue.name || null, venue.city || null]);
    return venue.id;
  } catch (err) {
    return null;
  }
}

async function upsertTeam(client, team) {
  const result = await client.query(`
    INSERT INTO teams (id, name, logo_url)
    VALUES ($1,$2,$3)
    ON CONFLICT (id) DO UPDATE SET
      name       = EXCLUDED.name,
      logo_url   = EXCLUDED.logo_url,
      updated_at = NOW()
    RETURNING (xmax = 0) AS is_new
  `, [team.id, team.name, team.logo]);
  if (result.rows[0]?.is_new) {
    await queueTranslation('team', team.id, team.name);
  }
}

async function processLiveFixture(item, client) {
  const f     = item.fixture;
  const goals = item.goals;
  const score = item.score;

  await safeUpsertLeague(client, item.league);
  await upsertTeam(client, item.teams.home);
  await upsertTeam(client, item.teams.away);
  const venueId = await safeUpsertVenue(client, f.venue);

  await client.query(`
    INSERT INTO fixtures (
      id, league_id, season, round,
      home_team_id, away_team_id,
      goals_home, goals_away,
      ht_home, ht_away, ft_home, ft_away,
      et_home, et_away, pen_home, pen_away,
      status_short, status_long,
      elapsed, elapsed_extra,
      kickoff_at, venue_id, referee,
      updated_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
      $11,$12,$13,$14,$15,$16,$17,$18,
      $19,$20,$21,$22,$23,NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      goals_home    = EXCLUDED.goals_home,
      goals_away    = EXCLUDED.goals_away,
      ht_home       = EXCLUDED.ht_home,
      ht_away       = EXCLUDED.ht_away,
      ft_home       = EXCLUDED.ft_home,
      ft_away       = EXCLUDED.ft_away,
      et_home       = EXCLUDED.et_home,
      et_away       = EXCLUDED.et_away,
      pen_home      = EXCLUDED.pen_home,
      pen_away      = EXCLUDED.pen_away,
      status_short  = EXCLUDED.status_short,
      status_long   = EXCLUDED.status_long,
      elapsed       = EXCLUDED.elapsed,
      elapsed_extra = EXCLUDED.elapsed_extra,
      updated_at    = NOW()
  `, [
    f.id, item.league.id, item.league.season, item.league.round,
    item.teams.home.id, item.teams.away.id,
    goals.home, goals.away,
    score.halftime?.home,  score.halftime?.away,
    score.fulltime?.home,  score.fulltime?.away,
    score.extratime?.home, score.extratime?.away,
    score.penalty?.home,   score.penalty?.away,
    f.status.short, f.status.long,
    f.status.elapsed, f.status.extra,
    f.date, venueId, f.referee
  ]);
}

async function markForEnrichment(allLive) {
  const finishedStatuses = ['FT','AET','PEN','ABD','AWD'];
  const finishedIds = allLive
    .filter(item => finishedStatuses.includes(item.fixture.status.short))
    .map(item => item.fixture.id);
  if (finishedIds.length === 0) return;
  await query(`
    UPDATE fixtures SET enriched = false
    WHERE id = ANY($1) AND enriched = true
  `, [finishedIds]);
}

async function syncLiveScores() {
  try {
    const windowActive = await isLiveWindowActive();
    if (!windowActive) return;

    logger.info('🔴 Live window active — fetching scores');
    const data    = await getLiveFixtures();
    const allLive = data.response || [];

    if (allLive.length === 0) return;

    logger.info(`Processing ${allLive.length} live matches`);

    await withTransaction(async (client) => {
      for (const item of allLive) {
        await processLiveFixture(item, client);
      }
    });

    await setCache('fixtures:live:all', allLive, 25);
    const trackedLive = allLive.filter(item => TRACKED_IDS.has(item.league.id));
    await setCache('fixtures:live:tracked', trackedLive, 25);

    await markForEnrichment(allLive);
    logger.info(`✅ Live sync complete — ${allLive.length} matches`);

  } catch (err) {
    logger.error('Live sync failed', err.message);
  }
}

module.exports = { syncLiveScores };
