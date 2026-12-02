import { apiRequest } from "./apiClient";
import type {
  ArchitecturalPlanLevel,
  ProjectMainGoal,
  ProjectRow,
  ProjectWorkType,
} from "../repositories/projectsRepository";
import { validatePlanningStep } from "../utils/planningValidation";

export { validatePlanningStep };

export type ApproachKey = "economica" | "equilibrada" | "sustentavel";
export type ProposalGeneratorMode = "hybrid_ai" | "deterministic";
export type TaskCategory =
  | "execucao"
  | "compra"
  | "economia"
  | "sustentabilidade"
  | "clima"
  | "decisao";
export type TaskPriority = "alta" | "media" | "baixa";

export interface PlanningQuestionnaireInput {
  name: string;
  work_type: ProjectWorkType;
  address: string;
  city: string;
  state_uf: string;
  climate_region: string;
  terrain_type: string;
  area_m2: number;
  total_budget: number;
  start_date: string;
  expected_end_date: string | null;
  beneficiaries_count: number;
  architectural_plan_level: ArchitecturalPlanLevel;
  has_water: boolean;
  has_electricity: boolean;
  has_sanitation: boolean;
  main_goal: ProjectMainGoal;
  priorities: string[];
  defined_materials: string;
}

export interface StageInitialTask {
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
}

export interface StageAllocationItem {
  name: string;
  sort_order: number;
  weight_pct: number;
  planned_amount: number;
  initial_tasks?: StageInitialTask[];
}

export interface GeneratedPlanProposal {
  option_order: 1 | 2 | 3;
  approach_key: ApproachKey;
  title: string;
  summary: string;
  goal_alignment: string;
  pros: string[];
  limitations: string[];
  estimated_cost_min: number;
  estimated_cost_max: number;
  estimated_duration_weeks: number;
  estimated_savings: number;
  stage_allocation: StageAllocationItem[];
  assumptions: string[];
  generated_by: ProposalGeneratorMode;
}

export interface PreviousProposalSummary {
  approach_key: ApproachKey;
  title: string;
  summary: string;
}

export interface RequestPlanningProposalsOptions {
  attempt?: number;
  regenerationSeed?: string;
  previousProposals?: PreviousProposalSummary[];
  signal?: AbortSignal;
}

export interface PlanningProposalsResponse {
  ok: true;
  generated_by: ProposalGeneratorMode;
  fallback_reason: string | null;
  model: string | null;
  attempt?: number;
  regeneration_seed?: string;
  questionnaire_snapshot: PlanningQuestionnaireInput;
  proposals: GeneratedPlanProposal[];
}

export const APPROACH_META: Record<
  ApproachKey,
  {
    badge: string;
    shortLabel: string;
    accentClass: string;
    ringClass: string;
  }
> = {
  economica: {
    badge: "Econômica",
    shortLabel: "Foco em caixa",
    accentClass:
      "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/70",
    ringClass: "border-sky-500 ring-2 ring-sky-500/20",
  },
  equilibrada: {
    badge: "Equilibrada",
    shortLabel: "Custo-benefício",
    accentClass:
      "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/70",
    ringClass: "border-emerald-600 ring-2 ring-emerald-500/20",
  },
  sustentavel: {
    badge: "Sustentável",
    shortLabel: "Alta eficiência",
    accentClass:
      "bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/70",
    ringClass: "border-teal-600 ring-2 ring-teal-500/20",
  },
};

export const PLANNING_PRIORITY_OPTIONS = [
  { id: "menor_custo", label: "Menor custo possível" },
  { id: "durabilidade", label: "Durabilidade e baixa manutenção" },
  { id: "conforto_termico", label: "Conforto térmico" },
  { id: "economia_agua", label: "Economia de água" },
  { id: "reducao_residuos", label: "Redução de desperdício e entulho" },
  { id: "prazo_curto", label: "Prazo mais enxuto" },
  { id: "acessibilidade", label: "Acessibilidade e segurança" },
];

export const TERRAIN_OPTIONS = [
  "Plano",
  "Aclive (subida)",
  "Declive (descida)",
  "Irregular",
  "Imóvel urbano já construído",
];

export const ARCH_PLAN_LABELS: Record<ArchitecturalPlanLevel, string> = {
  sim_completo: "Sim, projeto completo",
  basico: "Apenas esboço ou planta básica",
  nao: "Ainda não possuo projeto",
};

export const BRAZIL_UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS",
  "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
  "SP", "SE", "TO",
];

export function buildDefaultQuestionnaire(): PlanningQuestionnaireInput {
  return {
    name: "",
    work_type: "construcao",
    address: "",
    city: "",
    state_uf: "SP",
    climate_region: "",
    terrain_type: "Plano",
    area_m2: 65,
    total_budget: 90000,
    start_date: new Date().toISOString().slice(0, 10),
    expected_end_date: null,
    beneficiaries_count: 3,
    architectural_plan_level: "basico",
    has_water: true,
    has_electricity: true,
    has_sanitation: true,
    main_goal: "economizar",
    priorities: ["menor_custo", "durabilidade"],
    defined_materials: "",
  };
}

export function buildQuestionnaireFromProject(
  project: ProjectRow | null,
  lastSnapshot?: Record<string, unknown> | null
): PlanningQuestionnaireInput {
  const base = buildDefaultQuestionnaire();
  if (!project) return base;

  const snap = lastSnapshot ?? {};

  return {
    name: project.name || base.name,
    work_type: (project.work_type as ProjectWorkType) || base.work_type,
    address: project.address ?? "",
    city: project.city || base.city,
    state_uf: project.state_uf || base.state_uf,
    climate_region:
      project.climate_region ||
      (typeof snap.climate_region === "string" ? snap.climate_region : ""),
    terrain_type: project.terrain_type || base.terrain_type,
    area_m2: Number(project.area_m2) > 0 ? Number(project.area_m2) : base.area_m2,
    total_budget:
      Number(project.total_budget) >= 0 ? Number(project.total_budget) : base.total_budget,
    start_date: project.start_date || base.start_date,
    expected_end_date: project.expected_end_date ?? null,
    beneficiaries_count:
      project.beneficiaries_count >= 1
        ? project.beneficiaries_count
        : base.beneficiaries_count,
    architectural_plan_level:
      (project.architectural_plan_level as ArchitecturalPlanLevel) ||
      base.architectural_plan_level,
    has_water: Boolean(project.has_water),
    has_electricity: Boolean(project.has_electricity),
    has_sanitation: Boolean(project.has_sanitation),
    main_goal: (project.main_goal as ProjectMainGoal) || base.main_goal,
    priorities:
      Array.isArray(project.priorities) && project.priorities.length > 0
        ? project.priorities
        : base.priorities,
    defined_materials: project.defined_materials ?? "",
  };
}

export function requestPlanningProposals(
  input: PlanningQuestionnaireInput,
  options: RequestPlanningProposalsOptions = {}
): Promise<PlanningProposalsResponse> {
  const attempt = Math.max(1, Math.floor(options.attempt ?? 1));
  const regenerationSeed =
    options.regenerationSeed?.trim() ||
    `plan-${attempt}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return apiRequest<PlanningProposalsResponse>("/api/ai/planning-proposals", {
    method: "POST",
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache",
    },
    body: {
      ...input,
      attempt,
      regeneration_seed: regenerationSeed,
      previous_proposals: options.previousProposals ?? [],
    },
    requireAuth: true,
    signal: options.signal,
  });
}
