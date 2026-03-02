const { fetchFromAPI } = require('./client');

async function getStandings(leagueId, season) {
  return fetchFromAPI('/standings', { league: leagueId, season });
}

module.exports = { getStandings };
