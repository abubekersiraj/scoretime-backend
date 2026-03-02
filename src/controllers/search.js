const { query } = require('../config/database');

async function search(req, res, next) {
  try {
    const { q } = req.query;
    const lang  = req.lang;

    if (!q || q.trim().length < 2) {
      return res.json({ success: true, data: { teams: [], players: [] } });
    }

    const term = q.trim();

    const [teamsRes, playersRes] = await Promise.all([
      query(`
        SELECT
          t.id, t.logo_url, t.country,
          COALESCE(t.name_translations->>$2, t.name_translations->>'en', t.name) AS name,
          similarity(t.name, $1) AS score
        FROM teams t
        WHERE t.name % $1
        ORDER BY score DESC
        LIMIT 10
      `, [term, lang]),

      query(`
        SELECT
          p.id, p.photo_url, p.nationality,
          COALESCE(p.name_translations->>$2, p.name_translations->>'en', p.name) AS name,
          similarity(p.name, $1) AS score
        FROM players p
        WHERE p.name % $1
        ORDER BY score DESC
        LIMIT 10
      `, [term, lang])
    ]);

    res.json({
      success: true,
      query:   term,
      data: {
        teams:   teamsRes.rows,
        players: playersRes.rows,
      }
    });

  } catch (err) { next(err); }
}

module.exports = { search };
