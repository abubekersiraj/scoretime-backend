const { query } = require('../config/database');
const { getCache, setCache } = require('../config/redis');

async function getById(req, res, next) {
  try {
    const { id }   = req.params;
    const { season } = req.query;
    const lang     = req.lang;
    const cacheKey = `player:${id}:${season || 'current'}:${lang}`;

    const cached = await getCache(cacheKey);
    if (cached) return res.json({ success: true, cached: true, data: cached });

    const [playerRes, statsRes] = await Promise.all([
      query(`
        SELECT
          p.id, p.age, p.birth_date, p.birth_place, p.birth_country,
          p.nationality, p.height, p.weight, p.injured, p.photo_url,
          COALESCE(p.name_translations->>$2, p.name_translations->>'en', p.name) AS name
        FROM players p WHERE p.id = $1
      `, [id, lang]),

      query(`
        SELECT
          ps.*,
          COALESCE(t.name_translations->>$3, t.name) AS team_name,
          t.logo_url AS team_logo,
          COALESCE(l.name_translations->>$3, l.name) AS league_name,
          l.logo_url AS league_logo
        FROM player_statistics ps
        JOIN teams   t ON t.id = ps.team_id
        JOIN leagues l ON l.id = ps.league_id
        WHERE ps.player_id = $1
          AND ps.season = COALESCE($2::integer,
            (SELECT MAX(season) FROM player_statistics WHERE player_id = $1)
          )
        ORDER BY ps.appearances DESC
      `, [id, season || null, lang])
    ]);

    if (playerRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Player not found' });
    }

    const data = { player: playerRes.rows[0], statistics: statsRes.rows };
    await setCache(cacheKey, data, 3600);
    res.json({ success: true, data });

  } catch (err) { next(err); }
}

module.exports = { getById };
