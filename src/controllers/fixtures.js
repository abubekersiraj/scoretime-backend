const { query } = require('../config/database');
const { getCache, setCache } = require('../config/redis');
const { getFixtureEvents, getFixtureStatistics, getFixturePlayers } = require('../services/apiFootball/statistics');
const { syncFixturesForDate } = require('../services/scheduler/fixtureSync');
const logger = require('../utils/logger');

// GET /api/fixtures/live
async function getLive(req, res, next) {
  try {
    const lang      = req.lang;
    const cacheKey  = `fixtures:live:${lang}`;
    const cached    = await getCache(cacheKey);
    if (cached) return res.json({ success: true, cached: true, data: cached });

    const result = await query(`
      SELECT
        f.id, f.status_short, f.status_long,
        f.elapsed, f.elapsed_extra,
        f.goals_home, f.goals_away,
        f.ht_home, f.ht_away,
        f.kickoff_at, f.round,
        ht.id   AS home_id,
        COALESCE(ht.name_translations->>$1, ht.name_translations->>'en', ht.name) AS home_name,
        ht.logo_url AS home_logo,
        at.id   AS away_id,
        COALESCE(at.name_translations->>$1, at.name_translations->>'en', at.name) AS away_name,
        at.logo_url AS away_logo,
        l.id    AS league_id,
        COALESCE(l.name_translations->>$1, l.name_translations->>'en', l.name) AS league_name,
        l.logo_url AS league_logo,
        l.country_name, l.season
      FROM fixtures f
      JOIN teams   ht ON ht.id = f.home_team_id
      JOIN teams   at ON at.id = f.away_team_id
      JOIN leagues l  ON l.id  = f.league_id
      WHERE f.status_short IN ('1H','2H','HT','ET','BT','P','LIVE')
        AND l.is_tracked = true
      ORDER BY f.kickoff_at ASC
    `, [lang]);

    await setCache(cacheKey, result.rows, 25);
    res.json({ success: true, count: result.rows.length, data: result.rows });

  } catch (err) { next(err); }
}

// GET /api/fixtures/date/:date
async function getByDate(req, res, next) {
  try {
    const { date } = req.params;
    const lang     = req.lang;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'Date must be YYYY-MM-DD' });
    }

    // Check if we have data for this date — lazy load if not
    const check = await query(
      `SELECT COUNT(*) AS count FROM fixtures f
       JOIN leagues l ON l.id = f.league_id
       WHERE DATE(f.kickoff_at) = $1 AND l.is_tracked = true`,
      [date]
    );

    if (parseInt(check.rows[0].count) === 0) {
      logger.info(`No fixtures for ${date} in DB — fetching from API`);
      await syncFixturesForDate(date);
    }

    const result = await query(`
      SELECT
        f.id, f.status_short, f.status_long,
        f.elapsed, f.goals_home, f.goals_away,
        f.kickoff_at, f.round,
        ht.id   AS home_id,
        COALESCE(ht.name_translations->>$2, ht.name_translations->>'en', ht.name) AS home_name,
        ht.logo_url AS home_logo,
        at.id   AS away_id,
        COALESCE(at.name_translations->>$2, at.name_translations->>'en', at.name) AS away_name,
        at.logo_url AS away_logo,
        l.id    AS league_id,
        COALESCE(l.name_translations->>$2, l.name_translations->>'en', l.name) AS league_name,
        l.logo_url AS league_logo,
        l.country_name
      FROM fixtures f
      JOIN teams   ht ON ht.id = f.home_team_id
      JOIN teams   at ON at.id = f.away_team_id
      JOIN leagues l  ON l.id  = f.league_id
      WHERE DATE(f.kickoff_at) = $1
        AND l.is_tracked = true
      ORDER BY l.country_name, f.kickoff_at ASC
    `, [date, lang]);

    res.json({ success: true, date, count: result.rows.length, data: result.rows });

  } catch (err) { next(err); }
}

// GET /api/fixtures/:id/detail
async function getDetail(req, res, next) {
  try {
    const fixtureId = parseInt(req.params.id);
    const lang      = req.lang;
    const cacheKey  = `fixture:${fixtureId}:detail:${lang}`;

    const cached = await getCache(cacheKey);
    if (cached) return res.json({ success: true, cached: true, data: cached });

    // Check what status this fixture is
    const fixtureCheck = await query(
      'SELECT status_short, enriched FROM fixtures WHERE id = $1',
      [fixtureId]
    );

    if (fixtureCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Fixture not found' });
    }

    const { status_short, enriched } = fixtureCheck.rows[0];
    const finishedStatuses = ['FT','AET','PEN','ABD','AWD'];
    const isFinished = finishedStatuses.includes(status_short);

    if (isFinished && enriched) {
      // Completed and enriched — serve entirely from DB, zero API calls
      const data = await getCompletedDetail(fixtureId, lang);
      await setCache(cacheKey, data, 3600);
      return res.json({ success: true, cached: false, data });
    }

    // Live match — fetch from API in parallel (3 calls at once)
    logger.debug(`Live detail fetch for fixture ${fixtureId}`);
    const [eventsData, statsData, playersData] = await Promise.all([
      getFixtureEvents(fixtureId),
      getFixtureStatistics(fixtureId),
      getFixturePlayers(fixtureId),
    ]);

    const data = {
      events:     eventsData.response  || [],
      statistics: statsData.response   || [],
      players:    playersData.response || [],
    };

    await setCache(cacheKey, data, 55);
    res.json({ success: true, cached: false, data });

  } catch (err) { next(err); }
}

async function getCompletedDetail(fixtureId, lang) {
  const [fixtureRes, eventsRes, lineupRes, statsRes, playersRes] = await Promise.all([

    query(`
      SELECT
        f.*,
        COALESCE(ht.name_translations->>$2, ht.name) AS home_name, ht.logo_url AS home_logo,
        COALESCE(at.name_translations->>$2, at.name) AS away_name, at.logo_url AS away_logo,
        COALESCE(l.name_translations->>$2,  l.name)  AS league_name, l.logo_url AS league_logo,
        v.name AS venue_name, v.city, v.capacity
      FROM fixtures f
      JOIN teams   ht ON ht.id = f.home_team_id
      JOIN teams   at ON at.id = f.away_team_id
      JOIN leagues l  ON l.id  = f.league_id
      LEFT JOIN venues v ON v.id = f.venue_id
      WHERE f.id = $1
    `, [fixtureId, lang]),

    query(`
      SELECT
        fe.*,
        COALESCE(p.name_translations->>$2, p.name, fe.player_name) AS player_display_name,
        COALESCE(t.name_translations->>$2, t.name)                  AS team_display_name
      FROM fixture_events fe
      LEFT JOIN players p ON p.id = fe.player_id
      LEFT JOIN teams   t ON t.id = fe.team_id
      WHERE fe.fixture_id = $1
      ORDER BY fe.elapsed, fe.elapsed_extra NULLS LAST
    `, [fixtureId, lang]),

    query(`
      SELECT
        fl.*,
        COALESCE(p.name_translations->>$2, p.name, fl.player_name) AS player_display_name,
        COALESCE(t.name_translations->>$2, t.name)                  AS team_display_name
      FROM fixture_lineups fl
      LEFT JOIN players p ON p.id = fl.player_id
      LEFT JOIN teams   t ON t.id = fl.team_id
      WHERE fl.fixture_id = $1
      ORDER BY fl.team_id, fl.is_starter DESC, fl.shirt_number
    `, [fixtureId, lang]),

    query(`
      SELECT fs.*,
        COALESCE(t.name_translations->>$2, t.name) AS team_display_name
      FROM fixture_statistics fs
      JOIN teams t ON t.id = fs.team_id
      WHERE fs.fixture_id = $1
    `, [fixtureId, lang]),

    query(`
      SELECT
        fps.*,
        COALESCE(p.name_translations->>$2, p.name, fps.player_name) AS player_display_name
      FROM fixture_player_statistics fps
      LEFT JOIN players p ON p.id = fps.player_id
      WHERE fps.fixture_id = $1
      ORDER BY fps.rating DESC NULLS LAST
    `, [fixtureId, lang]),
  ]);

  return {
    fixture:    fixtureRes.rows[0],
    events:     eventsRes.rows,
    lineups:    lineupRes.rows,
    statistics: statsRes.rows,
    players:    playersRes.rows,
  };
}

module.exports = { getLive, getByDate, getDetail };
