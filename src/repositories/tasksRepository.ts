import { supabase } from "../lib/supabase";
import type { Tables, TablesInsert } from "../types/database.types";

export type ProjectTaskRow = Tables<"project_tasks">;
export type TaskStatus = "pendente" | "em_andamento" | "concluida" | "adiada";
export type TaskOrigin = "plan" | "assistant" | "user";
export type TaskCategory =
  | "execucao"
  | "compra"
  | "economia"
  | "sustentabilidade"
  | "clima"
  | "decisao";
export type TaskPriority = "alta" | "media" | "baixa";

export const TASK_ORIGIN_LABELS: Record<TaskOrigin, string> = {
  plan: "Plano",
  assistant: "Assistente",
  user: "Manual",
};

export const TASK_CATEGORY_LABELS: Record<TaskCategory, string> = {
  execucao: "Execução",
  compra: "Compras",
  economia: "Economia",
  sustentabilidade: "Sustentabilidade",
  clima: "Clima",
  decisao: "Decisão",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  alta: "Alta",
  media: "Média",
  baixa: "Baixa",
};

export interface CreateTaskInput {
  stage_id?: string | null;
  title: string;
  description?: string;
  category?: TaskCategory;
  priority?: TaskPriority;
  origin?: TaskOrigin;
  due_date?: string | null;
}

export async function listProjectTasks(
  projectId: string,
  userId: string
): Promise<ProjectTaskRow[]> {
  const { data, error } = await supabase
    .from("project_tasks")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

/**
 * Cria uma tarefa (manual ou a partir do Assistente Contextual).
 * Quando skipIfDuplicateTitle = true, evita duplicar tarefas ativas/existentes com o mesmo título na obra.
 */
export async function createProjectTask(params: {
  userId: string;
  projectId: string;
  input: CreateTaskInput;
  skipIfDuplicateTitle?: boolean;
}): Promise<{ task: ProjectTaskRow; created: boolean }> {
  const { userId, projectId, input, skipIfDuplicateTitle = false } = params;
  const trimmedTitle = input.title.trim();

  if (trimmedTitle.length < 3) {
    throw new Error("Informe um título com pelo menos 3 caracteres para a tarefa.");
  }

  if (skipIfDuplicateTitle) {
    const { data: existing } = await supabase
      .from("project_tasks")
      .select("*")
      .eq("project_id", projectId)
      .eq("user_id", userId);

    const match = (existing ?? []).find(
      (t) => t.title.trim().toLowerCase() === trimmedTitle.toLowerCase()
    );
    if (match) {
      return { task: match, created: false };
    }
  }

  const payload: TablesInsert<"project_tasks"> = {
    project_id: projectId,
    user_id: userId,
    stage_id: input.stage_id ?? null,
    title: trimmedTitle,
    description: (input.description ?? "").trim(),
    category: input.category ?? "execucao",
    priority: input.priority ?? "media",
    origin: input.origin ?? "user",
    status: "pendente",
    due_date: input.due_date || null,
  };

  const { data, error } = await supabase
    .from("project_tasks")
    .insert(payload)
    .select("*")
    .single();

  if (error) throw error;
  return { task: data, created: true };
}

export async function updateProjectTaskStatus(params: {
  userId: string;
  projectId: string;
  taskId: string;
  status: TaskStatus;
}): Promise<ProjectTaskRow> {
  const { userId, projectId, taskId, status } = params;

  const { data, error } = await supabase
    .from("project_tasks")
    .update({
      status,
      completed_at: status === "concluida" ? new Date().toISOString() : null,
    })
    .eq("id", taskId)
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProjectTask(params: {
  userId: string;
  projectId: string;
  taskId: string;
}): Promise<void> {
  const { userId, projectId, taskId } = params;
  const { error } = await supabase
    .from("project_tasks")
    .delete()
    .eq("id", taskId)
    .eq("project_id", projectId)
    .eq("user_id", userId);

  if (error) throw error;
}
