const { query } = require('../config/database');
const { getCache, setCache } = require('../config/redis');

async function getTracked(req, res, next) {
  try {
    const lang     = req.lang;
    const cacheKey = `leagues:tracked:${lang}`;

    const cached = await getCache(cacheKey);
    if (cached) return res.json({ success: true, cached: true, data: cached });

    const result = await query(`
      SELECT
        l.id, l.type, l.season, l.logo_url, l.country_name,
        COALESCE(l.name_translations->>$1, l.name_translations->>'en', l.name) AS name
      FROM leagues l
      WHERE l.is_tracked = true
      ORDER BY l.country_name, l.name
    `, [lang]);

    await setCache(cacheKey, result.rows, 3600 * 24);
    res.json({ success: true, data: result.rows });

  } catch (err) { next(err); }
}

async function getTopPlayers(req, res, next) {
  try {
    const { leagueId, category } = req.params;
    const { season } = req.query;
    const lang       = req.lang;
    const cacheKey   = `top:${leagueId}:${category}:${season || 'current'}:${lang}`;

    const cached = await getCache(cacheKey);
    if (cached) return res.json({ success: true, cached: true, data: cached });

    const result = await query(`
      SELECT
        tp.rank, tp.stat_value, tp.appearances,
        tp.goals, tp.assists, tp.yellow_cards, tp.red_cards, tp.rating,
        tp.player_id,
        COALESCE(p.name_translations->>$4, p.name_translations->>'en', tp.player_name) AS player_name,
        p.photo_url AS player_photo,
        COALESCE(t.name_translations->>$4, t.name, tp.team_name) AS team_name,
        t.logo_url AS team_logo
      FROM top_players tp
      LEFT JOIN players p ON p.id = tp.player_id
      LEFT JOIN teams   t ON t.id = tp.team_id
      WHERE tp.league_id = $1
        AND tp.category  = $2
        AND tp.season    = COALESCE($3::integer,
          (SELECT MAX(season) FROM top_players WHERE league_id = $1)
        )
      ORDER BY tp.rank
    `, [leagueId, category, season || null, lang]);

    await setCache(cacheKey, result.rows, 3600 * 24);
    res.json({ success: true, data: result.rows });

  } catch (err) { next(err); }
}

module.exports = { getTracked, getTopPlayers };
