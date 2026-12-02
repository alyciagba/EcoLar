import { type FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  CheckCircle2,
  Circle,
  Layers,
  ListChecks,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import {
  updateStageProgress,
  type StageSummaryItem,
} from "../../repositories/stagesRepository";
import {
  TASK_CATEGORY_LABELS,
  TASK_ORIGIN_LABELS,
  TASK_PRIORITY_LABELS,
  createProjectTask,
  deleteProjectTask,
  updateProjectTaskStatus,
  type ProjectTaskRow,
  type TaskCategory,
  type TaskOrigin,
  type TaskPriority,
} from "../../repositories/tasksRepository";
import { formatBRL } from "../../utils/formatters";
import {
  isZeroLikeInput,
  parseIntegerInput,
  sanitizeIntegerInput,
} from "../../utils/numericInput";
import { StyledSelect } from "../common/StyledSelect";

interface StagesAndTasksTabProps {
  userId: string;
  projectId: string;
  realProgressPct: number;
  stages: StageSummaryItem[];
  tasks: ProjectTaskRow[];
  onRefresh: () => Promise<void>;
  onNotify: (message: string) => void;
}

const STAGE_STATUS_META: Record<
  StageSummaryItem["status"],
  { label: string; className: string }
> = {
  nao_iniciada: {
    label: "Não iniciada",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  em_andamento: {
    label: "Em andamento",
    className: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
  },
  concluida: {
    label: "Concluída",
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
};

export function StagesAndTasksTab({
  userId,
  projectId,
  realProgressPct,
  stages,
  tasks,
  onRefresh,
  onNotify,
}: StagesAndTasksTabProps) {
  const [draftProgress, setDraftProgress] = useState<Record<string, string>>({});
  const [savingStageId, setSavingStageId] = useState<string | null>(null);
  const [stageError, setStageError] = useState<string | null>(null);

  const [taskFilter, setTaskFilter] = useState<"todas" | "pendentes" | "concluidas">(
    "pendentes"
  );
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskStageId, setTaskStageId] = useState<string>("");
  const [taskCategory, setTaskCategory] = useState<TaskCategory>("execucao");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("media");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const s of stages) {
      initial[s.stageId] = String(s.progressPct);
    }
    setDraftProgress(initial);
  }, [stages]);

  const handleSaveStage = async (stageId: string, pct: number) => {
    setStageError(null);
    setSavingStageId(stageId);
    try {
      await updateStageProgress({
        userId,
        projectId,
        stageId,
        progressPct: pct,
      });
      onNotify(`Progresso da etapa atualizado para ${Math.round(pct)}%.`);
      await onRefresh();
    } catch (err) {
      setStageError(
        err instanceof Error ? err.message : "Não foi possível atualizar a etapa."
      );
    } finally {
      setSavingStageId(null);
    }
  };

  const handleCreateTask = async (e: FormEvent) => {
    e.preventDefault();
    setTaskError(null);
    if (taskTitle.trim().length < 3) {
      setTaskError("Informe um título com pelo menos 3 caracteres.");
      return;
    }

    setCreatingTask(true);
    try {
      await createProjectTask({
        userId,
        projectId,
        input: {
          title: taskTitle,
          description: taskDescription,
          stage_id: taskStageId || null,
          category: taskCategory,
          priority: taskPriority,
          origin: "user",
          due_date: taskDueDate || null,
        },
      });
      setTaskTitle("");
      setTaskDescription("");
      setTaskDueDate("");
      setShowTaskForm(false);
      onNotify("Tarefa manual adicionada à obra.");
      await onRefresh();
    } catch (err) {
      setTaskError(
        err instanceof Error ? err.message : "Não foi possível criar a tarefa."
      );
    } finally {
      setCreatingTask(false);
    }
  };

  const handleToggleTask = async (task: ProjectTaskRow) => {
    setBusyTaskId(task.id);
    try {
      const nextStatus = task.status === "concluida" ? "pendente" : "concluida";
      await updateProjectTaskStatus({
        userId,
        projectId,
        taskId: task.id,
        status: nextStatus,
      });
      await onRefresh();
    } catch (err) {
      setTaskError(
        err instanceof Error ? err.message : "Não foi possível atualizar a tarefa."
      );
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setBusyTaskId(taskId);
    try {
      await deleteProjectTask({ userId, projectId, taskId });
      onNotify("Tarefa removida.");
      await onRefresh();
    } catch (err) {
      setTaskError(
        err instanceof Error ? err.message : "Não foi possível excluir a tarefa."
      );
    } finally {
      setBusyTaskId(null);
    }
  };

  const stageNameMap = new Map(stages.map((s) => [s.stageId, s.stageName]));
  const completedStagesCount = stages.filter((s) => s.status === "concluida").length;

  const filteredTasks = tasks.filter((t) => {
    if (taskFilter === "pendentes") return t.status !== "concluida";
    if (taskFilter === "concluidas") return t.status === "concluida";
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Resumo do progresso ponderado */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              <Layers className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              Etapas & Progresso Real da Obra
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              O progresso geral é calculado automaticamente pela média ponderada do avanço
              manual que você informar em cada etapa ({completedStagesCount}/{stages.length}{" "}
              etapa(s) concluída(s)).
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Progresso ponderado
            </p>
            <p className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {Math.round(realProgressPct)}%
            </p>
          </div>
        </div>

        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all"
            style={{ width: `${Math.min(100, Math.max(0, realProgressPct))}%` }}
          />
        </div>
      </section>

      {stageError && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          {stageError}
        </p>
      )}

      {/* Lista de etapas */}
      {stages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <Layers className="mx-auto h-8 w-8 text-emerald-700 dark:text-emerald-400" />
          <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Nenhuma etapa planejada nesta obra
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-600 dark:text-slate-400">
            Ative uma proposta na aba Planejamento para gerar automaticamente as etapas, pesos e
            orçamento previsto.
          </p>
          <Link
            to="/app/planejamento"
            className="mt-4 inline-flex min-h-9 items-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Ir para Planejamento
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {stages.map((stage) => {
            const rawDraft = draftProgress[stage.stageId] ?? String(stage.progressPct);
            const rawParsed = parseIntegerInput(rawDraft);
            const parsedNum =
              rawParsed === null ? null : Math.max(0, Math.min(100, rawParsed));
            const sliderVal = parsedNum ?? 0;
            const dirty = parsedNum !== null && parsedNum !== stage.progressPct;
            const statusMeta = STAGE_STATUS_META[stage.status];
            const isSaving = savingStageId === stage.stageId;
            const overBudget =
              stage.plannedAmount > 0 && stage.spentAmount > stage.plannedAmount;

            return (
              <article
                key={stage.stageId}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {stage.sortOrder + 1}. {stage.stageName}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Peso no progresso geral:{" "}
                      <strong className="font-mono text-slate-700 dark:text-slate-300">
                        {stage.weightPct}%
                      </strong>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>

                {/* Previsto vs Gasto */}
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/50">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Previsto</span>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatBRL(stage.plannedAmount)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Gasto relacionado</span>
                    <p
                      className={`font-mono font-semibold ${
                        overBudget
                          ? "text-red-700 dark:text-red-400"
                          : "text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {formatBRL(stage.spentAmount)}
                    </p>
                  </div>
                </div>

                {/* Controle manual de progresso (0 a 100%) */}
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor={`stage-range-${stage.stageId}`}
                      className="font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Progresso desta etapa
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        value={rawDraft}
                        onFocus={() => {
                          if (isZeroLikeInput(rawDraft)) {
                            setDraftProgress((prev) => ({ ...prev, [stage.stageId]: "" }));
                          }
                        }}
                        onBlur={() => {
                          const parsed = parseIntegerInput(rawDraft);
                          const normalized =
                            parsed === null
                              ? String(stage.progressPct)
                              : String(Math.max(0, Math.min(100, parsed)));
                          setDraftProgress((prev) => ({
                            ...prev,
                            [stage.stageId]: normalized,
                          }));
                        }}
                        onChange={(e) => {
                          const clean = sanitizeIntegerInput(e.target.value);
                          setDraftProgress((prev) => ({ ...prev, [stage.stageId]: clean }));
                        }}
                        aria-label={`Percentual da etapa ${stage.stageName}`}
                        className="w-16 rounded-lg border border-slate-300/90 bg-white px-2 py-1 text-right font-mono text-base font-bold tabular-nums text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-xs"
                      />
                      <span className="font-mono text-xs font-semibold text-slate-500">%</span>
                    </div>
                  </div>

                  <input
                    id={`stage-range-${stage.stageId}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={sliderVal}
                    onChange={(e) =>
                      setDraftProgress((prev) => ({
                        ...prev,
                        [stage.stageId]: e.target.value,
                      }))
                    }
                    className="h-2 w-full cursor-pointer accent-emerald-600"
                  />

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {stage.progressPct < 100 && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleSaveStage(stage.stageId, 100)}
                        className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Concluir (100%)
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!dirty || isSaving || parsedNum === null}
                      onClick={() =>
                        parsedNum !== null && void handleSaveStage(stage.stageId, parsedNum)
                      }
                      className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    >
                      {isSaving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      Salvar progresso
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Gestão de tarefas da obra */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              <ListChecks className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              Atividades e Tarefas da Obra ({tasks.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Acompanhe tarefas geradas pelo plano, criadas pelo Assistente Contextual ou
              adicionadas manualmente.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setTaskError(null);
              setShowTaskForm((prev) => !prev);
            }}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            Nova tarefa manual
          </button>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["pendentes", `Em aberto (${tasks.filter((t) => t.status !== "concluida").length})`],
              ["concluidas", `Concluídas (${tasks.filter((t) => t.status === "concluida").length})`],
              ["todas", `Todas (${tasks.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTaskFilter(key)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                taskFilter === key
                  ? "border-emerald-600 bg-emerald-700 text-white dark:bg-emerald-600"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Formulário nova tarefa */}
        {showTaskForm && (
          <form
            onSubmit={(e) => void handleCreateTask(e)}
            className="grid gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20 sm:grid-cols-2"
          >
            <div className="sm:col-span-2">
              <label
                htmlFor="task-title"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Título da tarefa *
              </label>
              <input
                id="task-title"
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Ex.: Cotar telhas claras em 3 depósitos da região"
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="task-stage"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Etapa vinculada (opcional)
              </label>
              <StyledSelect
                id="task-stage"
                value={taskStageId}
                onChange={(e) => setTaskStageId(e.target.value)}
                className="py-2 text-base md:text-xs"
              >
                <option value="">Geral da obra</option>
                {stages.map((s) => (
                  <option key={s.stageId} value={s.stageId}>
                    {s.stageName}
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="task-category"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Categoria
                </label>
                <StyledSelect
                  id="task-category"
                  value={taskCategory}
                  onChange={(e) => setTaskCategory(e.target.value as TaskCategory)}
                  className="py-2 text-base md:text-xs"
                >
                  {(Object.entries(TASK_CATEGORY_LABELS) as [TaskCategory, string][]).map(
                    ([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    )
                  )}
                </StyledSelect>
              </div>
              <div>
                <label
                  htmlFor="task-priority"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Prioridade
                </label>
                <StyledSelect
                  id="task-priority"
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className="py-2 text-base md:text-xs"
                >
                  {(Object.entries(TASK_PRIORITY_LABELS) as [TaskPriority, string][]).map(
                    ([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    )
                  )}
                </StyledSelect>
              </div>
            </div>

            <div>
              <label
                htmlFor="task-due"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Prazo (opcional)
              </label>
              <input
                id="task-due"
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-xs"
              />
            </div>

            <div>
              <label
                htmlFor="task-desc"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Descrição (opcional)
              </label>
              <input
                id="task-desc"
                type="text"
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                placeholder="Detalhes práticos da atividade..."
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setShowTaskForm(false)}
                className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creatingTask}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {creatingTask && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Adicionar tarefa
              </button>
            </div>
          </form>
        )}

        {taskError && (
          <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
            {taskError}
          </p>
        )}

        {/* Lista */}
        {filteredTasks.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Nenhuma tarefa neste filtro.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredTasks.map((task) => {
              const isDone = task.status === "concluida";
              const isBusy = busyTaskId === task.id;
              const stageName = task.stage_id ? stageNameMap.get(task.stage_id) : null;

              return (
                <li
                  key={task.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleTask(task)}
                      aria-label={isDone ? "Reabrir tarefa" : "Concluir tarefa"}
                      className="mt-0.5 cursor-pointer text-emerald-700 transition hover:scale-105 disabled:opacity-50 dark:text-emerald-400"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-400 hover:text-emerald-600" />
                      )}
                    </button>

                    <div className="space-y-1">
                      <p
                        className={`text-sm font-semibold ${
                          isDone
                            ? "text-slate-400 line-through dark:text-slate-500"
                            : "text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {task.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          Origem: {TASK_ORIGIN_LABELS[task.origin as TaskOrigin] ?? task.origin}
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                          {TASK_CATEGORY_LABELS[task.category as TaskCategory] ?? task.category}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          Prioridade:{" "}
                          {TASK_PRIORITY_LABELS[task.priority as TaskPriority] ?? task.priority}
                        </span>
                        {stageName && (
                          <span className="text-slate-500 dark:text-slate-400">
                            · {stageName}
                          </span>
                        )}
                        {task.due_date && (
                          <span className="font-mono text-slate-500 dark:text-slate-400">
                            · Prazo {task.due_date}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDeleteTask(task.id)}
                    aria-label="Excluir tarefa"
                    className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
