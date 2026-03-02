const { query } = require('../config/database');
const { getCache, setCache } = require('../config/redis');

async function getByLeague(req, res, next) {
  try {
    const { leagueId } = req.params;
    const { season }   = req.query;
    const lang         = req.lang;
    const cacheKey     = `standings:${leagueId}:${season || 'current'}:${lang}`;

    const cached = await getCache(cacheKey);
    if (cached) return res.json({ success: true, cached: true, data: cached });

    const result = await query(`
      SELECT
        s.rank, s.points, s.goals_diff, s.form,
        s.status, s.description, s.group_name, s.season,
        s.played, s.won, s.drawn, s.lost,
        s.goals_for, s.goals_against,
        s.home_played, s.home_won, s.home_drawn, s.home_lost,
        s.home_goals_for, s.home_goals_against,
        s.away_played, s.away_won, s.away_drawn, s.away_lost,
        s.away_goals_for, s.away_goals_against,
        t.id AS team_id, t.logo_url AS team_logo,
        COALESCE(t.name_translations->>$3, t.name_translations->>'en', t.name) AS team_name
      FROM standings s
      JOIN teams t ON t.id = s.team_id
      WHERE s.league_id = $1
        AND s.season = COALESCE($2::integer,
          (SELECT MAX(season) FROM standings WHERE league_id = $1)
        )
      ORDER BY s.group_name, s.rank
    `, [leagueId, season || null, lang]);

    // Group by group_name for competitions with multiple tables
    const grouped = {};
    for (const row of result.rows) {
      const key = row.group_name || 'Table';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(row);
    }

    await setCache(cacheKey, grouped, 3600 * 6);
    res.json({ success: true, data: grouped });

  } catch (err) { next(err); }
}

module.exports = { getByLeague };
