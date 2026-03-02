const { fetchFromAPI } = require('./client');

async function getPlayersByLeague(leagueId, season, page = 1) {
  return fetchFromAPI('/players', { league: leagueId, season, page });
}

async function getPlayerById(playerId, season) {
  return fetchFromAPI('/players', { id: playerId, season });
}

async function getSquadByTeam(teamId) {
  return fetchFromAPI('/players/squads', { team: teamId });
}

async function getTopScorers(leagueId, season) {
  return fetchFromAPI('/players/topscorers', { league: leagueId, season });
}

async function getTopAssists(leagueId, season) {
  return fetchFromAPI('/players/topassists', { league: leagueId, season });
}

async function getTopYellowCards(leagueId, season) {
  return fetchFromAPI('/players/topyellowcards', { league: leagueId, season });
}

async function getTopRedCards(leagueId, season) {
  return fetchFromAPI('/players/topredcards', { league: leagueId, season });
}

// Discovers the current active season for a league.
// Called at startup for every dynamicSeason: true league.
async function getCurrentSeason(leagueId) {
  const data = await fetchFromAPI('/leagues', { id: leagueId, current: true });
  const league = data.response?.[0];
  if (!league) return null;

  const currentSeason = league.seasons?.find(s => s.current === true);
  return currentSeason?.year || null;
}

module.exports = {
  getPlayersByLeague,
  getPlayerById,
  getSquadByTeam,
  getTopScorers,
  getTopAssists,
  getTopYellowCards,
  getTopRedCards,
  getCurrentSeason
};
