-- ============================================================================
-- Migration 001: Private schema & core trigger functions
-- Target: EcoLar-Beta (PostgreSQL 17)
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon;
REVOKE ALL ON SCHEMA private FROM authenticated;

-- Generic updated_at trigger function inside private schema
CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.set_updated_at() FROM PUBLIC, anon, authenticated;

-- Synchronize project_stages.status deterministically from progress_pct
CREATE OR REPLACE FUNCTION private.sync_stage_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.progress_pct = 0 THEN
    NEW.status := 'nao_iniciada';
  ELSIF NEW.progress_pct = 100 THEN
    NEW.status := 'concluida';
  ELSE
    NEW.status := 'em_andamento';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.sync_stage_status() FROM PUBLIC, anon, authenticated;
