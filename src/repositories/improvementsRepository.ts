import { supabase } from "../lib/supabase";
import type { Tables, TablesInsert } from "../types/database.types";

export type ImprovementCatalogRow = Tables<"improvement_catalog">;
export type ProjectImprovementRow = Tables<"project_improvements">;
export type ImprovementStatus =
  | "sugerida"
  | "adotada"
  | "implementada"
  | "descartada";
export type ImprovementCategory =
  | "Agua"
  | "Conforto Termico"
  | "Materiais"
  | "Gestao";

export const IMPROVEMENT_CATEGORY_LABELS: Record<ImprovementCategory, string> = {
  Agua: "Água",
  "Conforto Termico": "Conforto Térmico",
  Materiais: "Materiais",
  Gestao: "Gestão e Compras",
};

export const IMPROVEMENT_STATUS_LABELS: Record<ImprovementStatus, string> = {
  sugerida: "Sugerida",
  adotada: "Adotada",
  implementada: "Implementada",
  descartada: "Descartada",
};

export async function listActiveImprovementCatalog(): Promise<
  ImprovementCatalogRow[]
> {
  const { data, error } = await supabase
    .from("improvement_catalog")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function listProjectImprovements(
  projectId: string,
  userId: string
): Promise<ProjectImprovementRow[]> {
  const { data, error } = await supabase
    .from("project_improvements")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export interface UpsertProjectImprovementInput {
  catalog_id: string | null;
  title: string;
  category: ImprovementCategory;
  relevance_reason: string;
  assumptions_text: string;
  estimated_cost: number;
  estimated_savings: number;
  co2_avoided_kg: number;
  water_saved_liters: number;
  waste_avoided_kg: number;
  status: ImprovementStatus;
  recorded_savings?: number | null;
}

/**
 * Registra ou atualiza o status de uma recomendação contextual na obra
 * (adotada, implementada com recorded_savings opcional, ou descartada).
 */
export async function saveProjectImprovementDecision(params: {
  userId: string;
  projectId: string;
  existingId?: string | null;
  input: UpsertProjectImprovementInput;
}): Promise<ProjectImprovementRow> {
  const { userId, projectId, existingId, input } = params;
  const nowIso = new Date().toISOString();

  const recordedSavings =
    input.recorded_savings !== undefined && input.recorded_savings !== null
      ? Math.max(0, Math.round(input.recorded_savings * 100) / 100)
      : null;

  if (existingId) {
    const { data, error } = await supabase
      .from("project_improvements")
      .update({
        status: input.status,
        relevance_reason: input.relevance_reason,
        assumptions_text: input.assumptions_text,
        adopted_at:
          input.status === "adotada" || input.status === "implementada"
            ? nowIso
            : null,
        implemented_at: input.status === "implementada" ? nowIso : null,
        recorded_savings:
          input.status === "implementada" ? recordedSavings : null,
      })
      .eq("id", existingId)
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error) throw error;
    return data;
  }

  const payload: TablesInsert<"project_improvements"> = {
    project_id: projectId,
    user_id: userId,
    catalog_id: input.catalog_id,
    title: input.title,
    category: input.category,
    relevance_reason: input.relevance_reason,
    assumptions_text: input.assumptions_text,
    estimated_cost: Math.max(0, input.estimated_cost),
    estimated_savings: Math.max(0, input.estimated_savings),
    co2_avoided_kg: Math.max(0, Math.round(input.co2_avoided_kg)),
    water_saved_liters: Math.max(0, Math.round(input.water_saved_liters)),
    waste_avoided_kg: Math.max(0, Math.round(input.waste_avoided_kg)),
    status: input.status,
    adopted_at:
      input.status === "adotada" || input.status === "implementada"
        ? nowIso
        : null,
    implemented_at: input.status === "implementada" ? nowIso : null,
    recorded_savings: input.status === "implementada" ? recordedSavings : null,
  };

  const { data, error } = await supabase
    .from("project_improvements")
    .insert(payload)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}
