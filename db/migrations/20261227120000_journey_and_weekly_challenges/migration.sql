-- Zero-to-Hero Journey, Daily Streaks, Automated Weekly Challenges & Monthly Rollup
-- Safe to run multiple times (idempotent IF NOT EXISTS guards).

ALTER TABLE modelling_challenges
  ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'challenge',
  ADD COLUMN IF NOT EXISTS journey_level integer,
  ADD COLUMN IF NOT EXISTS skill_focus text,
  ADD COLUMN IF NOT EXISTS drawing_number text,
  ADD COLUMN IF NOT EXISTS source_pack text,
  ADD COLUMN IF NOT EXISTS calibrated boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_scheduled_at timestamptz;

-- Existing legacy challenges already have manually configured target masses.
UPDATE modelling_challenges
SET calibrated = true
WHERE mode = 'challenge' AND target_mass_g > 0 AND calibrated = false;

CREATE INDEX IF NOT EXISTS modelling_challenges_mode_idx
  ON modelling_challenges (mode, calibrated, last_scheduled_at);

CREATE UNIQUE INDEX IF NOT EXISTS modelling_challenges_journey_level_idx
  ON modelling_challenges (journey_level)
  WHERE journey_level IS NOT NULL;

CREATE TABLE IF NOT EXISTS journey_progress (
  user_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  challenge_id uuid NOT NULL REFERENCES modelling_challenges(id) ON DELETE CASCADE,
  level integer NOT NULL,
  validation_mode text NOT NULL DEFAULT 'watertight_only',
  submitted_mass_g numeric(12, 3),
  volume_cm3 numeric(12, 3),
  model_file_hash text,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, challenge_id)
);

CREATE INDEX IF NOT EXISTS journey_progress_user_level_idx
  ON journey_progress (user_id, level);

CREATE TABLE IF NOT EXISTS user_streaks (
  user_id uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  current_streak integer NOT NULL DEFAULT 0,
  longest_streak integer NOT NULL DEFAULT 0,
  last_activity_date text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS weekly_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week_key text NOT NULL,
  month_key text NOT NULL,
  track text NOT NULL,
  challenge_id uuid NOT NULL REFERENCES modelling_challenges(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active',
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS weekly_cycles_week_track_idx
  ON weekly_cycles (week_key, track);

CREATE INDEX IF NOT EXISTS weekly_cycles_status_ends_idx
  ON weekly_cycles (status, ends_at);

CREATE TABLE IF NOT EXISTS weekly_point_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL REFERENCES weekly_cycles(id) ON DELETE CASCADE,
  week_key text NOT NULL,
  month_key text NOT NULL,
  track text NOT NULL,
  participant_key text NOT NULL,
  user_id uuid REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  display_name text NOT NULL,
  is_guest boolean NOT NULL DEFAULT false,
  rank integer NOT NULL,
  points integer NOT NULL,
  elapsed_ms integer NOT NULL,
  released_to_global boolean NOT NULL DEFAULT false,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS weekly_point_awards_cycle_participant_idx
  ON weekly_point_awards (cycle_id, participant_key);

CREATE INDEX IF NOT EXISTS weekly_point_awards_month_release_idx
  ON weekly_point_awards (month_key, released_to_global);
