const { fetchFromAPI } = require('./client');

async function getFixtureEvents(fixtureId) {
  return fetchFromAPI('/fixtures/events', { fixture: fixtureId });
}

async function getFixtureStatistics(fixtureId) {
  return fetchFromAPI('/fixtures/statistics', { fixture: fixtureId });
}

async function getFixturePlayers(fixtureId) {
  return fetchFromAPI('/fixtures/players', { fixture: fixtureId });
}

module.exports = { getFixtureEvents, getFixtureStatistics, getFixturePlayers };
