const { query } = require('../config/database');
const { getCache, setCache } = require('../config/redis');

async function getById(req, res, next) {
  try {
    const { id }   = req.params;
    const lang     = req.lang;
    const cacheKey = `team:${id}:${lang}`;

    const cached = await getCache(cacheKey);
    if (cached) return res.json({ success: true, cached: true, data: cached });

    const [teamRes, squadRes] = await Promise.all([
      query(`
        SELECT
          t.id, t.founded, t.is_national, t.logo_url, t.country,
          COALESCE(t.name_translations->>$2, t.name_translations->>'en', t.name) AS name,
          v.name AS venue_name, v.city, v.capacity, v.surface, v.image_url
        FROM teams t
        LEFT JOIN venues v ON v.id = t.venue_id
        WHERE t.id = $1
      `, [id, lang]),

      query(`
        SELECT
          ts.squad_number, ts.position, ts.season,
          p.id AS player_id, p.photo_url, p.nationality,
          COALESCE(p.name_translations->>$2, p.name_translations->>'en', p.name) AS player_name
        FROM team_squads ts
        JOIN players p ON p.id = ts.player_id
        WHERE ts.team_id = $1
          AND ts.season = (SELECT MAX(season) FROM team_squads WHERE team_id = $1)
        ORDER BY
          CASE ts.position
            WHEN 'Goalkeeper' THEN 1
            WHEN 'Defender'   THEN 2
            WHEN 'Midfielder' THEN 3
            WHEN 'Attacker'   THEN 4
            ELSE 5
          END, ts.squad_number
      `, [id, lang])
    ]);

    if (teamRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Team not found' });
    }

    const data = { team: teamRes.rows[0], squad: squadRes.rows };
    await setCache(cacheKey, data, 3600);
    res.json({ success: true, data });

  } catch (err) { next(err); }
}

module.exports = { getById };
