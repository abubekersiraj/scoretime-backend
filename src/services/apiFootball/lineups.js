const { fetchFromAPI } = require('./client');

async function getLineup(fixtureId) {
  return fetchFromAPI('/fixtures/lineups', { fixture: fixtureId });
}

module.exports = { getLineup };
