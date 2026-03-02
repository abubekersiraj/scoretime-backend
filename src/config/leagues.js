// ─────────────────────────────────────────────────────────────
// TRACKED LEAGUES CONFIG
//
// dynamicSeason: true  → scheduler calls /leagues?id={id}&current=true
//                         at startup to discover the real season year.
//                         Use this for ALL leagues — seasons roll over
//                         at different times per league.
//
// fallbackSeason       → used ONLY if the dynamic lookup fails.
//                         Set it to the most recently known season year.
//
// The scheduler stores the resolved season in the leagues table
// in PostgreSQL, so after first startup it reads from the DB
// rather than calling the API again on every restart.
// ─────────────────────────────────────────────────────────────

const TRACKED_LEAGUES = [

  // ── European Big 5 ────────────────────────────────────────
  { id: 39,  name: 'Premier League',        country: 'England',       fallbackSeason: 2024, dynamicSeason: true },
  { id: 140, name: 'La Liga',               country: 'Spain',         fallbackSeason: 2024, dynamicSeason: true },
  { id: 135, name: 'Serie A',               country: 'Italy',         fallbackSeason: 2024, dynamicSeason: true },
  { id: 78,  name: 'Bundesliga',            country: 'Germany',       fallbackSeason: 2024, dynamicSeason: true },
  { id: 61,  name: 'Ligue 1',              country: 'France',        fallbackSeason: 2024, dynamicSeason: true },

  // ── Other European Leagues ────────────────────────────────
  { id: 88,  name: 'Eredivisie',            country: 'Netherlands',   fallbackSeason: 2024, dynamicSeason: true },
  { id: 94,  name: 'Primeira Liga',         country: 'Portugal',      fallbackSeason: 2024, dynamicSeason: true },
  { id: 179, name: 'Scottish Premiership',  country: 'Scotland',      fallbackSeason: 2024, dynamicSeason: true },
  { id: 203, name: 'Super Lig',             country: 'Turkey',        fallbackSeason: 2024, dynamicSeason: true },

  // ── UEFA Club Competitions ────────────────────────────────
  { id: 2,   name: 'Champions League',      country: 'Europe',        fallbackSeason: 2024, dynamicSeason: true },
  { id: 3,   name: 'Europa League',         country: 'Europe',        fallbackSeason: 2024, dynamicSeason: true },
  { id: 848, name: 'Conference League',     country: 'Europe',        fallbackSeason: 2024, dynamicSeason: true },

  // ── Domestic Cups ─────────────────────────────────────────
  { id: 45,  name: 'FA Cup',                country: 'England',       fallbackSeason: 2024, dynamicSeason: true },
  { id: 48,  name: 'EFL Cup',               country: 'England',       fallbackSeason: 2024, dynamicSeason: true },
  { id: 143, name: 'Copa del Rey',          country: 'Spain',         fallbackSeason: 2024, dynamicSeason: true },
  { id: 137, name: 'Coppa Italia',          country: 'Italy',         fallbackSeason: 2024, dynamicSeason: true },
  { id: 81,  name: 'DFB Pokal',             country: 'Germany',       fallbackSeason: 2024, dynamicSeason: true },
  { id: 66,  name: 'Coupe de France',       country: 'France',        fallbackSeason: 2024, dynamicSeason: true },

  // ── South American ────────────────────────────────────────
  { id: 71,  name: 'Brasileirao',           country: 'Brazil',        fallbackSeason: 2024, dynamicSeason: true },
  { id: 128, name: 'Primera Division',      country: 'Argentina',     fallbackSeason: 2024, dynamicSeason: true },
  { id: 13,  name: 'Copa Libertadores',     country: 'South America', fallbackSeason: 2024, dynamicSeason: true },
  { id: 11,  name: 'Copa Sudamericana',     country: 'South America', fallbackSeason: 2024, dynamicSeason: true },

  // ── North American ────────────────────────────────────────
  { id: 253, name: 'MLS',                   country: 'USA',           fallbackSeason: 2025, dynamicSeason: true },

  // ── Middle East ───────────────────────────────────────────
  { id: 307, name: 'Saudi Pro League',      country: 'Saudi Arabia',  fallbackSeason: 2024, dynamicSeason: true },
  { id: 98,  name: 'Qatar Stars League',    country: 'Qatar',         fallbackSeason: 2024, dynamicSeason: true },

  // ── African Club Competitions ─────────────────────────────
  { id: 20,  name: 'CAF Champions League',  country: 'Africa',        fallbackSeason: 2024, dynamicSeason: true },
  { id: 21,  name: 'CAF Confederation Cup', country: 'Africa',        fallbackSeason: 2024, dynamicSeason: true },

  // ── African Domestic Leagues ──────────────────────────────
  // IMPORTANT: Verify IDs 233, 200, 288, 202 in your dashboard
  // before going live. I'm confident in these but confirm them.
  { id: 233, name: 'Egypt Premier League',  country: 'Egypt',         fallbackSeason: 2024, dynamicSeason: true },
  { id: 200, name: 'Botola Pro',            country: 'Morocco',       fallbackSeason: 2024, dynamicSeason: true },
  { id: 288, name: 'Premier Soccer League', country: 'South Africa',  fallbackSeason: 2024, dynamicSeason: true },
  { id: 202, name: 'Ligue Pro 1',           country: 'Tunisia',       fallbackSeason: 2024, dynamicSeason: true },
  { id: 363, name: 'Ethiopian Premier League', country: 'Ethiopia',   fallbackSeason: 2024, dynamicSeason: true },

  // ── East African Leagues (VERIFY THESE IDs IN YOUR DASHBOARD)
  // Add Kenya, Tanzania, Uganda, Sudan here after confirming IDs.
  // Example — replace 0 with the real ID you find:
  // { id: 0, name: 'Kenya Premier League',   country: 'Kenya',    fallbackSeason: 2024, dynamicSeason: true },
  // { id: 0, name: 'Tanzania Premier League',country: 'Tanzania', fallbackSeason: 2024, dynamicSeason: true },
  // { id: 0, name: 'Uganda Premier League',  country: 'Uganda',   fallbackSeason: 2024, dynamicSeason: true },

  // ── International Tournaments ─────────────────────────────
  { id: 6,   name: 'AFCON',                 country: 'Africa',        fallbackSeason: 2023, dynamicSeason: true },
  { id: 28,  name: 'AFCON Qualifiers',      country: 'Africa',        fallbackSeason: 2023, dynamicSeason: true },
  { id: 1,   name: 'FIFA World Cup',        country: 'World',         fallbackSeason: 2026, dynamicSeason: true },
  { id: 30,  name: 'WC Qualifiers CAF',     country: 'Africa',        fallbackSeason: 2026, dynamicSeason: true },
  { id: 31,  name: 'WC Qualifiers AFC',     country: 'Asia',          fallbackSeason: 2026, dynamicSeason: true },
  { id: 32,  name: 'WC Qualifiers UEFA',    country: 'Europe',        fallbackSeason: 2026, dynamicSeason: true },
  { id: 4,   name: 'UEFA Euro',             country: 'Europe',        fallbackSeason: 2024, dynamicSeason: true },
  { id: 9,   name: 'Copa America',          country: 'South America', fallbackSeason: 2024, dynamicSeason: true },
  { id: 15,  name: 'Club World Cup',        country: 'World',         fallbackSeason: 2025, dynamicSeason: true },
  { id: 17,  name: 'AFC Champions League',  country: 'Asia',          fallbackSeason: 2024, dynamicSeason: true },
];

// Fast O(1) lookup: is this league ID one we track?
const TRACKED_IDS = new Set(TRACKED_LEAGUES.map(l => l.id));

module.exports = { TRACKED_LEAGUES, TRACKED_IDS };
