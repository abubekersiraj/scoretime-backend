const { getLineup } = require('../apiFootball/lineups');
const { query } = require('../../config/database');
const { queueTranslation } = require('../translation/batchTranslate');
const logger = require('../../utils/logger');

async function prefetchLineups() {
  const upcoming = await query(`
    SELECT f.id
    FROM fixtures f
    JOIN leagues l ON l.id = f.league_id
    WHERE l.is_tracked = true
      AND l.coverage_fixtures_lineups = true
      AND f.lineups_fetched = false
      AND f.status_short = 'NS'
      AND f.kickoff_at BETWEEN NOW() + INTERVAL '60 minutes'
                            AND NOW() + INTERVAL '90 minutes'
  `);

  if (upcoming.rows.length === 0) return;

  logger.info(`Prefetching lineups for ${upcoming.rows.length} fixtures`);

  for (const fixture of upcoming.rows) {
    try {
      const data    = await getLineup(fixture.id);
      const lineups = data.response || [];

      for (const teamLineup of lineups) {
        const allPlayers = [
          ...teamLineup.startXI.map(p => ({ ...p, starter: true  })),
          ...teamLineup.substitutes.map(p => ({ ...p, starter: false }))
        ];

        for (const entry of allPlayers) {
          const p = entry.player;

          await query(`
            INSERT INTO fixture_lineups (
              fixture_id, team_id, formation,
              coach_id, coach_name,
              player_id, player_name,
              shirt_number, position, grid, is_starter,
              player_kit_primary, gk_kit_primary
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
            ON CONFLICT (fixture_id, team_id, player_id) DO NOTHING
          `, [
            fixture.id,
            teamLineup.team.id,
            teamLineup.formation,
            teamLineup.coach?.id,
            teamLineup.coach?.name,
            p.id,
            p.name,
            p.number,
            p.pos,
            p.grid,
            entry.starter,
            teamLineup.team.colors?.player?.primary,
            teamLineup.team.colors?.goalkeeper?.primary
          ]);

          if (p.id && p.name) {
            await queueTranslation('player', p.id, p.name);
          }
        }
      }

      await query(
        'UPDATE fixtures SET lineups_fetched = true WHERE id = $1',
        [fixture.id]
      );

      logger.debug(`Lineups stored for fixture ${fixture.id}`);

    } catch (err) {
      logger.error(`Lineup prefetch failed for fixture ${fixture.id}`, err.message);
    }
  }
}

module.exports = { prefetchLineups };
