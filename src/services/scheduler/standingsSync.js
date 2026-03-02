const { getStandings } = require('../apiFootball/standings');
const { query } = require('../../config/database');
const { deletePattern } = require('../../config/redis');
const { TRACKED_LEAGUES } = require('../../config/leagues');
const throttleQueue = require('../../utils/throttleQueue');
const logger = require('../../utils/logger');

async function syncStandingsForLeague(leagueId, season) {
  try {
    const data       = await getStandings(leagueId, season);
    const leagueData = data.response?.[0]?.league;
    if (!leagueData?.standings) return;

    // A competition can have multiple tables (group stages etc.)
    for (const table of leagueData.standings) {
      for (const entry of table) {
        await query(`
          INSERT INTO standings (
            league_id, season, team_id, rank, points, goals_diff,
            group_name, form, status, description,
            played, won, drawn, lost, goals_for, goals_against,
            home_played, home_won, home_drawn, home_lost,
            home_goals_for, home_goals_against,
            away_played, away_won, away_drawn, away_lost,
            away_goals_for, away_goals_against,
            updated_at
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
            $11,$12,$13,$14,$15,$16,
            $17,$18,$19,$20,$21,$22,
            $23,$24,$25,$26,$27,$28,
            NOW()
          )
          ON CONFLICT (league_id, season, team_id, group_name)
          DO UPDATE SET
            rank              = EXCLUDED.rank,
            points            = EXCLUDED.points,
            goals_diff        = EXCLUDED.goals_diff,
            form              = EXCLUDED.form,
            status            = EXCLUDED.status,
            description       = EXCLUDED.description,
            played            = EXCLUDED.played,
            won               = EXCLUDED.won,
            drawn             = EXCLUDED.drawn,
            lost              = EXCLUDED.lost,
            goals_for         = EXCLUDED.goals_for,
            goals_against     = EXCLUDED.goals_against,
            home_played       = EXCLUDED.home_played,
            home_won          = EXCLUDED.home_won,
            home_drawn        = EXCLUDED.home_drawn,
            home_lost         = EXCLUDED.home_lost,
            home_goals_for    = EXCLUDED.home_goals_for,
            home_goals_against= EXCLUDED.home_goals_against,
            away_played       = EXCLUDED.away_played,
            away_won          = EXCLUDED.away_won,
            away_drawn        = EXCLUDED.away_drawn,
            away_lost         = EXCLUDED.away_lost,
            away_goals_for    = EXCLUDED.away_goals_for,
            away_goals_against= EXCLUDED.away_goals_against,
            updated_at        = NOW()
        `, [
          leagueId, season, entry.team.id,
          entry.rank, entry.points, entry.goalsDiff,
          leagueData.name, entry.form, entry.status, entry.description,
          entry.all.played, entry.all.win, entry.all.draw, entry.all.lose,
          entry.all.goals.for, entry.all.goals.against,
          entry.home.played, entry.home.win, entry.home.draw, entry.home.lose,
          entry.home.goals.for, entry.home.goals.against,
          entry.away.played, entry.away.win, entry.away.draw, entry.away.lose,
          entry.away.goals.for, entry.away.goals.against
        ]);
      }
    }

    await deletePattern(`standings:${leagueId}:*`);
    logger.debug(`Standings updated: league ${leagueId} season ${season}`);

  } catch (err) {
    logger.error(`Standings sync failed: league ${leagueId}`, err.message);
  }
}

async function syncAllStandings() {
  logger.info('📊 Syncing standings for all tracked leagues');

  const leagues = TRACKED_LEAGUES.filter(l => l.fallbackSeason);

  await throttleQueue(
    leagues,
    (league) => syncStandingsForLeague(league.id, league.fallbackSeason),
    7000
  );

  logger.info('✅ All standings synced');
}

module.exports = { syncAllStandings, syncStandingsForLeague };
