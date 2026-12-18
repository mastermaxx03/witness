ALTER TABLE runs ADD COLUMN IF NOT EXISTS workflow_id text;
ALTER TABLE run_trials ADD COLUMN IF NOT EXISTS snapshot_id text;
