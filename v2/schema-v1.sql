-- Elia CoPilot v2: additive, isolated foundation. No legacy data changes.
CREATE SCHEMA IF NOT EXISTS elia_v2;
CREATE TABLE IF NOT EXISTS elia_v2.schema_migrations (
 version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS elia_v2.events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 legacy_id text UNIQUE,
 project text NOT NULL, section text NOT NULL, city text NOT NULL,
 title text NOT NULL, plan_number text, request_number text,
 kind text NOT NULL CHECK(kind IN ('temporary','continuous')),
 transit_impact text NOT NULL DEFAULT 'unknown' CHECK(transit_impact IN ('yes','no','unknown')),
 revision bigint NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS elia_v2.occurrences (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES elia_v2.events(id),
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','cancelled','completed')),
 cancellation_reason text, CHECK(ends_at>starts_at), UNIQUE(event_id,id)
);
CREATE INDEX IF NOT EXISTS v2_occurrence_dates ON elia_v2.occurrences(starts_at,ends_at);
CREATE INDEX IF NOT EXISTS v2_occurrence_event ON elia_v2.occurrences(event_id);
CREATE TABLE IF NOT EXISTS elia_v2.closures (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES elia_v2.events(id),
 title text NOT NULL, location jsonb NOT NULL DEFAULT '{}', geometry jsonb,
 direction text, revision bigint NOT NULL DEFAULT 1, UNIQUE(event_id,id)
);
CREATE TABLE IF NOT EXISTS elia_v2.closure_windows (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL,
 occurrence_id uuid NOT NULL, closure_id uuid NOT NULL,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, CHECK(ends_at>starts_at),
 FOREIGN KEY(event_id,occurrence_id) REFERENCES elia_v2.occurrences(event_id,id),
 FOREIGN KEY(event_id,closure_id) REFERENCES elia_v2.closures(event_id,id),
 UNIQUE(occurrence_id,closure_id,starts_at,ends_at)
);
CREATE TABLE IF NOT EXISTS elia_v2.network_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), feed_sha256 text NOT NULL UNIQUE,
 imported_at timestamptz NOT NULL DEFAULT now(), source text, coverage_start date, coverage_end date,
 CHECK(coverage_end IS NULL OR coverage_start IS NULL OR coverage_end>=coverage_start)
);
-- Service dates are assigned independently of import time. Later snapshots may overlap.
CREATE TABLE IF NOT EXISTS elia_v2.network_service_dates (
 service_date date PRIMARY KEY, network_version_id uuid NOT NULL REFERENCES elia_v2.network_versions(id)
);
CREATE TABLE IF NOT EXISTS elia_v2.analyses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), network_version_id uuid NOT NULL REFERENCES elia_v2.network_versions(id),
 input_hash text NOT NULL, engine_version text NOT NULL,
 status text NOT NULL CHECK(status IN ('pending','ready','failed')),
 result jsonb, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(network_version_id,input_hash,engine_version)
);
CREATE TABLE IF NOT EXISTS elia_v2.intervals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL, occurrence_id uuid NOT NULL,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
 analysis_id uuid REFERENCES elia_v2.analyses(id), CHECK(ends_at>starts_at),
 FOREIGN KEY(event_id,occurrence_id) REFERENCES elia_v2.occurrences(event_id,id),
 UNIQUE(occurrence_id,starts_at,ends_at), UNIQUE(event_id,id)
);
CREATE TABLE IF NOT EXISTS elia_v2.interval_closures (
 event_id uuid NOT NULL, interval_id uuid NOT NULL, closure_id uuid NOT NULL,
 PRIMARY KEY(interval_id,closure_id),
 FOREIGN KEY(event_id,interval_id) REFERENCES elia_v2.intervals(event_id,id),
 FOREIGN KEY(event_id,closure_id) REFERENCES elia_v2.closures(event_id,id)
);
CREATE TABLE IF NOT EXISTS elia_v2.deviations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES elia_v2.events(id),
 analysis_id uuid NOT NULL REFERENCES elia_v2.analyses(id), variant_key text NOT NULL,
 path jsonb, stop_changes jsonb NOT NULL DEFAULT '[]', revision bigint NOT NULL DEFAULT 1,
 UNIQUE(event_id,analysis_id,variant_key)
);
CREATE TABLE IF NOT EXISTS elia_v2.event_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES elia_v2.events(id),
 revision bigint NOT NULL, snapshot jsonb NOT NULL, created_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(event_id,revision), UNIQUE(event_id,id)
);
CREATE TABLE IF NOT EXISTS elia_v2.approvals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL, version_id uuid NOT NULL,
 approved_by text NOT NULL, approved_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(event_id,version_id) REFERENCES elia_v2.event_versions(event_id,id),
 UNIQUE(event_id,version_id)
);
CREATE TABLE IF NOT EXISTS elia_v2.publications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL, version_id uuid NOT NULL,
 audience text NOT NULL CHECK(audience IN ('operators','site_managers','municipality')),
 published_by text NOT NULL, published_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(event_id,version_id) REFERENCES elia_v2.approvals(event_id,version_id),
 UNIQUE(event_id,version_id,audience)
);
CREATE INDEX IF NOT EXISTS v2_publication_latest ON elia_v2.publications(event_id,audience,published_at DESC);
INSERT INTO elia_v2.schema_migrations(version) VALUES(1) ON CONFLICT DO NOTHING;
