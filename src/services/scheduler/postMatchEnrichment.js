const { getFixturesByIds } = require('../apiFootball/fixtures');
const { query, withTransaction } = require('../../config/database');
const { deletePattern } = require('../../config/redis');
const { queueTranslation } = require('../translation/batchTranslate');
const chunkArray = require('../../utils/chunkArray');
const logger = require('../../utils/logger');

function parseTeamStats(statsArray) {
  const map = {};
  for (const stat of (statsArray || [])) {
    map[stat.type] = stat.value;
  }
  const n = (val) => val ? parseInt(String(val).replace('%', '')) : null;
  const f = (val) => val ? parseFloat(val) : null;
  return {
    shotsOnGoal:      n(map['Shots on Goal']),
    shotsOffGoal:     n(map['Shots off Goal']),
    totalShots:       n(map['Total Shots']),
    blockedShots:     n(map['Blocked Shots']),
    shotsInsideBox:   n(map['Shots insidebox']),
    shotsOutsideBox:  n(map['Shots outsidebox']),
    ballPossession:   n(map['Ball Possession']),
    totalPasses:      n(map['Total passes']),
    accuratePasses:   n(map['Passes accurate']),
    passesPercentage: n(map['Passes %']),
    cornerKicks:      n(map['Corner Kicks']),
    offsides:         n(map['Offsides']),
    fouls:            n(map['Fouls']),
    yellowCards:      n(map['Yellow Cards']),
    redCards:         n(map['Red Cards']),
    goalkeeperSaves:  n(map['Goalkeeper Saves']),
    expectedGoals:    f(map['expected_goals']),
    goalsPrevented:   f(map['Goals Prevented']),
  };
}

function determineWinner(item) {
  const home = item.goals.home;
  const away = item.goals.away;
  if (home === null || away === null) return null;
  if (home > away) return item.teams.home.id;
  if (away > home) return item.teams.away.id;
  return null;
}

async function enrichSingleFixture(item) {
  const fixtureId = item.fixture.id;

  try {
    await withTransaction(async (client) => {

      // 1. Final scores and winner
      await client.query(`
        UPDATE fixtures SET
          goals_home     = $1,  goals_away     = $2,
          ht_home        = $3,  ht_away        = $4,
          ft_home        = $5,  ft_away        = $6,
          et_home        = $7,  et_away        = $8,
          pen_home       = $9,  pen_away       = $10,
          status_short   = $11, status_long    = $12,
          winner_team_id = $13, enriched       = true,
          updated_at     = NOW()
        WHERE id = $14
      `, [
        item.goals.home,            item.goals.away,
        item.score.halftime?.home,  item.score.halftime?.away,
        item.score.fulltime?.home,  item.score.fulltime?.away,
        item.score.extratime?.home, item.score.extratime?.away,
        item.score.penalty?.home,   item.score.penalty?.away,
        item.fixture.status.short,  item.fixture.status.long,
        determineWinner(item),      fixtureId
      ]);

      // 2. Events (goals, cards, substitutions, VAR)
      for (const event of (item.events || [])) {
        await client.query(`
          INSERT INTO fixture_events (
            fixture_id, team_id,
            player_id, player_name,
            assist_player_id, assist_player_name,
            elapsed, elapsed_extra, type, detail, comments
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
          ON CONFLICT DO NOTHING
        `, [
          fixtureId,          event.team?.id,
          event.player?.id,   event.player?.name,
          event.assist?.id,   event.assist?.name,
          event.time?.elapsed,event.time?.extra,
          event.type,         event.detail,
          event.comments
        ]);
        if (event.player?.id) {
          await queueTranslation('player', event.player.id, event.player.name);
        }
      }

      // 3. Team statistics
      for (const teamStats of (item.statistics || [])) {
        const s = parseTeamStats(teamStats.statistics);
        await client.query(`
          INSERT INTO fixture_statistics (
            fixture_id, team_id,
            shots_on_goal, shots_off_goal, shots_total, shots_blocked,
            shots_inside_box, shots_outside_box,
            ball_possession, total_passes, accurate_passes, passes_percentage,
            corner_kicks, offsides, fouls,
            yellow_cards, red_cards, goalkeeper_saves,
            expected_goals, goals_prevented
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
            $11,$12,$13,$14,$15,$16,$17,$18,$19,$20
          )
          ON CONFLICT (fixture_id, team_id) DO UPDATE SET
            shots_on_goal    = EXCLUDED.shots_on_goal,
            ball_possession  = EXCLUDED.ball_possession,
            total_passes     = EXCLUDED.total_passes,
            expected_goals   = EXCLUDED.expected_goals,
            updated_at       = NOW()
        `, [
          fixtureId, teamStats.team.id,
          s.shotsOnGoal, s.shotsOffGoal, s.totalShots, s.blockedShots,
          s.shotsInsideBox, s.shotsOutsideBox,
          s.ballPossession, s.totalPasses, s.accuratePasses, s.passesPercentage,
          s.cornerKicks, s.offsides, s.fouls,
          s.yellowCards, s.redCards, s.goalkeeperSaves,
          s.expectedGoals, s.goalsPrevented
        ]);
      }

      // 4. Individual player statistics
      for (const teamData of (item.players || [])) {
        for (const playerData of teamData.players) {
          const p = playerData.player;
          const s = playerData.statistics?.[0];
          if (!s) continue;

          await client.query(`
            INSERT INTO fixture_player_statistics (
              fixture_id, team_id, player_id, player_name, player_photo_url,
              minutes_played, shirt_number, position, rating,
              is_captain, is_substitute,
              shots_total, shots_on_goal,
              goals_scored, goals_conceded, assists, saves,
              passes_total, passes_key, passes_accuracy,
              tackles_total, tackles_blocks, tackles_interceptions,
              duels_total, duels_won,
              dribbles_attempts, dribbles_success,
              fouls_drawn, fouls_committed,
              yellow_cards, red_cards,
              penalty_won, penalty_committed,
              penalty_scored, penalty_missed, penalty_saved,
              offsides
            ) VALUES (
              $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
              $15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,
              $27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37
            )
            ON CONFLICT (fixture_id, player_id) DO UPDATE SET
              rating         = EXCLUDED.rating,
              minutes_played = EXCLUDED.minutes_played,
              updated_at     = NOW()
          `, [
            fixtureId, teamData.team.id, p.id, p.name, p.photo,
            s.games?.minutes,    s.games?.number,
            s.games?.position,
            s.games?.rating ? parseFloat(s.games.rating) : null,
            s.games?.captain,    s.games?.substitute,
            s.shots?.total,      s.shots?.on,
            s.goals?.total,      s.goals?.conceded,
            s.goals?.assists,    s.goals?.saves,
            s.passes?.total,     s.passes?.key,
            s.passes?.accuracy,
            s.tackles?.total,    s.tackles?.blocks,
            s.tackles?.interceptions,
            s.duels?.total,      s.duels?.won,
            s.dribbles?.attempts,s.dribbles?.success,
            s.fouls?.drawn,      s.fouls?.committed,
            s.cards?.yellow,     s.cards?.red,
            s.penalty?.won,      s.penalty?.commited,
            s.penalty?.scored,   s.penalty?.missed,
            s.penalty?.saved,    s.offsides
          ]);

          await queueTranslation('player', p.id, p.name);
        }
      }
    });

    await deletePattern(`fixture:${fixtureId}:*`);
    logger.debug(`Enrichment complete: fixture ${fixtureId}`);

  } catch (err) {
    logger.error(`Enrichment failed: fixture ${fixtureId}`, err.message);
  }
}

async function enrichFinishedFixtures() {
  const finished = await query(`
    SELECT f.id FROM fixtures f
    JOIN leagues l ON l.id = f.league_id
    WHERE l.is_tracked = true
      AND f.status_short IN ('FT','AET','PEN','ABD','AWD')
      AND f.enriched = false
      AND f.updated_at < NOW() - INTERVAL '5 minutes'
    ORDER BY f.updated_at DESC
    LIMIT 60
  `);

  if (finished.rows.length === 0) return;

  logger.info(`Enriching ${finished.rows.length} finished fixtures`);

  const chunks = chunkArray(finished.rows.map(r => r.id), 20);

  for (const chunk of chunks) {
    try {
      const data     = await getFixturesByIds(chunk);
      const fixtures = data.response || [];
      for (const item of fixtures) {
        await enrichSingleFixture(item);
      }
    } catch (err) {
      logger.error('Enrichment batch failed', err.message);
    }
  }
}

module.exports = { enrichFinishedFixtures };
