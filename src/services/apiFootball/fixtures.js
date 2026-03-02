const { fetchFromAPI } = require('./client');

async function getFixturesByDate(date, timezone = 'UTC') {
  return fetchFromAPI('/fixtures', { date, timezone });
}

async function getLiveFixtures() {
  return fetchFromAPI('/fixtures', { live: 'all' });
}

// For COMPLETED matches only — returns full rich data bundled together.
// For live matches this returns basic data only (tested and confirmed).
// Maximum 20 IDs per call.
async function getFixturesByIds(fixtureIds) {
  if (fixtureIds.length === 0) return { response: [] };
  if (fixtureIds.length > 20) throw new Error('Max 20 fixture IDs per call');
  return fetchFromAPI('/fixtures', { ids: fixtureIds.join('-') });
}

async function getFixturesByLeagueSeason(leagueId, season) {
  return fetchFromAPI('/fixtures', { league: leagueId, season });
}

module.exports = {
  getFixturesByDate,
  getLiveFixtures,
  getFixturesByIds,
  getFixturesByLeagueSeason
};
