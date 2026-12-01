import { supabase } from "../lib/supabase";
import type { Tables } from "../types/database.types";

export type ProjectOverviewRow = Tables<"v_project_overview">;

export interface ProjectSummaryForRouting {
  id: string;
  name: string;
  status: string;
  hasActivePlan: boolean;
}

/**
 * Lightweight query used after login/signup to decide routing:
 * 0 projects -> /onboarding/planejamento
 * >= 1 projects -> /app/inicio (using active_project_id when valid)
 */
export async function listUserProjectsForRouting(
  userId: string,
  signal?: AbortSignal
): Promise<ProjectSummaryForRouting[]> {
  let query = supabase
    .from("v_project_overview")
    .select("id, name, status, has_active_plan")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (signal) {
    query = query.abortSignal(signal);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? [])
    .filter((row): row is typeof row & { id: string; name: string } =>
      Boolean(row.id && row.name)
    )
    .map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status ?? "em_andamento",
      hasActivePlan: Boolean(row.has_active_plan),
    }));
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
