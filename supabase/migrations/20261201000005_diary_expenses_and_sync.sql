-- ============================================================================
-- Migration 005: Diary Entries, Project Expenses & Idempotent Sync Trigger
-- ============================================================================

CREATE TABLE public.diary_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  stage_id uuid NULL,
  entry_date date NOT NULL DEFAULT current_date,
  stage_label text NOT NULL CHECK (char_length(btrim(stage_label)) > 0),
  activities_summary text NOT NULL DEFAULT '',
  materials_description text NOT NULL DEFAULT '',
  amount_spent numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount_spent >= 0),
  expense_category text NOT NULL DEFAULT 'Alvenaria' CHECK (
    expense_category IN (
      'Estrutura',
      'Alvenaria',
      'Impermeabilizacao',
      'Cobertura',
      'Hidraulica e Eletrica',
      'Acabamento',
      'Mao de Obra',
      'Outros'
    )
  ),
  labor_description text NOT NULL DEFAULT '',
  problems_found text NOT NULL DEFAULT '',
  perceived_waste text NOT NULL DEFAULT 'nenhum' CHECK (
    perceived_waste IN ('nenhum', 'baixo', 'medio', 'alto')
  ),
  weather_observed text NOT NULL DEFAULT 'ensolarado' CHECK (
    weather_observed IN ('ensolarado', 'nublado', 'chuvoso', 'vento_forte')
  ),
  notes text NOT NULL DEFAULT '',
  photo_path text NULL CHECK (
    photo_path IS NULL
    OR (
      photo_path NOT LIKE 'data:%'
      AND photo_path ~ '^[0-9a-f-]+/[0-9a-f-]+/[0-9a-f-]+\.(jpg|jpeg|png|webp)$'
    )
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT diary_entries_project_user_fkey
    FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects (id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT diary_entries_stage_fkey
    FOREIGN KEY (stage_id, project_id, user_id)
    REFERENCES public.project_stages (id, project_id, user_id)
    ON DELETE SET NULL (stage_id),
  CONSTRAINT diary_entries_id_project_user_unique UNIQUE (id, project_id, user_id)
);

CREATE INDEX diary_entries_user_id_idx ON public.diary_entries (user_id);
CREATE INDEX diary_entries_project_date_idx ON public.diary_entries (project_id, entry_date DESC, created_at DESC);
CREATE INDEX diary_entries_stage_id_idx ON public.diary_entries (stage_id) WHERE stage_id IS NOT NULL;

CREATE TRIGGER diary_entries_set_updated_at
  BEFORE UPDATE ON public.diary_entries
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Single source of financial truth (manual purchases + consolidated diary expenses)
CREATE TABLE public.project_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  stage_id uuid NULL,
  diary_entry_id uuid NULL,
  origin text NOT NULL DEFAULT 'manual' CHECK (origin IN ('manual', 'diary')),
  expense_date date NOT NULL DEFAULT current_date,
  description text NOT NULL CHECK (char_length(btrim(description)) > 0),
  supplier text NULL,
  amount_paid numeric(12,2) NOT NULL CHECK (amount_paid > 0),
  quantity numeric(10,2) NULL CHECK (quantity IS NULL OR quantity > 0),
  unit text NULL,
  category text NOT NULL CHECK (
    category IN (
      'Estrutura',
      'Alvenaria',
      'Impermeabilizacao',
      'Cobertura',
      'Hidraulica e Eletrica',
      'Acabamento',
      'Mao de Obra',
      'Outros'
    )
  ),
  stage_label text NOT NULL CHECK (char_length(btrim(stage_label)) > 0),
  high_waste_risk boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_expenses_origin_diary_consistency CHECK (
    (origin = 'diary' AND diary_entry_id IS NOT NULL)
    OR (origin = 'manual' AND diary_entry_id IS NULL)
  ),
  CONSTRAINT project_expenses_project_user_fkey
    FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects (id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT project_expenses_stage_fkey
    FOREIGN KEY (stage_id, project_id, user_id)
    REFERENCES public.project_stages (id, project_id, user_id)
    ON DELETE SET NULL (stage_id),
  CONSTRAINT project_expenses_diary_entry_fkey
    FOREIGN KEY (diary_entry_id, project_id, user_id)
    REFERENCES public.diary_entries (id, project_id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX project_expenses_user_id_idx ON public.project_expenses (user_id);
CREATE INDEX project_expenses_project_date_idx ON public.project_expenses (project_id, expense_date DESC, created_at DESC);
CREATE INDEX project_expenses_project_stage_idx ON public.project_expenses (project_id, stage_id);
CREATE INDEX project_expenses_stage_id_idx ON public.project_expenses (stage_id) WHERE stage_id IS NOT NULL;
CREATE UNIQUE INDEX project_expenses_diary_entry_uidx
  ON public.project_expenses (diary_entry_id)
  WHERE diary_entry_id IS NOT NULL;

CREATE TRIGGER project_expenses_set_updated_at
  BEFORE UPDATE ON public.project_expenses
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Idempotent Diary -> Expenses synchronization trigger (SECURITY DEFINER in private schema)
-- Note: Do NOT enable FORCE ROW LEVEL SECURITY on public.project_expenses so this owner-level
-- trigger can maintain origin='diary' rows while RLS blocks direct client edits on origin='diary'.
CREATE OR REPLACE FUNCTION private.sync_diary_entry_to_expense()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_description text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.project_expenses
    WHERE diary_entry_id = OLD.id
      AND project_id = OLD.project_id
      AND user_id = OLD.user_id;
    RETURN OLD;
  END IF;

  IF COALESCE(NEW.amount_spent, 0) > 0 THEN
    v_description := COALESCE(
      NULLIF(btrim(NEW.materials_description), ''),
      NULLIF(btrim(NEW.activities_summary), ''),
      'Gasto consolidado do Diário da Obra'
    );

    INSERT INTO public.project_expenses (
      project_id,
      user_id,
      stage_id,
      diary_entry_id,
      origin,
      expense_date,
      description,
      supplier,
      amount_paid,
      quantity,
      unit,
      category,
      stage_label,
      high_waste_risk
    )
    VALUES (
      NEW.project_id,
      NEW.user_id,
      NEW.stage_id,
      NEW.id,
      'diary',
      NEW.entry_date,
      v_description,
      NULL,
      NEW.amount_spent,
      NULL,
      NULL,
      NEW.expense_category,
      NEW.stage_label,
      (NEW.perceived_waste = 'alto')
    )
    ON CONFLICT (diary_entry_id) WHERE diary_entry_id IS NOT NULL
    DO UPDATE SET
      stage_id = EXCLUDED.stage_id,
      expense_date = EXCLUDED.expense_date,
      description = EXCLUDED.description,
      amount_paid = EXCLUDED.amount_paid,
      category = EXCLUDED.category,
      stage_label = EXCLUDED.stage_label,
      high_waste_risk = EXCLUDED.high_waste_risk,
      updated_at = now();
  ELSE
    DELETE FROM public.project_expenses
    WHERE diary_entry_id = NEW.id
      AND project_id = NEW.project_id
      AND user_id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.sync_diary_entry_to_expense() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER diary_entries_sync_expense
  AFTER INSERT OR UPDATE OR DELETE ON public.diary_entries
  FOR EACH ROW EXECUTE FUNCTION private.sync_diary_entry_to_expense();
