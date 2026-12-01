import { supabase } from "../lib/supabase";
import type { Tables } from "../types/database.types";

export type ProjectStageRow = Tables<"project_stages">;
export type ProjectStageSummaryRow = Tables<"v_project_stage_summary">;

export interface StageSummaryItem {
  stageId: string;
  projectId: string;
  stageName: string;
  sortOrder: number;
  weightPct: number;
  progressPct: number;
  status: "nao_iniciada" | "em_andamento" | "concluida";
  plannedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  spentPct: number;
}

function mapStageSummary(row: ProjectStageSummaryRow): StageSummaryItem | null {
  if (!row.stage_id || !row.project_id || !row.stage_name) return null;
  const status =
    row.status === "concluida" || row.status === "em_andamento"
      ? row.status
      : "nao_iniciada";
  return {
    stageId: row.stage_id,
    projectId: row.project_id,
    stageName: row.stage_name,
    sortOrder: Number(row.sort_order ?? 0),
    weightPct: Number(row.weight_pct ?? 0),
    progressPct: Number(row.progress_pct ?? 0),
    status,
    plannedAmount: Number(row.planned_amount ?? 0),
    spentAmount: Number(row.spent_amount ?? 0),
    remainingAmount: Number(row.remaining_amount ?? 0),
    spentPct: Number(row.spent_pct ?? 0),
  };
}

export async function listProjectStageSummaries(
  projectId: string,
  userId: string
): Promise<StageSummaryItem[]> {
  const { data, error } = await supabase
    .from("v_project_stage_summary")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("sort_order", { ascending: true });

  if (error) throw error;

  return (data ?? [])
    .map(mapStageSummary)
    .filter((item): item is StageSummaryItem => item !== null);
}

/**
 * Atualiza manualmente o percentual de conclusão (0 a 100) de uma etapa.
 * A trigger private.sync_stage_status() ajusta o status automaticamente
 * e a view v_project_overview recalcula a média ponderada real_progress_pct.
 * Também atualiza projects.current_stage para refletir a etapa em execução atual.
 */
export async function updateStageProgress(params: {
  userId: string;
  projectId: string;
  stageId: string;
  progressPct: number;
}): Promise<ProjectStageRow> {
  const { userId, projectId, stageId } = params;
  const clamped = Math.max(0, Math.min(100, Math.round(params.progressPct)));

  const { data, error } = await supabase
    .from("project_stages")
    .update({ progress_pct: clamped })
    .eq("id", stageId)
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw error;

  // Atualiza current_stage da obra com a primeira etapa em andamento ou primeira pendente
  const { data: allStages } = await supabase
    .from("project_stages")
    .select("name, progress_pct, status, sort_order")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("sort_order", { ascending: true });

  if (allStages && allStages.length > 0) {
    const activeStage =
      allStages.find((s) => s.status === "em_andamento") ??
      allStages.find((s) => s.status === "nao_iniciada") ??
      allStages[allStages.length - 1];

    if (activeStage) {
      await supabase
        .from("projects")
        .update({ current_stage: activeStage.name })
        .eq("id", projectId)
        .eq("user_id", userId);
    }
  }

  return data;
}
