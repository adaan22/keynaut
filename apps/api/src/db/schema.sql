CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS actors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  provider TEXT NOT NULL,
  org_domain TEXT,
  groups TEXT[] NOT NULL DEFAULT ARRAY[]::text[],
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, subject)
);

CREATE TABLE IF NOT EXISTS cli_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS device_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_code TEXT NOT NULL UNIQUE,
  user_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cli_tokens_hash_idx ON cli_tokens (token_hash);
CREATE INDEX IF NOT EXISTS device_codes_user_code_idx ON device_codes (user_code);

CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'postgres',
  host TEXT NOT NULL,
  port INTEGER NOT NULL,
  database_name TEXT NOT NULL,
  username TEXT NOT NULL,
  password_encrypted TEXT NOT NULL,
  ssl BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS scanned_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  schema_name TEXT NOT NULL,
  table_name TEXT NOT NULL,
  row_count BIGINT,
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, schema_name, table_name)
);

CREATE TABLE IF NOT EXISTS scanned_columns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id UUID NOT NULL REFERENCES scanned_tables(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  column_name TEXT NOT NULL,
  data_type TEXT NOT NULL,
  classification TEXT NOT NULL DEFAULT 'none',
  confidence REAL NOT NULL DEFAULT 0,
  UNIQUE (table_id, column_name)
);

CREATE TABLE IF NOT EXISTS unmask_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  table_id UUID NOT NULL REFERENCES scanned_tables(id) ON DELETE CASCADE,
  column_ids UUID[] NOT NULL,
  duration_minutes INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  requested_by TEXT NOT NULL,
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS access_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES unmask_requests(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  table_id UUID NOT NULL REFERENCES scanned_tables(id) ON DELETE CASCADE,
  column_ids UUID[] NOT NULL,
  grantee TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_events_project_idx ON audit_events (project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS unmask_requests_project_idx ON unmask_requests (project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS access_grants_lookup_idx ON access_grants (project_id, table_id, grantee, expires_at);

ALTER TABLE scanned_columns ADD COLUMN IF NOT EXISTS mask_rule TEXT;
ALTER TABLE access_grants ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS scan_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  error TEXT,
  table_count INTEGER,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  next_attempt_at TIMESTAMPTZ,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS scan_jobs_claim_idx ON scan_jobs (status, next_attempt_at, created_at);
CREATE INDEX IF NOT EXISTS scan_jobs_project_idx ON scan_jobs (project_id, created_at DESC);

ALTER TABLE scan_jobs ADD COLUMN IF NOT EXISTS pii_column_count INTEGER;
ALTER TABLE scan_jobs ADD COLUMN IF NOT EXISTS summary JSONB;

ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS actor_name TEXT;
ALTER TABLE audit_events ADD COLUMN IF NOT EXISTS actor_email TEXT;

ALTER TABLE unmask_requests ADD COLUMN IF NOT EXISTS requested_by_user_id UUID;
ALTER TABLE unmask_requests ADD COLUMN IF NOT EXISTS approved_by_user_id UUID;

CREATE TABLE IF NOT EXISTS setup_state (
  id TEXT PRIMARY KEY DEFAULT 'default',
  step TEXT NOT NULL DEFAULT 'welcome',
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS approvers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, kind, value)
);

CREATE INDEX IF NOT EXISTS approvers_project_idx ON approvers (project_id);

CREATE TABLE IF NOT EXISTS policy_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  subject_kind TEXT NOT NULL,
  subject_value TEXT NOT NULL DEFAULT '',
  scope_kind TEXT NOT NULL,
  scope_value TEXT NOT NULL,
  effect TEXT NOT NULL,
  mask_rule TEXT,
  priority INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS policy_rules_project_idx ON policy_rules (project_id);

CREATE TABLE IF NOT EXISTS custom_classifiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  match_kind TEXT NOT NULL,
  pattern TEXT NOT NULL,
  classification TEXT NOT NULL,
  confidence REAL NOT NULL DEFAULT 0.9,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS custom_classifiers_project_idx ON custom_classifiers (project_id);

ALTER TABLE scanned_columns ADD COLUMN IF NOT EXISTS classified_by TEXT;

CREATE TABLE IF NOT EXISTS data_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  config_encrypted TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS comparisons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  target_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  definition JSONB NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE comparisons ADD COLUMN IF NOT EXISTS middle_id UUID REFERENCES data_sources(id) ON DELETE CASCADE;
ALTER TABLE comparisons ADD COLUMN IF NOT EXISTS interval_minutes INTEGER;
ALTER TABLE comparisons ADD COLUMN IF NOT EXISTS grace_minutes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE comparisons ADD COLUMN IF NOT EXISTS next_run_at TIMESTAMPTZ;
ALTER TABLE comparisons ADD COLUMN IF NOT EXISTS running_since TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS comparison_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comparison_id UUID NOT NULL REFERENCES comparisons(id) ON DELETE CASCADE,
  trigger TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source_rows BIGINT,
  target_rows BIGINT,
  counts JSONB,
  error TEXT
);
CREATE INDEX IF NOT EXISTS comparison_runs_idx ON comparison_runs (comparison_id, started_at DESC);

-- Keys and column names only; row values are never stored.
CREATE TABLE IF NOT EXISTS comparison_issues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comparison_id UUID NOT NULL REFERENCES comparisons(id) ON DELETE CASCADE,
  row_key JSONB NOT NULL,
  kind TEXT NOT NULL,
  hop INTEGER,
  fields JSONB NOT NULL,
  status TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT false,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (comparison_id, row_key)
);

ALTER TABLE comparisons ADD COLUMN IF NOT EXISTS change_column TEXT;
ALTER TABLE comparisons ADD COLUMN IF NOT EXISTS full_every_hours INTEGER NOT NULL DEFAULT 24;
ALTER TABLE comparison_runs ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'full';
ALTER TABLE comparison_runs ADD COLUMN IF NOT EXISTS rows_read BIGINT;

ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS selected_tables JSONB NOT NULL DEFAULT '[]';
