import { supabase } from "../lib/supabase";
import type { Json, Tables, TablesInsert } from "../types/database.types";
import { updateUserProfile } from "./profileRepository";
import { createProject, getProjectById, updateProject } from "./projectsRepository";
import type {
  ApproachKey,
  GeneratedPlanProposal,
  PlanningQuestionnaireInput,
  StageAllocationItem,
} from "../services/planningService";

export type ProjectPlanRow = Tables<"project_plans">;
export type ProjectPlanProposalRow = Tables<"project_plan_proposals">;
export type ProjectStageRow = Tables<"project_stages">;
export type ProjectTaskRow = Tables<"project_tasks">;

export interface PlanVersionWithProposals {
  plan: ProjectPlanRow;
  proposals: ProjectPlanProposalRow[];
  selectedProposal: ProjectPlanProposalRow | null;
}

export interface ActivatePlanningResult {
  projectId: string;
  planId: string;
  proposalId: string;
  versionNumber: number;
  isReplan: boolean;
  stagesCount: number;
  createdTasksCount: number;
}

function normalizeStageAllocationFromJson(raw: Json): StageAllocationItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx): StageAllocationItem | null => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const obj = item as Record<string, unknown>;
      const name = typeof obj.name === "string" ? obj.name.trim() : "";
      if (!name) return null;
      return {
        name,
        sort_order: Number.isFinite(Number(obj.sort_order)) ? Number(obj.sort_order) : idx,
        weight_pct: Number.isFinite(Number(obj.weight_pct)) ? Number(obj.weight_pct) : 0,
        planned_amount: Number.isFinite(Number(obj.planned_amount))
          ? Number(obj.planned_amount)
          : 0,
      };
    })
    .filter((item): item is StageAllocationItem => item !== null)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export function parseProposalRow(row: ProjectPlanProposalRow): {
  pros: string[];
  limitations: string[];
  assumptions: string[];
  stageAllocation: StageAllocationItem[];
} {
  const toStringArray = (val: Json): string[] =>
    Array.isArray(val)
      ? val.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      : [];

  return {
    pros: toStringArray(row.pros),
    limitations: toStringArray(row.limitations),
    assumptions: toStringArray(row.assumptions),
    stageAllocation: normalizeStageAllocationFromJson(row.stage_allocation),
  };
}

export async function listProjectPlansWithProposals(
  projectId: string,
  userId: string
): Promise<PlanVersionWithProposals[]> {
  const [plansRes, proposalsRes] = await Promise.all([
    supabase
      .from("project_plans")
      .select("*")
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .order("version_number", { ascending: false }),
    supabase
      .from("project_plan_proposals")
      .select("*")
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .order("option_order", { ascending: true }),
  ]);

  if (plansRes.error) throw plansRes.error;
  if (proposalsRes.error) throw proposalsRes.error;

  const proposalsByPlan = new Map<string, ProjectPlanProposalRow[]>();
  for (const proposal of proposalsRes.data ?? []) {
    const list = proposalsByPlan.get(proposal.plan_id) ?? [];
    list.push(proposal);
    proposalsByPlan.set(proposal.plan_id, list);
  }

  return (plansRes.data ?? []).map((plan) => {
    const proposals = proposalsByPlan.get(plan.id) ?? [];
    const selectedProposal =
      proposals.find((p) => p.id === plan.selected_proposal_id) ??
      proposals.find((p) => p.is_selected) ??
      null;
    return {
      plan,
      proposals,
      selectedProposal,
    };
  });
}

export async function listProjectStagesAndTasks(
  projectId: string,
  userId: string
): Promise<{ stages: ProjectStageRow[]; tasks: ProjectTaskRow[] }> {
  const [stagesRes, tasksRes] = await Promise.all([
    supabase
      .from("project_stages")
      .select("*")
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("project_tasks")
      .select("*")
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
  ]);

  if (stagesRes.error) throw stagesRes.error;
  if (tasksRes.error) throw tasksRes.error;

  return {
    stages: stagesRes.data ?? [],
    tasks: tasksRes.data ?? [],
  };
}

export async function saveAndActivatePlanProposal(params: {
  userId: string;
  existingProjectId?: string | null;
  questionnaire: PlanningQuestionnaireInput;
  proposals: GeneratedPlanProposal[];
  selectedApproachKey: ApproachKey;
  setAsActiveProject?: boolean;
}): Promise<ActivatePlanningResult> {
  const {
    userId,
    existingProjectId,
    questionnaire,
    proposals,
    selectedApproachKey,
    setAsActiveProject = true,
  } = params;

  const chosenProposal = proposals.find((p) => p.approach_key === selectedApproachKey);
  if (!chosenProposal) {
    throw new Error("A proposta selecionada não foi encontrada na lista gerada.");
  }

  let projectId = existingProjectId ?? null;
  const firstStageName =
    chosenProposal.stage_allocation[0]?.name ?? "Planejamento e Terreno";

  if (!projectId) {
    const created = await createProject(userId, {
      name: questionnaire.name,
      work_type: questionnaire.work_type,
      address: questionnaire.address,
      city: questionnaire.city,
      state_uf: questionnaire.state_uf,
      climate_region: questionnaire.climate_region,
      terrain_type: questionnaire.terrain_type,
      area_m2: questionnaire.area_m2,
      total_budget: questionnaire.total_budget,
      main_goal: questionnaire.main_goal,
      priorities: questionnaire.priorities,
      defined_materials: questionnaire.defined_materials,
      architectural_plan_level: questionnaire.architectural_plan_level,
      has_water: questionnaire.has_water,
      has_electricity: questionnaire.has_electricity,
      has_sanitation: questionnaire.has_sanitation,
      start_date: questionnaire.start_date,
      expected_end_date: questionnaire.expected_end_date,
      beneficiaries_count: questionnaire.beneficiaries_count,
      current_stage: firstStageName,
    });
    projectId = created.id;
  } else {
    // Replanejamento: atualiza os dados da obra sem tocar em gastos, diário ou progresso das etapas
    const previousProject = await getProjectById(userId, projectId);
    if (!previousProject) {
      throw new Error("Obra não encontrada para replanejamento.");
    }
    await updateProject(userId, projectId, previousProject, {
      name: questionnaire.name,
      work_type: questionnaire.work_type,
      address: questionnaire.address,
      city: questionnaire.city,
      state_uf: questionnaire.state_uf,
      climate_region: questionnaire.climate_region,
      terrain_type: questionnaire.terrain_type,
      area_m2: questionnaire.area_m2,
      total_budget: questionnaire.total_budget,
      main_goal: questionnaire.main_goal,
      priorities: questionnaire.priorities,
      defined_materials: questionnaire.defined_materials,
      architectural_plan_level: questionnaire.architectural_plan_level,
      has_water: questionnaire.has_water,
      has_electricity: questionnaire.has_electricity,
      has_sanitation: questionnaire.has_sanitation,
      start_date: questionnaire.start_date,
      expected_end_date: questionnaire.expected_end_date,
      beneficiaries_count: questionnaire.beneficiaries_count,
    });
  }

  // Determina próxima versão do plano para a obra
  const { data: latestPlan, error: versionErr } = await supabase
    .from("project_plans")
    .select("version_number")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (versionErr) throw versionErr;
  const nextVersionNumber = (latestPlan?.version_number ?? 0) + 1;

  // Salva nova versão do plano em project_plans
  const { data: insertedPlan, error: planInsertErr } = await supabase
    .from("project_plans")
    .insert({
      project_id: projectId,
      user_id: userId,
      version_number: nextVersionNumber,
      status: "proposals_generated",
      is_active: false,
      questionnaire_snapshot: questionnaire as unknown as NonNullable<Json>,
    })
    .select("*")
    .single();

  if (planInsertErr) throw planInsertErr;

  // Salva as 3 propostas vinculadas ao plano
  const proposalRows: TablesInsert<"project_plan_proposals">[] = proposals.map((p) => ({
    plan_id: insertedPlan.id,
    project_id: projectId,
    user_id: userId,
    option_order: p.option_order,
    approach_key: p.approach_key,
    title: p.title,
    summary: p.summary,
    goal_alignment: p.goal_alignment,
    pros: p.pros as unknown as NonNullable<Json>,
    limitations: p.limitations as unknown as NonNullable<Json>,
    estimated_cost_min: p.estimated_cost_min,
    estimated_cost_max: p.estimated_cost_max,
    estimated_duration_weeks: p.estimated_duration_weeks,
    estimated_savings: p.estimated_savings,
    stage_allocation: p.stage_allocation.map((stage) => ({
      name: stage.name,
      sort_order: stage.sort_order,
      weight_pct: stage.weight_pct,
      planned_amount: stage.planned_amount,
    })) as unknown as NonNullable<Json>,
    assumptions: p.assumptions as unknown as NonNullable<Json>,
    generated_by: p.generated_by,
    is_selected: false,
  }));

  const { data: insertedProposals, error: proposalsErr } = await supabase
    .from("project_plan_proposals")
    .insert(proposalRows)
    .select("*");

  if (proposalsErr) throw proposalsErr;

  const targetProposal = (insertedProposals ?? []).find(
    (row) => row.approach_key === selectedApproachKey
  );
  if (!targetProposal) {
    throw new Error("Não foi possível localizar a proposta salva para ativação.");
  }

  // Executa RPC transacional: marca anterior como superseded, ativa plano/proposta,
  // faz upsert de project_stages preservando progresso e registra project_change_logs
  const { data: rpcData, error: rpcErr } = await supabase.rpc("activate_plan_proposal", {
    p_plan_id: insertedPlan.id,
    p_proposal_id: targetProposal.id,
  });

  if (rpcErr) throw rpcErr;

  const rpcResult = (rpcData ?? {}) as Record<string, unknown>;
  const isReplan = Boolean(rpcResult.is_replan);

  if (setAsActiveProject) {
    await updateUserProfile(userId, { active_project_id: projectId });
  }

  // Cria atividades iniciais (project_tasks com origin = 'plan') sem duplicar nem remover existentes
  const { stages, tasks: existingTasks } = await listProjectStagesAndTasks(
    projectId,
    userId
  );

  const stageIdByName = new Map<string, string>();
  for (const stage of stages) {
    stageIdByName.set(stage.name.trim().toLowerCase(), stage.id);
  }

  const existingTaskKeys = new Set<string>();
  for (const task of existingTasks) {
    existingTaskKeys.add(
      `${task.stage_id ?? "none"}::${task.title.trim().toLowerCase()}`
    );
  }

  const tasksToInsert: TablesInsert<"project_tasks">[] = [];
  for (const stageSpec of chosenProposal.stage_allocation) {
    const stageId = stageIdByName.get(stageSpec.name.trim().toLowerCase()) ?? null;
    for (const taskSpec of stageSpec.initial_tasks ?? []) {
      const dedupKey = `${stageId ?? "none"}::${taskSpec.title.trim().toLowerCase()}`;
      if (existingTaskKeys.has(dedupKey)) continue;
      existingTaskKeys.add(dedupKey);
      tasksToInsert.push({
        project_id: projectId,
        user_id: userId,
        stage_id: stageId,
        title: taskSpec.title,
        description: taskSpec.description,
        category: taskSpec.category,
        priority: taskSpec.priority,
        status: "pendente",
        origin: "plan",
      });
    }
  }

  if (tasksToInsert.length > 0) {
    const { error: tasksErr } = await supabase
      .from("project_tasks")
      .insert(tasksToInsert);
    if (tasksErr) throw tasksErr;
  }

  return {
    projectId,
    planId: insertedPlan.id,
    proposalId: targetProposal.id,
    versionNumber: nextVersionNumber,
    isReplan,
    stagesCount: stages.length,
    createdTasksCount: tasksToInsert.length,
  };
}
