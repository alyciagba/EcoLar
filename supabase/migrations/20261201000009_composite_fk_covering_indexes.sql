-- ============================================================================
-- Migration 009: Covering Indexes for Composite Foreign Keys
-- Eliminates all unindexed_foreign_keys findings for optimal CASCADE / SET NULL
-- ============================================================================

CREATE INDEX IF NOT EXISTS profiles_active_project_fk_idx
  ON public.profiles (active_project_id, id)
  WHERE active_project_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS project_stages_project_user_fk_idx
  ON public.project_stages (project_id, user_id);

CREATE INDEX IF NOT EXISTS project_change_logs_project_user_fk_idx
  ON public.project_change_logs (project_id, user_id);

CREATE INDEX IF NOT EXISTS project_plans_project_user_fk_idx
  ON public.project_plans (project_id, user_id);

CREATE INDEX IF NOT EXISTS project_plans_selected_proposal_fk_idx
  ON public.project_plans (selected_proposal_id, id, project_id, user_id)
  WHERE selected_proposal_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS project_plan_proposals_plan_fk_idx
  ON public.project_plan_proposals (plan_id, project_id, user_id);

CREATE INDEX IF NOT EXISTS project_plan_proposals_project_user_fk_idx
  ON public.project_plan_proposals (project_id, user_id);

CREATE INDEX IF NOT EXISTS project_tasks_project_user_fk_idx
  ON public.project_tasks (project_id, user_id);

CREATE INDEX IF NOT EXISTS project_tasks_stage_fk_idx
  ON public.project_tasks (stage_id, project_id, user_id)
  WHERE stage_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS project_improvements_project_user_fk_idx
  ON public.project_improvements (project_id, user_id);

CREATE INDEX IF NOT EXISTS diary_entries_project_user_fk_idx
  ON public.diary_entries (project_id, user_id);

CREATE INDEX IF NOT EXISTS diary_entries_stage_fk_idx
  ON public.diary_entries (stage_id, project_id, user_id)
  WHERE stage_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS project_expenses_project_user_fk_idx
  ON public.project_expenses (project_id, user_id);

CREATE INDEX IF NOT EXISTS project_expenses_stage_fk_idx
  ON public.project_expenses (stage_id, project_id, user_id)
  WHERE stage_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS project_expenses_diary_entry_fk_idx
  ON public.project_expenses (diary_entry_id, project_id, user_id)
  WHERE diary_entry_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS project_alerts_project_user_fk_idx
  ON public.project_alerts (project_id, user_id);

CREATE INDEX IF NOT EXISTS project_alerts_source_task_fk_idx
  ON public.project_alerts (source_task_id, project_id, user_id)
  WHERE source_task_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS project_alerts_source_diary_fk_idx
  ON public.project_alerts (source_diary_id, project_id, user_id)
  WHERE source_diary_id IS NOT NULL;
