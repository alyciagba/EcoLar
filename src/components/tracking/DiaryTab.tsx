import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Camera,
  CloudRain,
  Edit3,
  Loader2,
  Plus,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  DIARY_EXPENSE_CATEGORIES,
  DIARY_WASTE_LABELS,
  DIARY_WEATHER_LABELS,
  createDiaryEntry,
  deleteDiaryEntry,
  updateDiaryEntry,
  type DiaryEntryInput,
  type DiaryEntryRow,
  type DiaryExpenseCategory,
  type DiaryPerceivedWaste,
  type DiaryWeatherObserved,
} from "../../repositories/diaryRepository";
import type { StageSummaryItem } from "../../repositories/stagesRepository";
import {
  createDiaryPhotoSignedUrl,
  validateDiaryPhotoFile,
} from "../../services/diaryPhotos";
import { SafeConstructionImage } from "../SafeConstructionImage";
import { CurrencyInput } from "../common/CurrencyInput";
import { StyledSelect } from "../common/StyledSelect";
import { formatBRL, STAGE_OPTIONS } from "../../utils/formatters";
import {
  formatCurrencyInput,
  parseCurrencyInput,
} from "../../utils/numericInput";

interface DiaryTabProps {
  userId: string;
  projectId: string;
  stages: StageSummaryItem[];
  entries: DiaryEntryRow[];
  signedUrls: Record<string, string>;
  initialEditEntryId?: string | null;
  onConsumedInitialEdit?: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (message: string) => void;
}

function buildEmptyForm(stages: StageSummaryItem[]): DiaryEntryInput {
  const activeStage =
    stages.find((s) => s.status === "em_andamento") ??
    stages.find((s) => s.status === "nao_iniciada") ??
    stages[0] ??
    null;

  return {
    entry_date: new Date().toISOString().slice(0, 10),
    stage_id: activeStage?.stageId ?? null,
    stage_label: activeStage?.stageName ?? STAGE_OPTIONS[0],
    activities_summary: "",
    materials_description: "",
    amount_spent: 0,
    expense_category: "Alvenaria",
    labor_description: "",
    problems_found: "",
    perceived_waste: "nenhum",
    weather_observed: "ensolarado",
    notes: "",
  };
}

function buildFormFromEntry(entry: DiaryEntryRow): DiaryEntryInput {
  return {
    entry_date: entry.entry_date,
    stage_id: entry.stage_id,
    stage_label: entry.stage_label,
    activities_summary: entry.activities_summary,
    materials_description: entry.materials_description,
    amount_spent: Number(entry.amount_spent ?? 0),
    expense_category: (entry.expense_category as DiaryExpenseCategory) || "Outros",
    labor_description: entry.labor_description,
    problems_found: entry.problems_found,
    perceived_waste: (entry.perceived_waste as DiaryPerceivedWaste) || "nenhum",
    weather_observed: (entry.weather_observed as DiaryWeatherObserved) || "ensolarado",
    notes: entry.notes,
  };
}

export function DiaryTab({
  userId,
  projectId,
  stages,
  entries,
  signedUrls,
  initialEditEntryId = null,
  onConsumedInitialEdit,
  onRefresh,
  onNotify,
}: DiaryTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DiaryEntryRow | null>(null);
  const [form, setForm] = useState<DiaryEntryInput>(() => buildEmptyForm(stages));
  const [amountInput, setAmountInput] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  const clearPhotoSelection = () => {
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const openCreateForm = () => {
    clearPhotoSelection();
    setEditingEntry(null);
    setRemoveExistingPhoto(false);
    setForm(buildEmptyForm(stages));
    setAmountInput("");
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (entry: DiaryEntryRow) => {
    clearPhotoSelection();
    setEditingEntry(entry);
    setRemoveExistingPhoto(false);
    setForm(buildFormFromEntry(entry));
    const amt = Number(entry.amount_spent ?? 0);
    setAmountInput(formatCurrencyInput(amt, { emptyOnZero: true }));
    setFormError(null);
    setFormOpen(true);
  };

  useEffect(() => {
    if (!initialEditEntryId) return;
    const target = entries.find((item) => item.id === initialEditEntryId);
    if (!target) return;
    openEditForm(target);
    onConsumedInitialEdit?.();
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [initialEditEntryId, entries, onConsumedInitialEdit]);

  const handleStageSelect = (value: string) => {
    const matched = stages.find((s) => s.stageId === value);
    if (matched) {
      setForm((prev) => ({
        ...prev,
        stage_id: matched.stageId,
        stage_label: matched.stageName,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        stage_id: null,
        stage_label: value,
      }));
    }
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    setFormError(null);
    if (!selected) {
      clearPhotoSelection();
      return;
    }

    const validation = validateDiaryPhotoFile(selected);
    if (!validation.valid) {
      clearPhotoSelection();
      setFormError(validation.error ?? "Arquivo de foto inválido.");
      return;
    }

    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(selected);
    setPhotoPreviewUrl(URL.createObjectURL(selected));
    setRemoveExistingPhoto(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.stage_label.trim()) {
      setFormError("Selecione ou informe a etapa relacionada.");
      return;
    }

    if (
      !form.activities_summary.trim() &&
      !form.materials_description.trim() &&
      !form.notes.trim()
    ) {
      setFormError(
        "Descreva ao menos as atividades realizadas, materiais utilizados ou observações."
      );
      return;
    }

    const parsedAmount =
      amountInput.trim().length === 0 ? 0 : parseCurrencyInput(amountInput);
    if (parsedAmount === null || parsedAmount < 0) {
      setFormError("O valor total gasto deve ser zero ou positivo.");
      return;
    }

    const submissionInput: DiaryEntryInput = {
      ...form,
      amount_spent: parsedAmount,
    };

    setSubmitting(true);
    try {
      if (editingEntry) {
        await updateDiaryEntry({
          userId,
          projectId,
          existingEntry: editingEntry,
          input: submissionInput,
          photoFile,
          removeExistingPhoto,
        });
        onNotify("Registro do Diário atualizado com sucesso.");
      } else {
        await createDiaryEntry({
          userId,
          projectId,
          input: submissionInput,
          photoFile,
        });
        onNotify("Novo registro salvo no Diário da Obra.");
      }
      clearPhotoSelection();
      setFormOpen(false);
      setEditingEntry(null);
      await onRefresh();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar o registro do Diário."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (entry: DiaryEntryRow) => {
    setDeletingId(entry.id);
    try {
      await deleteDiaryEntry({
        userId,
        projectId,
        entryId: entry.id,
        photoPath: entry.photo_path,
      });
      setConfirmDeleteId(null);
      onNotify("Registro do Diário excluído com sucesso.");
      await onRefresh();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Erro ao excluir registro do Diário."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho da sub-aba */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Diário da Obra ({entries.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Registre atividades, materiais, clima, ocorrências e fotos privadas (até 5 MB).
            Gastos informados aqui são consolidados automaticamente em Gastos e Materiais, e
            registros do Diário nunca alteram o progresso das etapas.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
        >
          <Plus className="h-4 w-4" />
          Novo registro no Diário
        </button>
      </div>

      {/* Formulário de criação/edição */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm dark:border-emerald-900/60 dark:bg-slate-900 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {editingEntry ? "Editar registro do Diário" : "Novo registro no Diário da Obra"}
            </h3>
            <button
              type="button"
              onClick={() => {
                clearPhotoSelection();
                setFormOpen(false);
                setEditingEntry(null);
              }}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Fechar formulário"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="diary-date"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Data *
              </label>
              <input
                id="diary-date"
                type="date"
                required
                value={form.entry_date}
                onChange={(e) => setForm((p) => ({ ...p, entry_date: e.target.value }))}
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="diary-stage"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Etapa relacionada *
              </label>
              <StyledSelect
                id="diary-stage"
                value={form.stage_id ?? form.stage_label}
                onChange={(e) => handleStageSelect(e.target.value)}
              >
                {stages.length > 0
                  ? stages.map((st) => (
                      <option key={st.stageId} value={st.stageId}>
                        {st.sortOrder + 1}. {st.stageName}
                      </option>
                    ))
                  : STAGE_OPTIONS.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
              </StyledSelect>
            </div>

            <div>
              <label
                htmlFor="diary-weather"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Clima observado
              </label>
              <StyledSelect
                id="diary-weather"
                value={form.weather_observed}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    weather_observed: e.target.value as DiaryWeatherObserved,
                  }))
                }
              >
                {(Object.entries(DIARY_WEATHER_LABELS) as [DiaryWeatherObserved, string][]).map(
                  ([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  )
                )}
              </StyledSelect>
            </div>

            <div>
              <label
                htmlFor="diary-amount"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Valor total gasto neste registro
              </label>
              <CurrencyInput
                id="diary-amount"
                value={amountInput}
                onValueChange={setAmountInput}
                emptyOnZero
                placeholder="0,00 (vazio se sem gasto)"
              />
            </div>

            <div>
              <label
                htmlFor="diary-category"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Categoria da despesa
              </label>
              <StyledSelect
                id="diary-category"
                value={form.expense_category}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    expense_category: e.target.value as DiaryExpenseCategory,
                  }))
                }
              >
                {DIARY_EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div>
              <label
                htmlFor="diary-waste"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Desperdício percebido
              </label>
              <StyledSelect
                id="diary-waste"
                value={form.perceived_waste}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    perceived_waste: e.target.value as DiaryPerceivedWaste,
                  }))
                }
              >
                {(Object.entries(DIARY_WASTE_LABELS) as [DiaryPerceivedWaste, string][]).map(
                  ([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  )
                )}
              </StyledSelect>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="diary-activities"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Atividades realizadas *
              </label>
              <textarea
                id="diary-activities"
                rows={2}
                value={form.activities_summary}
                onChange={(e) =>
                  setForm((p) => ({ ...p, activities_summary: e.target.value }))
                }
                placeholder="Ex.: Levantamento de 6 fiadas de alvenaria da parede leste e preparo de vergas."
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="diary-materials"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Materiais utilizados ou comprados
              </label>
              <input
                id="diary-materials"
                type="text"
                value={form.materials_description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, materials_description: e.target.value }))
                }
                placeholder="Ex.: 12 sacos de cimento CP-II, 400 blocos cerâmicos, 2 m³ de areia"
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="diary-labor"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Mão de obra envolvida
              </label>
              <input
                id="diary-labor"
                type="text"
                value={form.labor_description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, labor_description: e.target.value }))
                }
                placeholder="Ex.: 1 pedreiro + 1 ajudante (diária)"
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="diary-problems"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Problemas ou ocorrências encontradas
              </label>
              <input
                id="diary-problems"
                type="text"
                value={form.problems_found}
                onChange={(e) =>
                  setForm((p) => ({ ...p, problems_found: e.target.value }))
                }
                placeholder="Ex.: Chuva no fim da tarde atrasou reboco; falta de lona para areia"
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="diary-notes"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Observações adicionais
              </label>
              <input
                id="diary-notes"
                type="text"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Anotações extras..."
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
            </div>

            {/* Upload de foto privada */}
            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="diary-photo"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Fotografia do registro (opcional · JPEG, PNG ou WebP até 5 MB)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  id="diary-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="block w-full max-w-sm text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-emerald-800 hover:file:bg-emerald-100 dark:text-slate-300 dark:file:bg-emerald-950/60 dark:file:text-emerald-300"
                />

                {photoFile && (
                  <button
                    type="button"
                    onClick={clearPhotoSelection}
                    className="cursor-pointer text-xs font-semibold text-slate-600 hover:text-red-600 dark:text-slate-400"
                  >
                    Remover arquivo selecionado
                  </button>
                )}

                {editingEntry?.photo_path && !photoFile && !removeExistingPhoto && (
                  <button
                    type="button"
                    onClick={() => setRemoveExistingPhoto(true)}
                    className="cursor-pointer text-xs font-semibold text-red-700 hover:underline dark:text-red-400"
                  >
                    Excluir foto atual deste registro
                  </button>
                )}

                {removeExistingPhoto && (
                  <span className="text-xs text-amber-700 dark:text-amber-300">
                    Foto atual será removida ao salvar.
                  </span>
                )}
              </div>

              {photoPreviewUrl && (
                <img
                  src={photoPreviewUrl}
                  alt="Pré-visualização da fotografia selecionada"
                  className="mt-3 h-36 w-56 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                />
              )}
            </div>
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
            >
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                clearPhotoSelection();
                setFormOpen(false);
                setEditingEntry(null);
              }}
              disabled={submitting}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : editingEntry ? (
                "Salvar alterações"
              ) : (
                "Salvar registro no Diário"
              )}
            </button>
          </div>
        </form>
      )}

      {/* Lista de registros */}
      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <BookOpen className="mx-auto h-8 w-8 text-emerald-700 dark:text-emerald-400" />
          <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Nenhum registro no Diário ainda
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-600 dark:text-slate-400">
            Comece registrando o andamento do dia, materiais comprados, clima observado e uma
            foto opcional da obra.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {entries.map((entry) => {
            const photoUrl = entry.photo_path ? signedUrls[entry.photo_path] ?? null : null;
            const hasProblem =
              entry.problems_found.trim().length > 0 &&
              entry.problems_found.trim().toLowerCase() !== "nenhum";

            return (
              <article
                key={entry.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <Calendar className="h-3 w-3" />
                        {entry.entry_date}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {entry.stage_label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <CloudRain className="h-3 w-3" />
                        {DIARY_WEATHER_LABELS[entry.weather_observed as DiaryWeatherObserved] ??
                          entry.weather_observed}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(entry)}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        aria-label="Editar registro"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId(confirmDeleteId === entry.id ? null : entry.id)
                        }
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                        aria-label="Excluir registro"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {entry.photo_path && (
                    <div className="overflow-hidden rounded-xl">
                      <SafeConstructionImage
                        src={photoUrl}
                        alt={`Foto do diário em ${entry.entry_date} - ${entry.stage_label}`}
                        className="h-48 w-full rounded-xl object-cover"
                        fallbackLabel="Foto privada indisponível no momento"
                        onRefreshUrl={() => createDiaryPhotoSignedUrl(entry.photo_path, 3600)}
                      />
                    </div>
                  )}

                  {!entry.photo_path && (
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Camera className="h-3.5 w-3.5" />
                      Sem foto anexada
                    </div>
                  )}

                  {entry.activities_summary && (
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {entry.activities_summary}
                    </p>
                  )}

                  <dl className="grid gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                    {entry.materials_description && (
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Materiais:{" "}
                        </span>
                        {entry.materials_description}
                      </div>
                    )}
                    {entry.labor_description && (
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Mão de obra:{" "}
                        </span>
                        {entry.labor_description}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-900 dark:text-slate-100">
                        <Wallet className="h-3.5 w-3.5 text-emerald-600" />
                        {Number(entry.amount_spent) > 0
                          ? `${formatBRL(Number(entry.amount_spent))} (${entry.expense_category})`
                          : "Sem gasto registrado"}
                      </span>
                      <span className="text-slate-500">
                        Desperdício:{" "}
                        <strong
                          className={
                            entry.perceived_waste === "alto"
                              ? "text-red-700 dark:text-red-400"
                              : entry.perceived_waste === "medio"
                              ? "text-amber-700 dark:text-amber-400"
                              : "text-slate-700 dark:text-slate-300"
                          }
                        >
                          {DIARY_WASTE_LABELS[entry.perceived_waste as DiaryPerceivedWaste] ??
                            entry.perceived_waste}
                        </strong>
                      </span>
                    </div>
                  </dl>

                  {hasProblem && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div>
                        <p className="font-semibold">Ocorrência registrada</p>
                        <p className="mt-0.5">{entry.problems_found}</p>
                      </div>
                    </div>
                  )}

                  {entry.notes && (
                    <p className="text-xs italic text-slate-500 dark:text-slate-400">
                      Obs.: {entry.notes}
                    </p>
                  )}
                </div>

                {confirmDeleteId === entry.id && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                    <span>
                      Excluir este registro{entry.photo_path ? " e sua fotografia" : ""}?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={deletingId === entry.id}
                        className="cursor-pointer rounded-lg border border-red-300 px-2.5 py-1 font-semibold hover:bg-red-100 dark:border-red-800"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(entry)}
                        disabled={deletingId === entry.id}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-red-700 px-2.5 py-1 font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                      >
                        {deletingId === entry.id && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        Confirmar exclusão
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
