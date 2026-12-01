import { supabase } from "../lib/supabase";
import type { Tables, TablesInsert, TablesUpdate } from "../types/database.types";
import {
  buildDiaryPhotoPath,
  removeDiaryPhotoBinary,
  uploadDiaryPhotoBinary,
  validateDiaryPhotoFile,
} from "../services/diaryPhotos";

export type DiaryEntryRow = Tables<"diary_entries">;

export type DiaryExpenseCategory =
  | "Estrutura"
  | "Alvenaria"
  | "Impermeabilizacao"
  | "Cobertura"
  | "Hidraulica e Eletrica"
  | "Acabamento"
  | "Mao de Obra"
  | "Outros";

export type DiaryPerceivedWaste = "nenhum" | "baixo" | "medio" | "alto";
export type DiaryWeatherObserved =
  | "ensolarado"
  | "nublado"
  | "chuvoso"
  | "vento_forte";

export const DIARY_EXPENSE_CATEGORIES: Array<{
  value: DiaryExpenseCategory;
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

export const DIARY_WASTE_LABELS: Record<DiaryPerceivedWaste, string> = {
  nenhum: "Nenhum relevante",
  baixo: "Baixo",
  medio: "Médio",
  alto: "Alto",
};

export const DIARY_WEATHER_LABELS: Record<DiaryWeatherObserved, string> = {
  ensolarado: "Ensolarado",
  nublado: "Nublado",
  chuvoso: "Chuvoso",
  vento_forte: "Vento forte",
};

export interface DiaryEntryInput {
  entry_date: string;
  stage_id: string | null;
  stage_label: string;
  activities_summary: string;
  materials_description: string;
  amount_spent: number;
  expense_category: DiaryExpenseCategory;
  labor_description: string;
  problems_found: string;
  perceived_waste: DiaryPerceivedWaste;
  weather_observed: DiaryWeatherObserved;
  notes: string;
}

export async function listDiaryEntries(
  projectId: string,
  userId: string
): Promise<DiaryEntryRow[]> {
  const { data, error } = await supabase
    .from("diary_entries")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

/**
 * Fluxo seguro de criação no Diário:
 * 1. Valida fotografia no cliente (<= 5 MB, JPEG/PNG/WebP, nunca Base64).
 * 2. Insere registro em diary_entries para obter o UUID (trigger sincroniza project_expenses).
 * 3. Se houver foto, faz upload em {user_id}/{project_id}/{diary_entry_id}.{ext} e atualiza photo_path.
 *    Se falhar ao atualizar photo_path no banco, remove o arquivo recém-enviado (rollback).
 * NUNCA altera project_stages.progress_pct nem grava diretamente em project_expenses.
 */
export async function createDiaryEntry(params: {
  userId: string;
  projectId: string;
  input: DiaryEntryInput;
  photoFile?: File | null;
}): Promise<DiaryEntryRow> {
  const { userId, projectId, input, photoFile } = params;

  const stageLabel = input.stage_label.trim();
  if (!stageLabel) {
    throw new Error("Informe a etapa relacionada ao registro do Diário.");
  }

  if (!Number.isFinite(input.amount_spent) || input.amount_spent < 0) {
    throw new Error("O valor gasto deve ser zero ou positivo.");
  }

  let validatedExt: string | null = null;
  if (photoFile) {
    const validation = validateDiaryPhotoFile(photoFile);
    if (!validation.valid || !validation.extension) {
      throw new Error(validation.error ?? "Fotografia inválida.");
    }
    validatedExt = validation.extension;
  }

  const payload: TablesInsert<"diary_entries"> = {
    user_id: userId,
    project_id: projectId,
    entry_date: input.entry_date,
    stage_id: input.stage_id,
    stage_label: stageLabel,
    activities_summary: input.activities_summary.trim(),
    materials_description: input.materials_description.trim(),
    amount_spent: Math.round(input.amount_spent * 100) / 100,
    expense_category: input.expense_category,
    labor_description: input.labor_description.trim(),
    problems_found: input.problems_found.trim(),
    perceived_waste: input.perceived_waste,
    weather_observed: input.weather_observed,
    notes: input.notes.trim(),
    photo_path: null,
  };

  const { data: created, error: insertError } = await supabase
    .from("diary_entries")
    .insert(payload)
    .select("*")
    .single();

  if (insertError) throw insertError;

  if (!photoFile || !validatedExt) {
    return created;
  }

  const nextPath = buildDiaryPhotoPath(userId, projectId, created.id, validatedExt);
  await uploadDiaryPhotoBinary(nextPath, photoFile, photoFile.type);

  const { data: updated, error: updatePhotoErr } = await supabase
    .from("diary_entries")
    .update({ photo_path: nextPath })
    .eq("id", created.id)
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (updatePhotoErr) {
    await removeDiaryPhotoBinary(nextPath);
    throw updatePhotoErr;
  }

  return updated;
}

/**
 * Fluxo seguro de edição e substituição de foto no Diário:
 * - Substituição: valida -> envia novo arquivo -> atualiza registro (incluindo photo_path) ->
 *   confirma sucesso -> exclui foto antiga se o caminho mudou (ou rollback do novo arquivo em erro).
 * - Remoção de foto: atualiza photo_path = null -> confirma sucesso -> exclui foto antiga.
 * NUNCA altera progresso nem manipula project_expenses diretamente.
 */
export async function updateDiaryEntry(params: {
  userId: string;
  projectId: string;
  existingEntry: DiaryEntryRow;
  input: DiaryEntryInput;
  photoFile?: File | null;
  removeExistingPhoto?: boolean;
}): Promise<DiaryEntryRow> {
  const {
    userId,
    projectId,
    existingEntry,
    input,
    photoFile,
    removeExistingPhoto = false,
  } = params;

  const stageLabel = input.stage_label.trim();
  if (!stageLabel) {
    throw new Error("Informe a etapa relacionada ao registro do Diário.");
  }

  if (!Number.isFinite(input.amount_spent) || input.amount_spent < 0) {
    throw new Error("O valor gasto deve ser zero ou positivo.");
  }

  const previousPath = existingEntry.photo_path;
  let nextPath: string | null = removeExistingPhoto ? null : previousPath;
  let uploadedNewPath: string | null = null;

  if (photoFile) {
    const validation = validateDiaryPhotoFile(photoFile);
    if (!validation.valid || !validation.extension) {
      throw new Error(validation.error ?? "Fotografia inválida.");
    }
    nextPath = buildDiaryPhotoPath(
      userId,
      projectId,
      existingEntry.id,
      validation.extension
    );
    await uploadDiaryPhotoBinary(nextPath, photoFile, photoFile.type);
    uploadedNewPath = nextPath;
  }

  const patch: TablesUpdate<"diary_entries"> = {
    entry_date: input.entry_date,
    stage_id: input.stage_id,
    stage_label: stageLabel,
    activities_summary: input.activities_summary.trim(),
    materials_description: input.materials_description.trim(),
    amount_spent: Math.round(input.amount_spent * 100) / 100,
    expense_category: input.expense_category,
    labor_description: input.labor_description.trim(),
    problems_found: input.problems_found.trim(),
    perceived_waste: input.perceived_waste,
    weather_observed: input.weather_observed,
    notes: input.notes.trim(),
    photo_path: nextPath,
  };

  const { data: updated, error: updateErr } = await supabase
    .from("diary_entries")
    .update(patch)
    .eq("id", existingEntry.id)
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (updateErr) {
    if (uploadedNewPath && uploadedNewPath !== previousPath) {
      await removeDiaryPhotoBinary(uploadedNewPath);
    }
    throw updateErr;
  }

  // Após confirmação no banco, limpa arquivo antigo caso tenha sido substituído ou removido
  if (previousPath && previousPath !== nextPath) {
    await removeDiaryPhotoBinary(previousPath);
  }

  return updated;
}

/**
 * Fluxo seguro de exclusão no Diário:
 * 1. Recupera photo_path.
 * 2. Exclui o registro no banco (a trigger remove o gasto sincronizado automaticamente).
 * 3. Remove a fotografia do Storage diary-photos.
 */
export async function deleteDiaryEntry(params: {
  userId: string;
  projectId: string;
  entryId: string;
  photoPath?: string | null;
}): Promise<void> {
  const { userId, projectId, entryId } = params;
  let pathToRemove = params.photoPath ?? null;

  if (pathToRemove === undefined) {
    const { data } = await supabase
      .from("diary_entries")
      .select("photo_path")
      .eq("id", entryId)
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .maybeSingle();
    pathToRemove = data?.photo_path ?? null;
  }

  const { error } = await supabase
    .from("diary_entries")
    .delete()
    .eq("id", entryId)
    .eq("project_id", projectId)
    .eq("user_id", userId);

  if (error) throw error;

  if (pathToRemove) {
    await removeDiaryPhotoBinary(pathToRemove);
  }
}
