-- ============================================================================
-- Migration 004: Tasks, Improvement Catalog & Project Improvements
-- ============================================================================

CREATE TABLE public.project_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  stage_id uuid NULL,
  origin text NOT NULL DEFAULT 'user' CHECK (origin IN ('plan', 'assistant', 'user')),
  category text NOT NULL DEFAULT 'execucao' CHECK (
    category IN ('execucao', 'compra', 'economia', 'sustentabilidade', 'clima', 'decisao')
  ),
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  description text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT 'media' CHECK (priority IN ('alta', 'media', 'baixa')),
  status text NOT NULL DEFAULT 'pendente' CHECK (
    status IN ('pendente', 'em_andamento', 'concluida', 'adiada')
  ),
  due_date date NULL,
  completed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_tasks_project_user_fkey
    FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects (id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT project_tasks_stage_fkey
    FOREIGN KEY (stage_id, project_id, user_id)
    REFERENCES public.project_stages (id, project_id, user_id)
    ON DELETE SET NULL (stage_id),
  CONSTRAINT project_tasks_id_project_user_unique UNIQUE (id, project_id, user_id)
);

CREATE INDEX project_tasks_user_id_idx ON public.project_tasks (user_id);
CREATE INDEX project_tasks_project_status_idx ON public.project_tasks (project_id, status, priority);
CREATE INDEX project_tasks_stage_id_idx ON public.project_tasks (stage_id) WHERE stage_id IS NOT NULL;

CREATE TRIGGER project_tasks_set_updated_at
  BEFORE UPDATE ON public.project_tasks
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.improvement_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  category text NOT NULL CHECK (
    category IN ('Agua', 'Conforto Termico', 'Materiais', 'Gestao')
  ),
  applicable_work_types text[] NOT NULL DEFAULT '{}'::text[],
  applicable_stages text[] NOT NULL DEFAULT '{}'::text[],
  applicable_goals text[] NOT NULL DEFAULT '{}'::text[],
  default_estimated_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (default_estimated_cost >= 0),
  default_estimated_savings numeric(12,2) NOT NULL DEFAULT 0 CHECK (default_estimated_savings >= 0),
  co2_avoided_kg integer NOT NULL DEFAULT 0 CHECK (co2_avoided_kg >= 0),
  water_saved_liters integer NOT NULL DEFAULT 0 CHECK (water_saved_liters >= 0),
  waste_avoided_kg integer NOT NULL DEFAULT 0 CHECK (waste_avoided_kg >= 0),
  difficulty text NOT NULL CHECK (difficulty IN ('Facil', 'Media', 'Tecnica')),
  ideal_timing text NOT NULL,
  explanation text NOT NULL,
  assumptions_text text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order smallint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER improvement_catalog_set_updated_at
  BEFORE UPDATE ON public.improvement_catalog
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.project_improvements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  catalog_id uuid NULL REFERENCES public.improvement_catalog(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  category text NOT NULL CHECK (
    category IN ('Agua', 'Conforto Termico', 'Materiais', 'Gestao')
  ),
  relevance_reason text NOT NULL DEFAULT '',
  estimated_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (estimated_cost >= 0),
  estimated_savings numeric(12,2) NOT NULL DEFAULT 0 CHECK (estimated_savings >= 0),
  recorded_savings numeric(12,2) NULL CHECK (recorded_savings IS NULL OR recorded_savings >= 0),
  co2_avoided_kg integer NOT NULL DEFAULT 0 CHECK (co2_avoided_kg >= 0),
  water_saved_liters integer NOT NULL DEFAULT 0 CHECK (water_saved_liters >= 0),
  waste_avoided_kg integer NOT NULL DEFAULT 0 CHECK (waste_avoided_kg >= 0),
  assumptions_text text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'sugerida' CHECK (
    status IN ('sugerida', 'adotada', 'implementada', 'descartada')
  ),
  adopted_at timestamptz NULL,
  implemented_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_improvements_project_user_fkey
    FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects (id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX project_improvements_user_id_idx ON public.project_improvements (user_id);
CREATE INDEX project_improvements_project_status_idx ON public.project_improvements (project_id, status);
CREATE INDEX project_improvements_catalog_id_idx ON public.project_improvements (catalog_id) WHERE catalog_id IS NOT NULL;
CREATE UNIQUE INDEX project_improvements_project_catalog_uidx
  ON public.project_improvements (project_id, catalog_id)
  WHERE catalog_id IS NOT NULL;

CREATE TRIGGER project_improvements_set_updated_at
  BEFORE UPDATE ON public.project_improvements
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
