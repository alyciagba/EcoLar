import { supabase } from "../lib/supabase";
import type { Tables, TablesInsert, TablesUpdate } from "../types/database.types";
import { updateUserProfile } from "./profileRepository";

export type ProjectRow = Tables<"projects">;
export type ProjectOverviewRow = Tables<"v_project_overview">;
export type ProjectChangeLogRow = Tables<"project_change_logs">;

export type ProjectStatusValue = "em_andamento" | "pausada" | "concluida";
export type ProjectWorkType = "construcao" | "reforma" | "ampliacao" | "regularizacao";
export type ProjectMainGoal =
  | "economizar"
  | "reduzir_impacto"
  | "conforto_termico"
  | "acelerar_obra"
  | "evitar_desperdicio";
export type ArchitecturalPlanLevel = "sim_completo" | "basico" | "nao";

export interface ProjectSummaryForRouting {
  id: string;
  name: string;
  status: ProjectStatusValue;
  hasActivePlan: boolean;
  city: string;
  stateUf: string;
  totalBudget: number;
  totalSpent: number;
  remainingBudget: number;
  realProgressPct: number;
  openAlertsCount: number;
  pendingTasksCount: number;
  diaryEntriesCount: number;
  currentStage: string;
  workType: ProjectWorkType;
  areaM2: number;
  startDate: string;
  expectedEndDate: string | null;
}

export interface ProjectFormInput {
  name: string;
  work_type: ProjectWorkType;
  address: string;
  city: string;
  state_uf: string;
  climate_region: string;
  terrain_type: string;
  area_m2: number;
  total_budget: number;
  main_goal: ProjectMainGoal;
  priorities: string[];
  defined_materials: string;
  architectural_plan_level: ArchitecturalPlanLevel;
  has_water: boolean;
  has_electricity: boolean;
  has_sanitation: boolean;
  start_date: string;
  expected_end_date: string | null;
  beneficiaries_count: number;
  current_stage?: string;
}

const DIARY_PHOTOS_BUCKET = "diary-photos";

function mapOverviewRow(row: ProjectOverviewRow): ProjectSummaryForRouting | null {
  if (!row.id || !row.name) return null;
  const status: ProjectStatusValue =
    row.status === "pausada" || row.status === "concluida"
      ? row.status
      : "em_andamento";
  const workType: ProjectWorkType =
    row.work_type === "reforma" ||
    row.work_type === "ampliacao" ||
    row.work_type === "regularizacao"
      ? row.work_type
      : "construcao";

  return {
    id: row.id,
    name: row.name,
    status,
    hasActivePlan: Boolean(row.has_active_plan),
    city: row.city ?? "",
    stateUf: row.state_uf ?? "",
    totalBudget: Number(row.total_budget ?? 0),
    totalSpent: Number(row.total_spent ?? 0),
    remainingBudget: Number(row.remaining_budget ?? 0),
    realProgressPct: Number(row.real_progress_pct ?? 0),
    openAlertsCount: Number(row.open_alerts_count ?? 0),
    pendingTasksCount: Number(row.pending_tasks_count ?? 0),
    diaryEntriesCount: Number(row.diary_entries_count ?? 0),
    currentStage: row.current_stage ?? "Planejamento e Terreno",
    workType,
    areaM2: Number(row.area_m2 ?? 0),
    startDate: row.start_date ?? "",
    expectedEndDate: row.expected_end_date ?? null,
  };
}

export async function listUserProjectsForRouting(
  userId: string,
  signal?: AbortSignal
): Promise<ProjectSummaryForRouting[]> {
  let query = supabase
    .from("v_project_overview")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (signal) {
    query = query.abortSignal(signal);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? [])
    .map(mapOverviewRow)
    .filter((item): item is ProjectSummaryForRouting => item !== null);
}

export async function countUserProjects(
  userId: string,
  signal?: AbortSignal
): Promise<number> {
  let query = supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (signal) {
    query = query.abortSignal(signal);
  }

  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

export async function getProjectById(
  userId: string,
  projectId: string,
  signal?: AbortSignal
): Promise<ProjectRow | null> {
  let query = supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .eq("user_id", userId);

  if (signal) {
    query = query.abortSignal(signal);
  }

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data;
}

export async function createProject(
  userId: string,
  input: ProjectFormInput
): Promise<ProjectRow> {
  const payload: TablesInsert<"projects"> = {
    user_id: userId,
    name: input.name.trim(),
    status: "em_andamento",
    work_type: input.work_type,
    address: input.address.trim(),
    city: input.city.trim(),
    state_uf: input.state_uf.trim().toUpperCase(),
    climate_region: input.climate_region.trim(),
    terrain_type: input.terrain_type.trim(),
    area_m2: input.area_m2,
    total_budget: input.total_budget,
    main_goal: input.main_goal,
    priorities: input.priorities,
    defined_materials: input.defined_materials.trim(),
    architectural_plan_level: input.architectural_plan_level,
    has_water: input.has_water,
    has_electricity: input.has_electricity,
    has_sanitation: input.has_sanitation,
    start_date: input.start_date,
    expected_end_date: input.expected_end_date || null,
    beneficiaries_count: input.beneficiaries_count,
    current_stage: input.current_stage?.trim() || "Planejamento e Terreno",
  };

  const { data, error } = await supabase
    .from("projects")
    .insert(payload)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

/**
 * Updates project details while preserving all execution history (expenses, diary, stages progress).
 * The DB trigger `private.log_project_significant_changes()` automatically logs changes to:
 *   total_budget, start_date, expected_end_date, status, area_m2, work_type,
 *   main_goal, priorities, defined_materials, city, state_uf.
 * To avoid duplicates, this function ONLY appends a complementary `scope_updated` log if
 * none of those trigger-tracked scope fields changed while other editable fields did change.
 */
export async function updateProject(
  userId: string,
  projectId: string,
  previous: ProjectRow,
  input: ProjectFormInput
): Promise<ProjectRow> {
  const normalizedName = input.name.trim();
  const normalizedAddress = input.address.trim();
  const normalizedCity = input.city.trim();
  const normalizedUf = input.state_uf.trim().toUpperCase();
  const normalizedClimate = input.climate_region.trim();
  const normalizedTerrain = input.terrain_type.trim();
  const normalizedMaterials = input.defined_materials.trim();
  const normalizedExpectedEnd = input.expected_end_date || null;

  const updatePayload: TablesUpdate<"projects"> = {
    name: normalizedName,
    work_type: input.work_type,
    address: normalizedAddress,
    city: normalizedCity,
    state_uf: normalizedUf,
    climate_region: normalizedClimate,
    terrain_type: normalizedTerrain,
    area_m2: input.area_m2,
    total_budget: input.total_budget,
    main_goal: input.main_goal,
    priorities: input.priorities,
    defined_materials: normalizedMaterials,
    architectural_plan_level: input.architectural_plan_level,
    has_water: input.has_water,
    has_electricity: input.has_electricity,
    has_sanitation: input.has_sanitation,
    start_date: input.start_date,
    expected_end_date: normalizedExpectedEnd,
    beneficiaries_count: input.beneficiaries_count,
  };

  const { data, error } = await supabase
    .from("projects")
    .update(updatePayload)
    .eq("id", projectId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw error;

  // Check whether the DB trigger already logged a scope_updated entry
  const arraysEqual = (a: string[], b: string[]) =>
    a.length === b.length && a.every((item, idx) => item === b[idx]);

  const triggerLoggedScope =
    Number(previous.area_m2) !== Number(input.area_m2) ||
    previous.work_type !== input.work_type ||
    previous.main_goal !== input.main_goal ||
    !arraysEqual(previous.priorities, input.priorities) ||
    previous.defined_materials !== normalizedMaterials ||
    previous.city !== normalizedCity ||
    previous.state_uf !== normalizedUf;

  const extraPrev: Record<string, string | number | boolean> = {};
  const extraNext: Record<string, string | number | boolean> = {};

  if (previous.name !== normalizedName) {
    extraPrev.name = previous.name;
    extraNext.name = normalizedName;
  }
  if (previous.address !== normalizedAddress) {
    extraPrev.address = previous.address;
    extraNext.address = normalizedAddress;
  }
  if (previous.terrain_type !== normalizedTerrain) {
    extraPrev.terrain_type = previous.terrain_type;
    extraNext.terrain_type = normalizedTerrain;
  }
  if (previous.architectural_plan_level !== input.architectural_plan_level) {
    extraPrev.architectural_plan_level = previous.architectural_plan_level;
    extraNext.architectural_plan_level = input.architectural_plan_level;
  }
  if (previous.has_water !== input.has_water) {
    extraPrev.has_water = previous.has_water;
    extraNext.has_water = input.has_water;
  }
  if (previous.has_electricity !== input.has_electricity) {
    extraPrev.has_electricity = previous.has_electricity;
    extraNext.has_electricity = input.has_electricity;
  }
  if (previous.has_sanitation !== input.has_sanitation) {
    extraPrev.has_sanitation = previous.has_sanitation;
    extraNext.has_sanitation = input.has_sanitation;
  }
  if (previous.beneficiaries_count !== input.beneficiaries_count) {
    extraPrev.beneficiaries_count = previous.beneficiaries_count;
    extraNext.beneficiaries_count = input.beneficiaries_count;
  }

  if (!triggerLoggedScope && Object.keys(extraNext).length > 0) {
    await supabase.from("project_change_logs").insert({
      project_id: projectId,
      user_id: userId,
      change_type: "scope_updated",
      summary: "Dados cadastrais ou infraestrutura da obra atualizados",
      previous_values: extraPrev,
      new_values: extraNext,
    });
  }

  return data;
}

export async function updateProjectStatus(
  userId: string,
  projectId: string,
  status: ProjectStatusValue
): Promise<ProjectRow> {
  const { data, error } = await supabase
    .from("projects")
    .update({ status })
    .eq("id", projectId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function listProjectChangeLogs(
  userId: string,
  projectId: string,
  signal?: AbortSignal
): Promise<ProjectChangeLogRow[]> {
  let query = supabase
    .from("project_change_logs")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (signal) {
    query = query.abortSignal(signal);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

/**
 * Deletes a project safely:
 * 1. Lists all non-null photo_path in diary_entries for this project BEFORE deleting.
 * 2. Deletes the project (cascading child tables and setting profiles.active_project_id = NULL if active).
 * 3. Removes all collected diary photos from the private `diary-photos` Storage bucket.
 * 4. If the deleted project was active, sets profiles.active_project_id to the next remaining project (or null).
 */
export async function deleteProjectWithCleanup(
  userId: string,
  projectId: string,
  currentActiveProjectId: string | null
): Promise<{ removedPhotoPaths: string[]; nextActiveProjectId: string | null }> {
  const { data: diaryPhotos, error: photosQueryError } = await supabase
    .from("diary_entries")
    .select("photo_path")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .not("photo_path", "is", null);

  if (photosQueryError) throw photosQueryError;

  const photoPaths = (diaryPhotos ?? [])
    .map((entry) => entry.photo_path)
    .filter((p): p is string => typeof p === "string" && p.length > 0 && !p.startsWith("data:"));

  const { error: deleteError } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("user_id", userId);

  if (deleteError) throw deleteError;

  if (photoPaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from(DIARY_PHOTOS_BUCKET)
      .remove(photoPaths);
    if (storageError) {
      console.warn(
        "Aviso ao remover fotografias da obra excluída no Storage:",
        storageError.message
      );
    }
  }

  let nextActiveProjectId = currentActiveProjectId;
  if (currentActiveProjectId === projectId) {
    const { data: remaining, error: remainingError } = await supabase
      .from("projects")
      .select("id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1);

    if (!remainingError) {
      nextActiveProjectId = remaining?.[0]?.id ?? null;
      await updateUserProfile(userId, {
        active_project_id: nextActiveProjectId,
      });
    } else {
      nextActiveProjectId = null;
    }
  }

  return {
    removedPhotoPaths: photoPaths,
    nextActiveProjectId,
  };
}
