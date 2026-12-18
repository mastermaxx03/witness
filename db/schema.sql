BEGIN;
CREATE TABLE runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  input_url text NOT NULL,
  domain text NOT NULL,
  brand_name text,
  brand_aliases jsonb NOT NULL DEFAULT '[]',
  category text,
  is_directory boolean,
  use_cases jsonb NOT NULL DEFAULT '[]',
  competitors jsonb NOT NULL DEFAULT '[]',
  engines jsonb NOT NULL DEFAULT '[]',
  review_state jsonb NOT NULL DEFAULT '{}',
  question_count integer NOT NULL DEFAULT 10 CHECK (question_count IN (5,10,20)),
  trials_per_question smallint NOT NULL DEFAULT 1 CHECK (trials_per_question BETWEEN 1 AND 3),
  status text NOT NULL DEFAULT 'discovering' CHECK (status IN ('discovering','review','running','completed','partial','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  workflow_id text,
  completed_at timestamptz
);
CREATE TABLE prompts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES runs ON DELETE CASCADE,
  question text NOT NULL,
  use_case text,
  source text NOT NULL DEFAULT 'generated',
  position integer NOT NULL,
  UNIQUE (run_id, position)
);
CREATE TABLE answer_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  model text NOT NULL,
  prompt_hash text NOT NULL,
  prompt text NOT NULL,
  temperature numeric NOT NULL,
  trial_number smallint NOT NULL CHECK (trial_number BETWEEN 1 AND 3),
  answer text NOT NULL CHECK (length(trim(answer)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX answer_lookup ON answer_cache
  (provider, model, prompt_hash, temperature, trial_number, created_at DESC);
CREATE TABLE run_trials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt_id uuid NOT NULL REFERENCES prompts ON DELETE CASCADE,
  provider text NOT NULL,
  model text NOT NULL,
  temperature numeric NOT NULL,
  trial_number smallint NOT NULL CHECK (trial_number BETWEEN 1 AND 3),
  snapshot_id text,
  answer_cache_id uuid REFERENCES answer_cache,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','succeeded','failed')),
  cache_hit boolean NOT NULL DEFAULT false,
  attempt_count integer NOT NULL DEFAULT 0,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  UNIQUE (prompt_id, provider, model, trial_number),
  CHECK ((status = 'succeeded') = (answer_cache_id IS NOT NULL))
);
COMMIT;
