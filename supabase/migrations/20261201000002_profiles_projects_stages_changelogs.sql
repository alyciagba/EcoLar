-- ============================================================================
-- Migration 002: Profiles, Auth trigger, Projects, Stages & Change Logs
-- ============================================================================

-- 1. public.profiles (1:1 with auth.users, single account type: regular user)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT 'Usuário' CHECK (char_length(btrim(full_name)) > 0),
  avatar_path text NULL CHECK (
    avatar_path IS NULL
    OR (
      avatar_path NOT LIKE 'data:%'
      AND avatar_path ~ '^[0-9a-f-]+/avatar\.(jpg|jpeg|png|webp)$'
    )
  ),
  theme_preference text NOT NULL DEFAULT 'claro' CHECK (
    theme_preference IN ('claro', 'escuro', 'automatico')
  ),
  active_project_id uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Protected auth trigger function inside private schema
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'name'), ''),
      'Usuário'
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- 2. public.projects (core editable construction/renovation record)
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) > 0),
  status text NOT NULL DEFAULT 'em_andamento' CHECK (
    status IN ('em_andamento', 'pausada', 'concluida')
  ),
  work_type text NOT NULL CHECK (
    work_type IN ('construcao', 'reforma', 'ampliacao', 'regularizacao')
  ),
  address text NOT NULL DEFAULT '',
  city text NOT NULL CHECK (char_length(btrim(city)) > 0),
  state_uf text NOT NULL CHECK (state_uf ~ '^[A-Z]{2}$'),
  latitude numeric(9,6) NULL CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude numeric(9,6) NULL CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  climate_region text NOT NULL DEFAULT '',
  terrain_type text NOT NULL DEFAULT '',
  area_m2 numeric(8,2) NOT NULL CHECK (area_m2 > 0),
  total_budget numeric(12,2) NOT NULL CHECK (total_budget >= 0),
  main_goal text NOT NULL CHECK (
    main_goal IN (
      'economizar',
      'reduzir_impacto',
      'conforto_termico',
      'acelerar_obra',
      'evitar_desperdicio'
    )
  ),
  priorities text[] NOT NULL DEFAULT '{}'::text[],
  defined_materials text NOT NULL DEFAULT '',
  architectural_plan_level text NOT NULL DEFAULT 'basico' CHECK (
    architectural_plan_level IN ('sim_completo', 'basico', 'nao')
  ),
  has_water boolean NOT NULL DEFAULT true,
  has_electricity boolean NOT NULL DEFAULT true,
  has_sanitation boolean NOT NULL DEFAULT true,
  start_date date NOT NULL DEFAULT current_date,
  expected_end_date date NULL CHECK (
    expected_end_date IS NULL OR expected_end_date >= start_date
  ),
  beneficiaries_count smallint NOT NULL DEFAULT 1 CHECK (beneficiaries_count >= 1),
  current_stage text NOT NULL DEFAULT 'Planejamento e Terreno',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT projects_id_user_id_unique UNIQUE (id, user_id)
);

CREATE INDEX projects_user_id_created_at_idx ON public.projects (user_id, created_at DESC);
CREATE INDEX projects_user_id_status_idx ON public.projects (user_id, status);

CREATE TRIGGER projects_set_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Composite FK on profiles.active_project_id (Postgres 15+ column-scoped SET NULL)
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_active_project_fkey
  FOREIGN KEY (active_project_id, id)
  REFERENCES public.projects (id, user_id)
  ON DELETE SET NULL (active_project_id);

CREATE INDEX profiles_active_project_id_idx
  ON public.profiles (active_project_id)
  WHERE active_project_id IS NOT NULL;

-- 3. public.project_stages (stages, weights, manual progress & planned budget)
CREATE TABLE public.project_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) > 0),
  sort_order smallint NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  weight_pct numeric(5,2) NOT NULL CHECK (weight_pct > 0 AND weight_pct <= 100),
  progress_pct smallint NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  status text NOT NULL DEFAULT 'nao_iniciada' CHECK (
    status IN ('nao_iniciada', 'em_andamento', 'concluida')
  ),
  planned_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (planned_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_stages_project_user_fkey
    FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects (id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT project_stages_project_name_unique UNIQUE (project_id, name),
  CONSTRAINT project_stages_id_project_user_unique UNIQUE (id, project_id, user_id),
  CONSTRAINT project_stages_progress_status_check CHECK (
    (progress_pct = 0 AND status = 'nao_iniciada')
    OR (progress_pct BETWEEN 1 AND 99 AND status = 'em_andamento')
    OR (progress_pct = 100 AND status = 'concluida')
  )
);

CREATE INDEX project_stages_user_id_idx ON public.project_stages (user_id);
CREATE INDEX project_stages_project_order_idx ON public.project_stages (project_id, sort_order);

CREATE TRIGGER project_stages_sync_status
  BEFORE INSERT OR UPDATE OF progress_pct, status ON public.project_stages
  FOR EACH ROW EXECUTE FUNCTION private.sync_stage_status();

CREATE TRIGGER project_stages_set_updated_at
  BEFORE UPDATE ON public.project_stages
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 4. public.project_change_logs (immutable append-only history of important changes)
CREATE TABLE public.project_change_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  change_type text NOT NULL CHECK (
    change_type IN (
      'budget_updated',
      'schedule_updated',
      'scope_updated',
      'plan_selected',
      'plan_updated',
      'status_changed'
    )
  ),
  summary text NOT NULL CHECK (char_length(btrim(summary)) > 0),
  previous_values jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(previous_values) = 'object'),
  new_values jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(new_values) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_change_logs_project_user_fkey
    FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects (id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX project_change_logs_user_id_idx ON public.project_change_logs (user_id);
CREATE INDEX project_change_logs_project_created_idx ON public.project_change_logs (project_id, created_at DESC);

-- Automatic change log trigger on significant edits to public.projects
CREATE OR REPLACE FUNCTION private.log_project_significant_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.total_budget IS DISTINCT FROM OLD.total_budget THEN
    INSERT INTO public.project_change_logs (project_id, user_id, change_type, summary, previous_values, new_values)
    VALUES (
      NEW.id,
      NEW.user_id,
      'budget_updated',
      'Orçamento total atualizado',
      jsonb_build_object('total_budget', OLD.total_budget),
      jsonb_build_object('total_budget', NEW.total_budget)
    );
  END IF;

  IF NEW.start_date IS DISTINCT FROM OLD.start_date
     OR NEW.expected_end_date IS DISTINCT FROM OLD.expected_end_date THEN
    INSERT INTO public.project_change_logs (project_id, user_id, change_type, summary, previous_values, new_values)
    VALUES (
      NEW.id,
      NEW.user_id,
      'schedule_updated',
      'Datas previstas da obra atualizadas',
      jsonb_build_object('start_date', OLD.start_date, 'expected_end_date', OLD.expected_end_date),
      jsonb_build_object('start_date', NEW.start_date, 'expected_end_date', NEW.expected_end_date)
    );
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.project_change_logs (project_id, user_id, change_type, summary, previous_values, new_values)
    VALUES (
      NEW.id,
      NEW.user_id,
      'status_changed',
      'Situação da obra alterada',
      jsonb_build_object('status', OLD.status),
      jsonb_build_object('status', NEW.status)
    );
  END IF;

  IF NEW.area_m2 IS DISTINCT FROM OLD.area_m2
     OR NEW.work_type IS DISTINCT FROM OLD.work_type
     OR NEW.main_goal IS DISTINCT FROM OLD.main_goal
     OR NEW.priorities IS DISTINCT FROM OLD.priorities
     OR NEW.defined_materials IS DISTINCT FROM OLD.defined_materials
     OR NEW.city IS DISTINCT FROM OLD.city
     OR NEW.state_uf IS DISTINCT FROM OLD.state_uf THEN
    INSERT INTO public.project_change_logs (project_id, user_id, change_type, summary, previous_values, new_values)
    VALUES (
      NEW.id,
      NEW.user_id,
      'scope_updated',
      'Escopo ou informações principais da obra atualizados',
      jsonb_build_object(
        'area_m2', OLD.area_m2,
        'work_type', OLD.work_type,
        'main_goal', OLD.main_goal,
        'priorities', OLD.priorities,
        'defined_materials', OLD.defined_materials,
        'city', OLD.city,
        'state_uf', OLD.state_uf
      ),
      jsonb_build_object(
        'area_m2', NEW.area_m2,
        'work_type', NEW.work_type,
        'main_goal', NEW.main_goal,
        'priorities', NEW.priorities,
        'defined_materials', NEW.defined_materials,
        'city', NEW.city,
        'state_uf', NEW.state_uf
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.log_project_significant_changes() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER projects_log_significant_changes
  AFTER UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION private.log_project_significant_changes();
