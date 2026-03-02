const { getPlayersByLeague, getTopScorers, getTopAssists, getTopYellowCards, getTopRedCards } = require('../apiFootball/players');
const { query } = require('../../config/database');
const { TRACKED_LEAGUES } = require('../../config/leagues');
const { queueTranslation } = require('../translation/batchTranslate');
const throttleQueue = require('../../utils/throttleQueue');
const logger = require('../../utils/logger');

async function syncPlayerStatsForLeague(leagueId, season) {
  logger.info(`Syncing player stats: league ${leagueId} season ${season}`);

  let page       = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    try {
      const data    = await getPlayersByLeague(leagueId, season, page);
      totalPages    = data.paging?.pages || 1;
      const players = data.response || [];

      for (const item of players) {
        const p = item.player;

        await query(`
          INSERT INTO players (
            id, name, firstname, lastname, age,
            birth_date, birth_place, birth_country,
            nationality, height, weight, injured, photo_url
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
          ON CONFLICT (id) DO UPDATE SET
            age        = EXCLUDED.age,
            injured    = EXCLUDED.injured,
            updated_at = NOW()
        `, [
          p.id, p.name, p.firstname, p.lastname, p.age,
          p.birth?.date, p.birth?.place, p.birth?.country,
          p.nationality, p.height, p.weight, p.injured, p.photo
        ]);

        await queueTranslation('player', p.id, p.name);

        for (const stats of item.statistics) {
          if (!stats.team?.id) continue;

          await query(`
            INSERT INTO player_statistics (
              player_id, team_id, league_id, season,
              appearances, lineups, minutes, position, rating, is_captain,
              subs_in, subs_out, subs_bench,
              shots_total, shots_on,
              goals_total, goals_conceded, goals_assists, goals_saves,
              passes_total, passes_key, passes_accuracy,
              tackles_total, tackles_blocks, tackles_interceptions,
              duels_total, duels_won,
              dribbles_attempts, dribbles_success, dribbles_past,
              fouls_drawn, fouls_committed,
              yellow_cards, yellow_red_cards, red_cards,
              penalty_won, penalty_committed,
              penalty_scored, penalty_missed, penalty_saved
            ) VALUES (
              $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
              $11,$12,$13,$14,$15,$16,$17,$18,$19,
              $20,$21,$22,$23,$24,$25,$26,$27,$28,
              $29,$30,$31,$32,$33,$34,$35,$36,$37,$38,$39,$40
            )
            ON CONFLICT (player_id, team_id, league_id, season) DO UPDATE SET
              appearances   = EXCLUDED.appearances,
              minutes       = EXCLUDED.minutes,
              goals_total   = EXCLUDED.goals_total,
              goals_assists = EXCLUDED.goals_assists,
              yellow_cards  = EXCLUDED.yellow_cards,
              red_cards     = EXCLUDED.red_cards,
              rating        = EXCLUDED.rating,
              updated_at    = NOW()
          `, [
            p.id, stats.team.id, stats.league.id, stats.league.season,
            stats.games?.appearences, stats.games?.lineups,
            stats.games?.minutes,     stats.games?.position,
            stats.games?.rating ? parseFloat(stats.games.rating) : null,
            stats.games?.captain,
            stats.substitutes?.in,    stats.substitutes?.out,
            stats.substitutes?.bench,
            stats.shots?.total,       stats.shots?.on,
            stats.goals?.total,       stats.goals?.conceded,
            stats.goals?.assists,     stats.goals?.saves,
            stats.passes?.total,      stats.passes?.key,
            stats.passes?.accuracy,
            stats.tackles?.total,     stats.tackles?.blocks,
            stats.tackles?.interceptions,
            stats.duels?.total,       stats.duels?.won,
            stats.dribbles?.attempts, stats.dribbles?.success,
            stats.dribbles?.past,
            stats.fouls?.drawn,       stats.fouls?.committed,
            stats.cards?.yellow,      stats.cards?.yellowred,
            stats.cards?.red,
            stats.penalty?.won,       stats.penalty?.commited,
            stats.penalty?.scored,    stats.penalty?.missed,
            stats.penalty?.saved
          ]);
        }
      }

      page++;
      if (page <= totalPages) {
        await new Promise(r => setTimeout(r, 7000));
      }

    } catch (err) {
      logger.error(`Player stats failed: league ${leagueId} page ${page}`, err.message);
      break;
    }
  }
}

async function syncTopPlayersForLeague(leagueId, season) {
  const categories = [
    { fn: getTopScorers,     cat: 'topscorers'    },
    { fn: getTopAssists,     cat: 'topassists'     },
    { fn: getTopYellowCards, cat: 'topyellowcards' },
    { fn: getTopRedCards,    cat: 'topredcards'    },
  ];

  for (const { fn, cat } of categories) {
    try {
      const data    = await fn(leagueId, season);
      const players = data.response || [];

      for (let i = 0; i < players.length; i++) {
        const item = players[i];
        const p    = item.player;
        const s    = item.statistics[0];

        await query(`
          INSERT INTO top_players (
            league_id, season, category, rank,
            player_id, player_name, team_id, team_name,
            stat_value, appearances, minutes_played,
            goals, assists, yellow_cards, red_cards, rating
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
          ON CONFLICT (league_id, season, category, rank) DO UPDATE SET
            stat_value = EXCLUDED.stat_value,
            player_id  = EXCLUDED.player_id,
            goals      = EXCLUDED.goals,
            assists    = EXCLUDED.assists,
            updated_at = NOW()
        `, [
          leagueId, season, cat, i + 1,
          p.id, p.name, s?.team?.id, s?.team?.name,
          cat === 'topscorers'     ? s?.goals?.total  :
          cat === 'topassists'     ? s?.goals?.assists :
          cat === 'topyellowcards' ? s?.cards?.yellow  :
                                     s?.cards?.red,
          s?.games?.appearences, s?.games?.minutes,
          s?.goals?.total,       s?.goals?.assists,
          s?.cards?.yellow,      s?.cards?.red,
          s?.games?.rating ? parseFloat(s.games.rating) : null
        ]);

        await queueTranslation('player', p.id, p.name);
      }

      await new Promise(r => setTimeout(r, 7000));

    } catch (err) {
      logger.error(`Top players failed: league ${leagueId} ${cat}`, err.message);
    }
  }
}

async function runWeeklySync() {
  logger.info('📅 Starting weekly sync');

  const leagues = TRACKED_LEAGUES.filter(l => l.fallbackSeason);

  await throttleQueue(
    leagues,
    (league) => syncPlayerStatsForLeague(league.id, league.fallbackSeason),
    3000
  );

  await throttleQueue(
    leagues,
    (league) => syncTopPlayersForLeague(league.id, league.fallbackSeason),
    3000
  );

  logger.info('✅ Weekly sync complete');
}

module.exports = { runWeeklySync };
