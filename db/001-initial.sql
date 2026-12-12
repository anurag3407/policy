CREATE TABLE IF NOT EXISTS hr_case (
  id uuid PRIMARY KEY,
  request_key text NOT NULL UNIQUE,
  owner uuid,
  receipt_hash text UNIQUE,
  identity text,
  topic text NOT NULL,
  queue text NOT NULL CHECK (queue IN ('hr', 'payroll', 'confidential')),
  reason text NOT NULL,
  priority boolean NOT NULL,
  details text NOT NULL,
  sources jsonb NOT NULL,
  policy_revision text NOT NULL,
  reply text,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CHECK ((owner IS NULL) = (receipt_hash IS NOT NULL)),
  CHECK ((owner IS NULL) = (identity IS NULL)),
  CHECK ((reply IS NULL) = (resolved_at IS NULL))
);
CREATE INDEX IF NOT EXISTS hr_case_owner ON hr_case (owner, created_at DESC);
CREATE INDEX IF NOT EXISTS hr_case_triage ON hr_case (priority DESC, created_at ASC) WHERE resolved_at IS NULL;
CREATE TABLE IF NOT EXISTS audit_event (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_event_kind ON audit_event (kind);
CREATE TABLE IF NOT EXISTS policy_gap (
  id text PRIMARY KEY,
  occurrences integer NOT NULL CHECK (occurrences > 0),
  last_seen timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rate_window (
  id text PRIMARY KEY,
  hits integer NOT NULL,
  expires_at timestamptz NOT NULL
);
