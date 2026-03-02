CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE countries (
    name                VARCHAR(100) PRIMARY KEY,
    code                VARCHAR(5),
    flag_url            TEXT,
    name_translations   JSONB DEFAULT '{}'::JSONB
);

CREATE TABLE venues (
    id              INTEGER PRIMARY KEY,
    name            VARCHAR(150),
    address         TEXT,
    city            VARCHAR(100),
    country         VARCHAR(100),
    capacity        INTEGER,
    surface         VARCHAR(30),
    image_url       TEXT,
    name_translations   JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

CREATE TABLE leagues (
    id                              INTEGER PRIMARY KEY,
    name                            VARCHAR(150) NOT NULL,
    type                            VARCHAR(30),
    country_name                    VARCHAR(100),
    logo_url                        TEXT,
    season                          INTEGER NOT NULL,
    season_start                    DATE,
    season_end                      DATE,
    season_current                  BOOLEAN DEFAULT false,
    coverage_standings              BOOLEAN DEFAULT false,
    coverage_fixtures_events        BOOLEAN DEFAULT false,
    coverage_fixtures_lineups       BOOLEAN DEFAULT false,
    coverage_fixtures_stats         BOOLEAN DEFAULT false,
    coverage_fixtures_players       BOOLEAN DEFAULT false,
    coverage_players_stats          BOOLEAN DEFAULT false,
    coverage_top_scorers            BOOLEAN DEFAULT false,
    coverage_top_assists            BOOLEAN DEFAULT false,
    coverage_top_cards              BOOLEAN DEFAULT false,
    coverage_injuries               BOOLEAN DEFAULT false,
    coverage_predictions            BOOLEAN DEFAULT false,
    coverage_odds                   BOOLEAN DEFAULT false,
    is_tracked                      BOOLEAN DEFAULT false,
    dynamic_season                  BOOLEAN DEFAULT false,
    name_translations               JSONB DEFAULT '{}'::JSONB,
    created_at                      TIMESTAMP DEFAULT NOW(),
    updated_at                      TIMESTAMP DEFAULT NOW()
);

CREATE TABLE teams (
    id                  INTEGER PRIMARY KEY,
    name                VARCHAR(150) NOT NULL,
    code                VARCHAR(10),
    country             VARCHAR(100),
    founded             INTEGER,
    is_national         BOOLEAN DEFAULT false,
    logo_url            TEXT,
    venue_id            INTEGER REFERENCES venues(id),
    name_translations   JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMP DEFAULT NOW(),
    updated_at          TIMESTAMP DEFAULT NOW()
);

CREATE TABLE coaches (
    id                  INTEGER PRIMARY KEY,
    name                VARCHAR(150),
    firstname           VARCHAR(100),
    lastname            VARCHAR(100),
    age                 INTEGER,
    birth_date          DATE,
    birth_place         VARCHAR(100),
    birth_country       VARCHAR(100),
    nationality         VARCHAR(100),
    height              VARCHAR(15),
    weight              VARCHAR(15),
    photo_url           TEXT,
    team_id             INTEGER REFERENCES teams(id),
    career              JSONB,
    name_translations   JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMP DEFAULT NOW(),
    updated_at          TIMESTAMP DEFAULT NOW()
);

CREATE TABLE players (
    id                  INTEGER PRIMARY KEY,
    name                VARCHAR(150) NOT NULL,
    firstname           VARCHAR(100),
    lastname            VARCHAR(100),
    age                 INTEGER,
    birth_date          DATE,
    birth_place         VARCHAR(100),
    birth_country       VARCHAR(100),
    nationality         VARCHAR(100),
    height              VARCHAR(15),
    weight              VARCHAR(15),
    injured             BOOLEAN DEFAULT false,
    photo_url           TEXT,
    name_translations   JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMP DEFAULT NOW(),
    updated_at          TIMESTAMP DEFAULT NOW()
);

CREATE TABLE team_squads (
    id              SERIAL PRIMARY KEY,
    team_id         INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    player_id       INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    season          INTEGER NOT NULL,
    squad_number    INTEGER,
    position        VARCHAR(30),
    created_at      TIMESTAMP DEFAULT NOW(),
    UNIQUE(team_id, player_id, season)
);

CREATE TABLE fixtures (
    id                      INTEGER PRIMARY KEY,
    league_id               INTEGER REFERENCES leagues(id),
    season                  INTEGER NOT NULL,
    round                   VARCHAR(100),
    home_team_id            INTEGER REFERENCES teams(id),
    away_team_id            INTEGER REFERENCES teams(id),
    goals_home              INTEGER,
    goals_away              INTEGER,
    ht_home                 INTEGER,
    ht_away                 INTEGER,
    ft_home                 INTEGER,
    ft_away                 INTEGER,
    et_home                 INTEGER,
    et_away                 INTEGER,
    pen_home                INTEGER,
    pen_away                INTEGER,
    status_short            VARCHAR(10) NOT NULL DEFAULT 'NS',
    status_long             VARCHAR(60),
    elapsed                 INTEGER,
    elapsed_extra           INTEGER,
    kickoff_at              TIMESTAMP WITH TIME ZONE,
    timezone                VARCHAR(50) DEFAULT 'UTC',
    period_first_start      BIGINT,
    period_second_start     BIGINT,
    venue_id                INTEGER REFERENCES venues(id),
    referee                 VARCHAR(150),
    winner_team_id          INTEGER REFERENCES teams(id),
    lineups_fetched         BOOLEAN DEFAULT false,
    enriched                BOOLEAN DEFAULT false,
    created_at              TIMESTAMP DEFAULT NOW(),
    updated_at              TIMESTAMP DEFAULT NOW()
);

CREATE TABLE fixture_events (
    id                  SERIAL PRIMARY KEY,
    fixture_id          INTEGER NOT NULL REFERENCES fixtures(id) ON DELETE CASCADE,
    team_id             INTEGER REFERENCES teams(id),
    player_id           INTEGER REFERENCES players(id),
    player_name         VARCHAR(150),
    assist_player_id    INTEGER REFERENCES players(id),
    assist_player_name  VARCHAR(150),
    elapsed             INTEGER NOT NULL,
    elapsed_extra       INTEGER,
    type                VARCHAR(30) NOT NULL,
    detail              VARCHAR(80),
    comments            TEXT,
    created_at          TIMESTAMP DEFAULT NOW()
);

CREATE TABLE fixture_lineups (
    id                  SERIAL PRIMARY KEY,
    fixture_id          INTEGER NOT NULL REFERENCES fixtures(id) ON DELETE CASCADE,
    team_id             INTEGER NOT NULL REFERENCES teams(id),
    formation           VARCHAR(15),
    coach_id            INTEGER REFERENCES coaches(id),
    coach_name          VARCHAR(150),
    player_kit_primary  VARCHAR(10),
    player_kit_number   VARCHAR(10),
    player_kit_border   VARCHAR(10),
    gk_kit_primary      VARCHAR(10),
    gk_kit_number       VARCHAR(10),
    gk_kit_border       VARCHAR(10),
    player_id           INTEGER REFERENCES players(id),
    player_name         VARCHAR(150),
    shirt_number        INTEGER,
    position            VARCHAR(5),
    grid                VARCHAR(10),
    is_starter          BOOLEAN DEFAULT true,
    created_at          TIMESTAMP DEFAULT NOW(),
    UNIQUE(fixture_id, team_id, player_id)
);

CREATE TABLE fixture_statistics (
    id                      SERIAL PRIMARY KEY,
    fixture_id              INTEGER NOT NULL REFERENCES fixtures(id) ON DELETE CASCADE,
    team_id                 INTEGER NOT NULL REFERENCES teams(id),
    shots_on_goal           INTEGER,
    shots_off_goal          INTEGER,
    shots_total             INTEGER,
    shots_blocked           INTEGER,
    shots_inside_box        INTEGER,
    shots_outside_box       INTEGER,
    ball_possession         INTEGER,
    total_passes            INTEGER,
    accurate_passes         INTEGER,
    passes_percentage       INTEGER,
    corner_kicks            INTEGER,
    offsides                INTEGER,
    fouls                   INTEGER,
    yellow_cards            INTEGER,
    red_cards               INTEGER,
    goalkeeper_saves        INTEGER,
    expected_goals          DECIMAL(5,2),
    goals_prevented         DECIMAL(5,2),
    updated_at              TIMESTAMP DEFAULT NOW(),
    UNIQUE(fixture_id, team_id)
);

CREATE TABLE fixture_player_statistics (
    id                      SERIAL PRIMARY KEY,
    fixture_id              INTEGER NOT NULL REFERENCES fixtures(id) ON DELETE CASCADE,
    team_id                 INTEGER REFERENCES teams(id),
    player_id               INTEGER REFERENCES players(id),
    player_name             VARCHAR(150),
    player_photo_url        TEXT,
    minutes_played          INTEGER,
    shirt_number            INTEGER,
    position                VARCHAR(5),
    rating                  DECIMAL(4,2),
    is_captain              BOOLEAN DEFAULT false,
    is_substitute           BOOLEAN DEFAULT false,
    shots_total             INTEGER,
    shots_on_goal           INTEGER,
    goals_scored            INTEGER,
    goals_conceded          INTEGER,
    assists                 INTEGER,
    saves                   INTEGER,
    passes_total            INTEGER,
    passes_key              INTEGER,
    passes_accuracy         INTEGER,
    tackles_total           INTEGER,
    tackles_blocks          INTEGER,
    tackles_interceptions   INTEGER,
    duels_total             INTEGER,
    duels_won               INTEGER,
    dribbles_attempts       INTEGER,
    dribbles_success        INTEGER,
    dribbles_past           INTEGER,
    fouls_drawn             INTEGER,
    fouls_committed         INTEGER,
    yellow_cards            INTEGER,
    red_cards               INTEGER,
    penalty_won             INTEGER,
    penalty_committed       INTEGER,
    penalty_scored          INTEGER,
    penalty_missed          INTEGER,
    penalty_saved           INTEGER,
    offsides                INTEGER,
    updated_at              TIMESTAMP DEFAULT NOW(),
    UNIQUE(fixture_id, player_id)
);

CREATE TABLE standings (
    id                      SERIAL PRIMARY KEY,
    league_id               INTEGER REFERENCES leagues(id),
    season                  INTEGER NOT NULL,
    team_id                 INTEGER REFERENCES teams(id),
    rank                    INTEGER,
    points                  INTEGER DEFAULT 0,
    goals_diff              INTEGER DEFAULT 0,
    group_name              VARCHAR(100),
    form                    VARCHAR(10),
    status                  VARCHAR(20),
    description             VARCHAR(200),
    played                  INTEGER DEFAULT 0,
    won                     INTEGER DEFAULT 0,
    drawn                   INTEGER DEFAULT 0,
    lost                    INTEGER DEFAULT 0,
    goals_for               INTEGER DEFAULT 0,
    goals_against           INTEGER DEFAULT 0,
    home_played             INTEGER DEFAULT 0,
    home_won                INTEGER DEFAULT 0,
    home_drawn              INTEGER DEFAULT 0,
    home_lost               INTEGER DEFAULT 0,
    home_goals_for          INTEGER DEFAULT 0,
    home_goals_against      INTEGER DEFAULT 0,
    away_played             INTEGER DEFAULT 0,
    away_won                INTEGER DEFAULT 0,
    away_drawn              INTEGER DEFAULT 0,
    away_lost               INTEGER DEFAULT 0,
    away_goals_for          INTEGER DEFAULT 0,
    away_goals_against      INTEGER DEFAULT 0,
    updated_at              TIMESTAMP DEFAULT NOW(),
    UNIQUE(league_id, season, team_id, group_name)
);

CREATE TABLE team_statistics (
    id                          SERIAL PRIMARY KEY,
    team_id                     INTEGER REFERENCES teams(id),
    league_id                   INTEGER REFERENCES leagues(id),
    season                      INTEGER NOT NULL,
    form                        TEXT,
    fixtures_played_home        INTEGER DEFAULT 0,
    fixtures_played_away        INTEGER DEFAULT 0,
    fixtures_played_total       INTEGER DEFAULT 0,
    fixtures_wins_home          INTEGER DEFAULT 0,
    fixtures_wins_away          INTEGER DEFAULT 0,
    fixtures_wins_total         INTEGER DEFAULT 0,
    fixtures_draws_home         INTEGER DEFAULT 0,
    fixtures_draws_away         INTEGER DEFAULT 0,
    fixtures_draws_total        INTEGER DEFAULT 0,
    fixtures_loses_home         INTEGER DEFAULT 0,
    fixtures_loses_away         INTEGER DEFAULT 0,
    fixtures_loses_total        INTEGER DEFAULT 0,
    goals_for_home              INTEGER DEFAULT 0,
    goals_for_away              INTEGER DEFAULT 0,
    goals_for_total             INTEGER DEFAULT 0,
    goals_for_avg_home          DECIMAL(4,2),
    goals_for_avg_away          DECIMAL(4,2),
    goals_for_avg_total         DECIMAL(4,2),
    goals_against_home          INTEGER DEFAULT 0,
    goals_against_away          INTEGER DEFAULT 0,
    goals_against_total         INTEGER DEFAULT 0,
    goals_against_avg_home      DECIMAL(4,2),
    goals_against_avg_away      DECIMAL(4,2),
    goals_against_avg_total     DECIMAL(4,2),
    goals_for_minutes           JSONB,
    goals_against_minutes       JSONB,
    biggest_streak_wins         INTEGER DEFAULT 0,
    biggest_streak_draws        INTEGER DEFAULT 0,
    biggest_streak_loses        INTEGER DEFAULT 0,
    biggest_win_home            VARCHAR(10),
    biggest_win_away            VARCHAR(10),
    biggest_loss_home           VARCHAR(10),
    biggest_loss_away           VARCHAR(10),
    clean_sheets_home           INTEGER DEFAULT 0,
    clean_sheets_away           INTEGER DEFAULT 0,
    clean_sheets_total          INTEGER DEFAULT 0,
    failed_to_score_home        INTEGER DEFAULT 0,
    failed_to_score_away        INTEGER DEFAULT 0,
    failed_to_score_total       INTEGER DEFAULT 0,
    penalty_scored_total        INTEGER DEFAULT 0,
    penalty_scored_pct          VARCHAR(10),
    penalty_missed_total        INTEGER DEFAULT 0,
    penalty_missed_pct          VARCHAR(10),
    penalty_total               INTEGER DEFAULT 0,
    yellow_cards_minutes        JSONB,
    red_cards_minutes           JSONB,
    lineups_used                JSONB,
    updated_at                  TIMESTAMP DEFAULT NOW(),
    UNIQUE(team_id, league_id, season)
);

CREATE TABLE player_statistics (
    id                      SERIAL PRIMARY KEY,
    player_id               INTEGER REFERENCES players(id) ON DELETE CASCADE,
    team_id                 INTEGER REFERENCES teams(id),
    league_id               INTEGER REFERENCES leagues(id),
    season                  INTEGER NOT NULL,
    appearances             INTEGER DEFAULT 0,
    lineups                 INTEGER DEFAULT 0,
    minutes                 INTEGER DEFAULT 0,
    squad_number            INTEGER,
    position                VARCHAR(30),
    rating                  DECIMAL(4,2),
    is_captain              BOOLEAN DEFAULT false,
    subs_in                 INTEGER DEFAULT 0,
    subs_out                INTEGER DEFAULT 0,
    subs_bench              INTEGER DEFAULT 0,
    shots_total             INTEGER DEFAULT 0,
    shots_on                INTEGER DEFAULT 0,
    goals_total             INTEGER DEFAULT 0,
    goals_conceded          INTEGER DEFAULT 0,
    goals_assists           INTEGER DEFAULT 0,
    goals_saves             INTEGER DEFAULT 0,
    passes_total            INTEGER DEFAULT 0,
    passes_key              INTEGER DEFAULT 0,
    passes_accuracy         INTEGER,
    tackles_total           INTEGER DEFAULT 0,
    tackles_blocks          INTEGER DEFAULT 0,
    tackles_interceptions   INTEGER DEFAULT 0,
    duels_total             INTEGER DEFAULT 0,
    duels_won               INTEGER DEFAULT 0,
    dribbles_attempts       INTEGER DEFAULT 0,
    dribbles_success        INTEGER DEFAULT 0,
    dribbles_past           INTEGER DEFAULT 0,
    fouls_drawn             INTEGER DEFAULT 0,
    fouls_committed         INTEGER DEFAULT 0,
    yellow_cards            INTEGER DEFAULT 0,
    yellow_red_cards        INTEGER DEFAULT 0,
    red_cards               INTEGER DEFAULT 0,
    penalty_won             INTEGER DEFAULT 0,
    penalty_committed       INTEGER DEFAULT 0,
    penalty_scored          INTEGER DEFAULT 0,
    penalty_missed          INTEGER DEFAULT 0,
    penalty_saved           INTEGER DEFAULT 0,
    updated_at              TIMESTAMP DEFAULT NOW(),
    UNIQUE(player_id, team_id, league_id, season)
);

CREATE TABLE top_players (
    id              SERIAL PRIMARY KEY,
    league_id       INTEGER REFERENCES leagues(id),
    season          INTEGER NOT NULL,
    category        VARCHAR(20) NOT NULL,
    rank            INTEGER NOT NULL,
    player_id       INTEGER REFERENCES players(id),
    player_name     VARCHAR(150),
    team_id         INTEGER REFERENCES teams(id),
    team_name       VARCHAR(150),
    stat_value      INTEGER,
    appearances     INTEGER,
    minutes_played  INTEGER,
    goals           INTEGER,
    assists         INTEGER,
    yellow_cards    INTEGER,
    red_cards       INTEGER,
    rating          DECIMAL(4,2),
    updated_at      TIMESTAMP DEFAULT NOW(),
    UNIQUE(league_id, season, category, rank)
);

CREATE TABLE injuries (
    id              SERIAL PRIMARY KEY,
    player_id       INTEGER REFERENCES players(id),
    player_name     VARCHAR(150),
    team_id         INTEGER REFERENCES teams(id),
    team_name       VARCHAR(150),
    league_id       INTEGER REFERENCES leagues(id),
    season          INTEGER,
    fixture_id      INTEGER REFERENCES fixtures(id),
    type            VARCHAR(50),
    reason          VARCHAR(100),
    fixture_date    DATE,
    updated_at      TIMESTAMP DEFAULT NOW()
);

CREATE TABLE translation_jobs (
    id              SERIAL PRIMARY KEY,
    entity_type     VARCHAR(30) NOT NULL,
    entity_id       INTEGER NOT NULL,
    entity_name     TEXT NOT NULL,
    status          VARCHAR(20) DEFAULT 'pending',
    attempts        INTEGER DEFAULT 0,
    error_message   TEXT,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW(),
    UNIQUE(entity_type, entity_id)
);

CREATE TABLE scheduler_log (
    id                  SERIAL PRIMARY KEY,
    endpoint            VARCHAR(100) NOT NULL,
    params              JSONB,
    status              VARCHAR(20),
    results_count       INTEGER,
    api_calls_used      INTEGER DEFAULT 1,
    response_time_ms    INTEGER,
    error_message       TEXT,
    called_at           TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_fixtures_kickoff       ON fixtures(kickoff_at);
CREATE INDEX idx_fixtures_status        ON fixtures(status_short);
CREATE INDEX idx_fixtures_league_season ON fixtures(league_id, season);
CREATE INDEX idx_fixtures_home_team     ON fixtures(home_team_id);
CREATE INDEX idx_fixtures_away_team     ON fixtures(away_team_id);
CREATE INDEX idx_fixtures_not_enriched  ON fixtures(id) WHERE enriched = false;
CREATE INDEX idx_fixtures_no_lineup     ON fixtures(id, kickoff_at) WHERE lineups_fetched = false AND status_short = 'NS';
CREATE INDEX idx_fixtures_live_window   ON fixtures(kickoff_at, status_short);
CREATE INDEX idx_events_fixture         ON fixture_events(fixture_id);
CREATE INDEX idx_events_team            ON fixture_events(fixture_id, team_id);
CREATE INDEX idx_lineups_fixture_team   ON fixture_lineups(fixture_id, team_id);
CREATE INDEX idx_stats_fixture          ON fixture_statistics(fixture_id);
CREATE INDEX idx_player_stats_fixture   ON fixture_player_statistics(fixture_id);
CREATE INDEX idx_standings_rank         ON standings(league_id, season, rank);
CREATE INDEX idx_squads_team_season     ON team_squads(team_id, season);
CREATE INDEX idx_squads_player          ON team_squads(player_id);
CREATE INDEX idx_pstats_player_season   ON player_statistics(player_id, season);
CREATE INDEX idx_pstats_league          ON player_statistics(league_id, season);
CREATE INDEX idx_top_players_lookup     ON top_players(league_id, season, category);
CREATE INDEX idx_trans_jobs_pending     ON translation_jobs(status) WHERE status = 'pending';
CREATE INDEX idx_sched_log_time         ON scheduler_log(called_at DESC);
CREATE INDEX idx_sched_log_status       ON scheduler_log(status, called_at DESC);
CREATE INDEX idx_teams_name_trgm        ON teams USING gin(name gin_trgm_ops);
CREATE INDEX idx_players_name_trgm      ON players USING gin(name gin_trgm_ops);
CREATE INDEX idx_players_fullname_trgm  ON players USING gin((firstname || ' ' || lastname) gin_trgm_ops);
CREATE INDEX idx_team_translations      ON teams USING gin(name_translations);
CREATE INDEX idx_player_translations    ON players USING gin(name_translations);
