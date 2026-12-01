import { supabase } from "../lib/supabase";
import type { Tables, TablesInsert, TablesUpdate } from "../types/database.types";
import type { DiaryExpenseCategory } from "./diaryRepository";

export type ProjectExpenseRow = Tables<"project_expenses">;
export type ProjectAlertRow = Tables<"project_alerts">;

export type ExpenseCategory = DiaryExpenseCategory;
export type ExpenseOrigin = "manual" | "diary";

export const EXPENSE_CATEGORIES: Array<{
  value: ExpenseCategory;
  label: string;
}> = [
  { value: "Estrutura", label: "Estrutura e Fundação" },
  { value: "Alvenaria", label: "Alvenaria" },
  { value: "Impermeabilizacao", label: "Impermeabilização" },
  { value: "Cobertura", label: "Cobertura e Telhado" },
  { value: "Hidraulica e Eletrica", label: "Hidráulica e Elétrica" },
  { value: "Acabamento", label: "Acabamento e Pintura" },
  { value: "Mao de Obra", label: "Mão de Obra" },
  { value: "Outros", label: "Outros" },
];

export const EXPENSE_CATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.value, c.label])
);

export const COMMON_UNITS = [
  "un",
  "kg",
  "saco",
  "m²",
  "m³",
  "m",
  "L",
  "diária",
  "verba",
];

export interface ManualExpenseInput {
  expense_date: string;
  description: string;
  supplier: string;
  amount_paid: number;
  quantity: number | null;
  unit: string;
  category: ExpenseCategory;
  stage_id: string | null;
  stage_label: string;
  high_waste_risk?: boolean;
}

export async function listProjectExpenses(
  projectId: string,
  userId: string
): Promise<ProjectExpenseRow[]> {
  const { data, error } = await supabase
    .from("project_expenses")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

/**
 * Cria uma compra manual (origin = 'manual', diary_entry_id = null).
 */
export async function createManualExpense(params: {
  userId: string;
  projectId: string;
  input: ManualExpenseInput;
}): Promise<ProjectExpenseRow> {
  const { userId, projectId, input } = params;
  const description = input.description.trim();
  const stageLabel = input.stage_label.trim();

  if (!description) {
    throw new Error("Informe a descrição do gasto ou material.");
  }
  if (!stageLabel) {
    throw new Error("Selecione ou informe a etapa relacionada ao gasto.");
  }
  if (!Number.isFinite(input.amount_paid) || input.amount_paid <= 0) {
    throw new Error("O valor pago deve ser maior que zero.");
  }
  if (
    input.quantity !== null &&
    (!Number.isFinite(input.quantity) || input.quantity <= 0)
  ) {
    throw new Error("A quantidade informada deve ser maior que zero.");
  }

  const payload: TablesInsert<"project_expenses"> = {
    project_id: projectId,
    user_id: userId,
    origin: "manual",
    diary_entry_id: null,
    expense_date: input.expense_date,
    description,
    supplier: input.supplier.trim() || null,
    amount_paid: Math.round(input.amount_paid * 100) / 100,
    quantity: input.quantity !== null ? Math.round(input.quantity * 1000) / 1000 : null,
    unit: input.unit.trim() || null,
    category: input.category,
    stage_id: input.stage_id,
    stage_label: stageLabel,
    high_waste_risk: Boolean(input.high_waste_risk),
  };

  const { data, error } = await supabase
    .from("project_expenses")
    .insert(payload)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

/**
 * Atualiza EXCLUSIVAMENTE um gasto manual (origin = 'manual').
 * Registros com origin = 'diary' devem ser editados no Diário da Obra.
 */
export async function updateManualExpense(params: {
  userId: string;
  projectId: string;
  expenseId: string;
  input: ManualExpenseInput;
}): Promise<ProjectExpenseRow> {
  const { userId, projectId, expenseId, input } = params;
  const description = input.description.trim();
  const stageLabel = input.stage_label.trim();

  if (!description) {
    throw new Error("Informe a descrição do gasto ou material.");
  }
  if (!stageLabel) {
    throw new Error("Selecione ou informe a etapa relacionada ao gasto.");
  }
  if (!Number.isFinite(input.amount_paid) || input.amount_paid <= 0) {
    throw new Error("O valor pago deve ser maior que zero.");
  }
  if (
    input.quantity !== null &&
    (!Number.isFinite(input.quantity) || input.quantity <= 0)
  ) {
    throw new Error("A quantidade informada deve ser maior que zero.");
  }

  const patch: TablesUpdate<"project_expenses"> = {
    expense_date: input.expense_date,
    description,
    supplier: input.supplier.trim() || null,
    amount_paid: Math.round(input.amount_paid * 100) / 100,
    quantity: input.quantity !== null ? Math.round(input.quantity * 1000) / 1000 : null,
    unit: input.unit.trim() || null,
    category: input.category,
    stage_id: input.stage_id,
    stage_label: stageLabel,
    high_waste_risk: Boolean(input.high_waste_risk),
  };

  const { data, error } = await supabase
    .from("project_expenses")
    .update(patch)
    .eq("id", expenseId)
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .eq("origin", "manual")
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

/**
 * Exclui EXCLUSIVAMENTE um gasto manual (origin = 'manual').
 * Registros originados do Diário são removidos automaticamente pela trigger ao excluir no Diário.
 */
export async function deleteManualExpense(params: {
  userId: string;
  projectId: string;
  expenseId: string;
}): Promise<void> {
  const { userId, projectId, expenseId } = params;
  const { error } = await supabase
    .from("project_expenses")
    .delete()
    .eq("id", expenseId)
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .eq("origin", "manual");

  if (error) throw error;
}

/**
 * Consulta alertas reais abertos (is_resolved = false) para o Painel Inicial.
 * Nunca cria ou simula alertas fictícios.
 */
export async function listOpenProjectAlerts(
  projectId: string,
  userId: string
): Promise<ProjectAlertRow[]> {
  const { data, error } = await supabase
    .from("project_alerts")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .eq("is_resolved", false)
    .order("created_at", { ascending: false });

  if (error) throw error;

  const severityOrder: Record<string, number> = { alta: 0, media: 1, baixa: 2 };
  return (data ?? []).sort((a, b) => {
    const diff = (severityOrder[a.severity] ?? 9) - (severityOrder[b.severity] ?? 9);
    if (diff !== 0) return diff;
    return b.created_at.localeCompare(a.created_at);
  });
}
