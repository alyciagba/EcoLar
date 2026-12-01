-- ============================================================================
-- Migration 003: Guided Planning (project_plans & project_plan_proposals)
-- ============================================================================

CREATE TABLE public.project_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  version_number smallint NOT NULL DEFAULT 1 CHECK (version_number >= 1),
  status text NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'proposals_generated', 'active', 'superseded')
  ),
  is_active boolean NOT NULL DEFAULT false,
  questionnaire_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (
    jsonb_typeof(questionnaire_snapshot) = 'object'
  ),
  selected_proposal_id uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_plans_project_user_fkey
    FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects (id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT project_plans_project_version_unique UNIQUE (project_id, version_number),
  CONSTRAINT project_plans_id_project_user_unique UNIQUE (id, project_id, user_id)
);

CREATE INDEX project_plans_user_id_idx ON public.project_plans (user_id);
CREATE INDEX project_plans_project_version_idx ON public.project_plans (project_id, version_number DESC);
CREATE UNIQUE INDEX project_plans_one_active_per_project_uidx
  ON public.project_plans (project_id)
  WHERE is_active = true;

CREATE TRIGGER project_plans_set_updated_at
  BEFORE UPDATE ON public.project_plans
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.project_plan_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL,
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  option_order smallint NOT NULL CHECK (option_order BETWEEN 1 AND 3),
  approach_key text NOT NULL CHECK (
    approach_key IN ('economica', 'equilibrada', 'sustentavel')
  ),
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  summary text NOT NULL,
  estimated_cost_min numeric(12,2) NOT NULL CHECK (estimated_cost_min >= 0),
  estimated_cost_max numeric(12,2) NOT NULL CHECK (estimated_cost_max >= estimated_cost_min),
  estimated_duration_weeks smallint NOT NULL CHECK (estimated_duration_weeks > 0),
  estimated_savings numeric(12,2) NOT NULL DEFAULT 0 CHECK (estimated_savings >= 0),
  pros jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(pros) = 'array'),
  limitations jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(limitations) = 'array'),
  assumptions jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(assumptions) = 'array'),
  goal_alignment text NOT NULL DEFAULT '',
  stage_allocation jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(stage_allocation) = 'array'),
  generated_by text NOT NULL DEFAULT 'deterministic' CHECK (
    generated_by IN ('hybrid_ai', 'deterministic')
  ),
  is_selected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_plan_proposals_plan_fkey
    FOREIGN KEY (plan_id, project_id, user_id)
    REFERENCES public.project_plans (id, project_id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT project_plan_proposals_project_user_fkey
    FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects (id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT project_plan_proposals_plan_order_unique UNIQUE (plan_id, option_order),
  CONSTRAINT project_plan_proposals_id_plan_project_user_unique UNIQUE (id, plan_id, project_id, user_id)
);

CREATE INDEX project_plan_proposals_user_id_idx ON public.project_plan_proposals (user_id);
CREATE INDEX project_plan_proposals_project_id_idx ON public.project_plan_proposals (project_id);
CREATE INDEX project_plan_proposals_plan_order_idx ON public.project_plan_proposals (plan_id, option_order);
CREATE UNIQUE INDEX project_plan_proposals_one_selected_per_plan_uidx
  ON public.project_plan_proposals (plan_id)
  WHERE is_selected = true;

ALTER TABLE public.project_plans
  ADD CONSTRAINT project_plans_selected_proposal_fkey
  FOREIGN KEY (selected_proposal_id, id, project_id, user_id)
  REFERENCES public.project_plan_proposals (id, plan_id, project_id, user_id)
  ON DELETE SET NULL (selected_proposal_id);

CREATE INDEX project_plans_selected_proposal_idx
  ON public.project_plans (selected_proposal_id)
  WHERE selected_proposal_id IS NOT NULL;
