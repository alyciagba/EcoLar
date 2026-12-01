-- ============================================================================
-- Migration 006: Alerts, Views (security_invoker) & Plan Activation RPC
-- ============================================================================

CREATE TABLE public.project_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  alert_type text NOT NULL CHECK (
    alert_type IN (
      'meteorologico',
      'financeiro',
      'operacional',
      'desperdicio',
      'prazo',
      'problema_tecnico'
    )
  ),
  source text NOT NULL DEFAULT 'system' CHECK (
    source IN ('weather_api', 'financial_rule', 'diary', 'task', 'system')
  ),
  dedup_key text NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  severity text NOT NULL DEFAULT 'media' CHECK (severity IN ('alta', 'media', 'baixa')),
  explanation text NOT NULL,
  recommended_action text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  is_resolved boolean NOT NULL DEFAULT false,
  resolved_at timestamptz NULL,
  expires_at timestamptz NULL,
  source_task_id uuid NULL,
  source_diary_id uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_alerts_project_user_fkey
    FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects (id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT project_alerts_source_task_fkey
    FOREIGN KEY (source_task_id, project_id, user_id)
    REFERENCES public.project_tasks (id, project_id, user_id)
    ON DELETE SET NULL (source_task_id),
  CONSTRAINT project_alerts_source_diary_fkey
    FOREIGN KEY (source_diary_id, project_id, user_id)
    REFERENCES public.diary_entries (id, project_id, user_id)
    ON DELETE SET NULL (source_diary_id)
);

CREATE INDEX project_alerts_user_id_idx ON public.project_alerts (user_id);
CREATE INDEX project_alerts_project_created_idx ON public.project_alerts (project_id, created_at DESC);
CREATE INDEX project_alerts_open_idx
  ON public.project_alerts (project_id, severity, created_at DESC)
  WHERE is_resolved = false;
CREATE INDEX project_alerts_source_task_idx ON public.project_alerts (source_task_id) WHERE source_task_id IS NOT NULL;
CREATE INDEX project_alerts_source_diary_idx ON public.project_alerts (source_diary_id) WHERE source_diary_id IS NOT NULL;
CREATE UNIQUE INDEX project_alerts_open_dedup_uidx
  ON public.project_alerts (project_id, dedup_key)
  WHERE dedup_key IS NOT NULL AND is_resolved = false;

-- View 1: Stage financial & progress summary (independent aggregation subquery)
CREATE OR REPLACE VIEW public.v_project_stage_summary
WITH (security_invoker = true) AS
SELECT
  s.id AS stage_id,
  s.project_id,
  s.user_id,
  s.name AS stage_name,
  s.sort_order,
  s.weight_pct,
  s.progress_pct,
  s.status,
  s.planned_amount,
  COALESCE(e.spent_amount, 0)::numeric(12,2) AS spent_amount,
  (s.planned_amount - COALESCE(e.spent_amount, 0))::numeric(12,2) AS remaining_amount,
  CASE
    WHEN s.planned_amount > 0 THEN ROUND((COALESCE(e.spent_amount, 0) / s.planned_amount) * 100, 1)
    ELSE 0::numeric
  END AS spent_pct
FROM public.project_stages s
LEFT JOIN (
  SELECT
    project_id,
    stage_id,
    SUM(amount_paid)::numeric(12,2) AS spent_amount
  FROM public.project_expenses
  WHERE stage_id IS NOT NULL
  GROUP BY project_id, stage_id
) e ON e.project_id = s.project_id AND e.stage_id = s.id;

-- View 2: Project overview (independent aggregation subqueries, zero Cartesian fan-out)
CREATE OR REPLACE VIEW public.v_project_overview
WITH (security_invoker = true) AS
SELECT
  p.id,
  p.user_id,
  p.name,
  p.status,
  p.work_type,
  p.city,
  p.state_uf,
  p.latitude,
  p.longitude,
  p.area_m2,
  p.total_budget,
  p.main_goal,
  p.current_stage,
  p.start_date,
  p.expected_end_date,
  p.created_at,
  p.updated_at,
  COALESCE(exp.total_spent, 0)::numeric(12,2) AS total_spent,
  (p.total_budget - COALESCE(exp.total_spent, 0))::numeric(12,2) AS remaining_budget,
  COALESCE(stg.real_progress_pct, 0)::smallint AS real_progress_pct,
  COALESCE(stg.stages_count, 0)::integer AS stages_count,
  COALESCE(al.open_alerts_count, 0)::integer AS open_alerts_count,
  COALESCE(tk.pending_tasks_count, 0)::integer AS pending_tasks_count,
  COALESCE(di.diary_entries_count, 0)::integer AS diary_entries_count,
  COALESCE(pl.has_active_plan, false) AS has_active_plan
FROM public.projects p
LEFT JOIN (
  SELECT
    project_id,
    SUM(amount_paid)::numeric(12,2) AS total_spent
  FROM public.project_expenses
  GROUP BY project_id
) exp ON exp.project_id = p.id
LEFT JOIN (
  SELECT
    project_id,
    COUNT(*)::integer AS stages_count,
    COALESCE(
      ROUND(SUM(progress_pct * weight_pct) / NULLIF(SUM(weight_pct), 0)),
      0
    )::smallint AS real_progress_pct
  FROM public.project_stages
  GROUP BY project_id
) stg ON stg.project_id = p.id
LEFT JOIN (
  SELECT
    project_id,
    COUNT(*)::integer AS open_alerts_count
  FROM public.project_alerts
  WHERE is_resolved = false
  GROUP BY project_id
) al ON al.project_id = p.id
LEFT JOIN (
  SELECT
    project_id,
    COUNT(*)::integer AS pending_tasks_count
  FROM public.project_tasks
  WHERE status IN ('pendente', 'em_andamento')
  GROUP BY project_id
) tk ON tk.project_id = p.id
LEFT JOIN (
  SELECT
    project_id,
    COUNT(*)::integer AS diary_entries_count
  FROM public.diary_entries
  GROUP BY project_id
) di ON di.project_id = p.id
LEFT JOIN (
  SELECT
    project_id,
    true AS has_active_plan
  FROM public.project_plans
  WHERE is_active = true
  GROUP BY project_id
) pl ON pl.project_id = p.id;

-- Transactional RPC: Activate chosen plan proposal preserving execution history
CREATE OR REPLACE FUNCTION public.activate_plan_proposal(
  p_plan_id uuid,
  p_proposal_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_project_id uuid;
  v_plan_version smallint;
  v_prev_plan_id uuid;
  v_prev_proposal_id uuid;
  v_proposal record;
  v_stage jsonb;
  v_stage_name text;
  v_stage_order smallint;
  v_stage_weight numeric(5,2);
  v_stage_budget numeric(12,2);
  v_is_replan boolean := false;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória para ativar uma proposta de planejamento.';
  END IF;

  SELECT pl.project_id, pl.version_number
  INTO v_project_id, v_plan_version
  FROM public.project_plans pl
  WHERE pl.id = p_plan_id
    AND pl.user_id = v_uid
  FOR UPDATE;

  IF v_project_id IS NULL THEN
    RAISE EXCEPTION 'Planejamento não encontrado ou sem permissão de acesso.';
  END IF;

  SELECT pr.*
  INTO v_proposal
  FROM public.project_plan_proposals pr
  WHERE pr.id = p_proposal_id
    AND pr.plan_id = p_plan_id
    AND pr.project_id = v_project_id
    AND pr.user_id = v_uid
  FOR UPDATE;

  IF v_proposal.id IS NULL THEN
    RAISE EXCEPTION 'Proposta não encontrada para este planejamento.';
  END IF;

  -- Check if there is an existing active plan for this project (replanning scenario)
  SELECT pl.id, pl.selected_proposal_id
  INTO v_prev_plan_id, v_prev_proposal_id
  FROM public.project_plans pl
  WHERE pl.project_id = v_project_id
    AND pl.user_id = v_uid
    AND pl.is_active = true
    AND pl.id <> p_plan_id
  LIMIT 1;

  IF v_prev_plan_id IS NOT NULL THEN
    v_is_replan := true;
    UPDATE public.project_plans
    SET is_active = false,
        status = 'superseded',
        updated_at = now()
    WHERE id = v_prev_plan_id
      AND user_id = v_uid;
  END IF;

  -- Unselect other proposals in this plan, then mark the chosen one
  UPDATE public.project_plan_proposals
  SET is_selected = false
  WHERE plan_id = p_plan_id
    AND user_id = v_uid
    AND id <> p_proposal_id
    AND is_selected = true;

  UPDATE public.project_plan_proposals
  SET is_selected = true
  WHERE id = p_proposal_id
    AND user_id = v_uid;

  -- Activate the plan
  UPDATE public.project_plans
  SET is_active = true,
      status = 'active',
      selected_proposal_id = p_proposal_id,
      updated_at = now()
  WHERE id = p_plan_id
    AND user_id = v_uid;

  -- Upsert stages from proposal.stage_allocation WITHOUT resetting progress_pct or status
  -- and WITHOUT touching diary_entries or project_expenses
  IF jsonb_typeof(v_proposal.stage_allocation) = 'array' THEN
    FOR v_stage IN SELECT value FROM jsonb_array_elements(v_proposal.stage_allocation)
    LOOP
      v_stage_name := NULLIF(btrim(v_stage ->> 'name'), '');
      IF v_stage_name IS NULL THEN
        CONTINUE;
      END IF;

      v_stage_order := COALESCE((v_stage ->> 'sort_order')::smallint, 0);
      v_stage_weight := GREATEST(1, LEAST(100, COALESCE((v_stage ->> 'weight_pct')::numeric(5,2), 10)));
      v_stage_budget := GREATEST(0, COALESCE((v_stage ->> 'planned_amount')::numeric(12,2), 0));

      INSERT INTO public.project_stages (
        project_id,
        user_id,
        name,
        sort_order,
        weight_pct,
        planned_amount
      )
      VALUES (
        v_project_id,
        v_uid,
        v_stage_name,
        v_stage_order,
        v_stage_weight,
        v_stage_budget
      )
      ON CONFLICT (project_id, name) DO UPDATE SET
        sort_order = EXCLUDED.sort_order,
        weight_pct = EXCLUDED.weight_pct,
        planned_amount = EXCLUDED.planned_amount,
        updated_at = now();
    END LOOP;
  END IF;

  -- Set active project on profile if none is selected yet
  UPDATE public.profiles
  SET active_project_id = v_project_id
  WHERE id = v_uid
    AND active_project_id IS NULL;

  -- Record immutable history entry
  INSERT INTO public.project_change_logs (
    project_id,
    user_id,
    change_type,
    summary,
    previous_values,
    new_values
  )
  VALUES (
    v_project_id,
    v_uid,
    CASE WHEN v_is_replan THEN 'plan_updated' ELSE 'plan_selected' END,
    CASE
      WHEN v_is_replan THEN 'Planejamento atualizado com nova proposta selecionada'
      ELSE 'Proposta inicial de planejamento selecionada'
    END,
    jsonb_build_object(
      'previous_plan_id', v_prev_plan_id,
      'previous_proposal_id', v_prev_proposal_id
    ),
    jsonb_build_object(
      'plan_id', p_plan_id,
      'version_number', v_plan_version,
      'proposal_id', p_proposal_id,
      'approach_key', v_proposal.approach_key,
      'title', v_proposal.title
    )
  );

  RETURN jsonb_build_object(
    'project_id', v_project_id,
    'plan_id', p_plan_id,
    'proposal_id', p_proposal_id,
    'version_number', v_plan_version,
    'is_replan', v_is_replan
  );
END;
$$;
