import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  Circle,
  Droplets,
  FolderKanban,
  Leaf,
  ListChecks,
  Loader2,
  MapPin,
  PiggyBank,
  Plus,
  Wallet,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import {
  listDiaryEntries,
  type DiaryEntryRow,
} from "../repositories/diaryRepository";
import {
  listOpenProjectAlerts,
  listProjectExpenses,
  type ProjectAlertRow,
  type ProjectExpenseRow,
} from "../repositories/expensesRepository";
import {
  listProjectImprovements,
  type ProjectImprovementRow,
} from "../repositories/improvementsRepository";
import {
  listProjectStageSummaries,
  type StageSummaryItem,
} from "../repositories/stagesRepository";
import {
  TASK_PRIORITY_LABELS,
  listProjectTasks,
  updateProjectTaskStatus,
  type ProjectTaskRow,
  type TaskPriority,
} from "../repositories/tasksRepository";
import { buildConsolidatedImpactReport } from "../services/impactCalculator";
import { formatBRL, formatNumberBR, WORK_TYPE_LABELS } from "../utils/formatters";

const PROJECT_STATUS_META: Record<
  "em_andamento" | "pausada" | "concluida",
  { label: string; className: string }
> = {
  em_andamento: {
    label: "Em andamento",
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  pausada: {
    label: "Pausada",
    className: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  concluida: {
    label: "Concluída",
    className: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
  },
};

const PRIORITY_RANK: Record<string, number> = { alta: 0, media: 1, baixa: 2 };

export function HomePage() {
  const { user, profile, activeProject, projectsCount, refreshAccountState } = useAuth();

  const [stages, setStages] = useState<StageSummaryItem[]>([]);
  const [tasks, setTasks] = useState<ProjectTaskRow[]>([]);
  const [alerts, setAlerts] = useState<ProjectAlertRow[]>([]);
  const [expenses, setExpenses] = useState<ProjectExpenseRow[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntryRow[]>([]);
  const [improvements, setImprovements] = useState<ProjectImprovementRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!user || !activeProject) {
      setStages([]);
      setTasks([]);
      setAlerts([]);
      setExpenses([]);
      setDiaryEntries([]);
      setImprovements([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [stageRows, taskRows, alertRows, expRows, diaryRows, impRows] =
        await Promise.all([
          listProjectStageSummaries(activeProject.id, user.id),
          listProjectTasks(activeProject.id, user.id),
          listOpenProjectAlerts(activeProject.id, user.id),
          listProjectExpenses(activeProject.id, user.id),
          listDiaryEntries(activeProject.id, user.id),
          listProjectImprovements(activeProject.id, user.id),
        ]);
      setStages(stageRows);
      setTasks(taskRows);
      setAlerts(alertRows);
      setExpenses(expRows);
      setDiaryEntries(diaryRows);
      setImprovements(impRows);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar o painel inicial da obra."
      );
    } finally {
      setLoading(false);
    }
  }, [user, activeProject?.id]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleCompleteTask = async (task: ProjectTaskRow) => {
    if (!user || !activeProject) return;
    setCompletingTaskId(task.id);
    try {
      await updateProjectTaskStatus({
        userId: user.id,
        projectId: activeProject.id,
        taskId: task.id,
        status: "concluida",
      });
      await Promise.all([loadDashboard(), refreshAccountState()]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível concluir a atividade."
      );
    } finally {
      setCompletingTaskId(null);
    }
  };

  const nextTasks = useMemo(() => {
    return tasks
      .filter((t) => t.status === "pendente" || t.status === "em_andamento")
      .sort((a, b) => {
        const pDiff = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
        if (pDiff !== 0) return pDiff;
        if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date);
        if (a.due_date) return -1;
        if (b.due_date) return 1;
        return a.created_at.localeCompare(b.created_at);
      })
      .slice(0, 5);
  }, [tasks]);

  const derivedCurrentStage = useMemo(() => {
    const running = stages.find((s) => s.status === "em_andamento");
    if (running) return running.stageName;
    const nextPending = stages.find((s) => s.status === "nao_iniciada");
    if (nextPending) return nextPending.stageName;
    return activeProject?.currentStage ?? "Planejamento e Terreno";
  }, [stages, activeProject?.currentStage]);

  const impactReport = useMemo(() => {
    if (!activeProject) return null;
    return buildConsolidatedImpactReport({
      totalBudget: activeProject.totalBudget,
      expenses,
      stages,
      diaryEntries,
      improvements,
    });
  }, [activeProject, expenses, stages, diaryEntries, improvements]);

  if (!activeProject || !user) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">
            Olá, {profile?.full_name ?? "Usuário"}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Cadastre sua primeira obra para acompanhar etapas, orçamento e progresso real.
          </p>
        </div>

        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <Building2 className="mx-auto h-9 w-9 text-emerald-700 dark:text-emerald-400" />
          <h2 className="mt-3 font-display text-base font-semibold">
            Nenhuma obra ativa cadastrada
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Inicie o planejamento guiado em 4 passos para criar sua obra já com etapas,
            orçamento e atividades iniciais.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              to="/onboarding/planejamento"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" />
              Iniciar planejamento guiado
            </Link>
            <Link
              to="/app/obras"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Ir para Minhas Obras
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const statusMeta = PROJECT_STATUS_META[activeProject.status];
  const executedPct =
    activeProject.totalBudget > 0
      ? Math.round((activeProject.totalSpent / activeProject.totalBudget) * 1000) / 10
      : 0;
  const stageNameMap = new Map(stages.map((s) => [s.stageId, s.stageName]));

  return (
    <div className="space-y-6">
      {/* 1. Cabeçalho executivo da obra ativa + barra de progresso real ponderado */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
              >
                {statusMeta.label}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <MapPin className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                {activeProject.city}/{activeProject.stateUf} ·{" "}
                {WORK_TYPE_LABELS[activeProject.workType] ?? activeProject.workType} ·{" "}
                {activeProject.areaM2} m²
              </span>
            </div>

            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {activeProject.name}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Etapa atual: <strong className="text-slate-900 dark:text-slate-100">{derivedCurrentStage}</strong>
              {!activeProject.hasActivePlan && (
                <>
                  {" · "}
                  <Link
                    to="/app/planejamento"
                    className="font-semibold text-emerald-700 underline dark:text-emerald-400"
                  >
                    Ativar planejamento
                  </Link>
                </>
              )}
            </p>
          </div>

          <Link
            to="/app/obras"
            className="inline-flex min-h-9 shrink-0 items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FolderKanban className="h-3.5 w-3.5" />
            Minhas Obras ({projectsCount})
          </Link>
        </div>

        {/* Barra de progresso real ponderado */}
        <div className="mt-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Progresso geral real (média ponderada das etapas)
            </span>
            <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">
              {activeProject.realProgressPct}%
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{
                width: `${Math.min(100, Math.max(0, activeProject.realProgressPct))}%`,
              }}
            />
          </div>
        </div>
      </section>

      {/* 2. Resumo financeiro */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            <Wallet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            Resumo financeiro
          </h2>
          <Link
            to="/app/gastos"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            Abrir Gastos e Materiais
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <p className="text-xs text-slate-500 dark:text-slate-400">Orçamento planejado</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatBRL(activeProject.totalBudget)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total gasto real</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatBRL(activeProject.totalSpent)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">{executedPct}% executado</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <p className="text-xs text-slate-500 dark:text-slate-400">Saldo disponível</p>
            <p
              className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                activeProject.remainingBudget < 0
                  ? "text-red-700 dark:text-red-400"
                  : "text-emerald-700 dark:text-emerald-400"
              }`}
            >
              {formatBRL(activeProject.remainingBudget)}
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-40 items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-700 dark:text-emerald-400" />
            <span>Carregando atividades, alertas e impacto...</span>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* 3. Próximas 3 a 5 atividades */}
          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  <ListChecks className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  Próximas atividades ({activeProject.pendingTasksCount} em aberto)
                </h2>
                <Link
                  to="/app/acompanhamento?tab=etapas"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  Ver todas
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {nextTasks.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600" />
                  <p className="mt-2 font-semibold text-slate-700 dark:text-slate-300">
                    Nenhuma atividade pendente no momento
                  </p>
                  <p className="mt-1">
                    Adicione novas tarefas ou ative um plano para acompanhar o dia a dia.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                  {nextTasks.map((task) => {
                    const isBusy = completingTaskId === task.id;
                    const stageLabel = task.stage_id ? stageNameMap.get(task.stage_id) : null;
                    return (
                      <li
                        key={task.id}
                        className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleCompleteTask(task)}
                            aria-label={`Concluir tarefa ${task.title}`}
                            className="mt-0.5 cursor-pointer text-slate-400 transition hover:text-emerald-600 disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {task.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Prioridade{" "}
                              <strong>
                                {TASK_PRIORITY_LABELS[task.priority as TaskPriority] ??
                                  task.priority}
                              </strong>
                              {stageLabel ? ` · ${stageLabel}` : ""}
                              {task.due_date ? ` · Prazo ${task.due_date}` : ""}
                            </p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* 4. Alertas prioritários (somente alertas reais abertos em project_alerts) */}
          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  <Bell className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  Alertas prioritários ({alerts.length})
                </h2>
                <Link
                  to="/app/alertas"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  Ir para Alertas
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {alerts.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <Bell className="mx-auto h-7 w-7 text-slate-400" />
                  <p className="mt-2 font-semibold text-slate-700 dark:text-slate-300">
                    Nenhum alerta prioritário aberto
                  </p>
                  <p className="mt-1">
                    Quando houver alertas financeiros, operacionais ou meteorológicos reais
                    registrados para esta obra, eles aparecerão aqui ordenados por gravidade.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {alerts.slice(0, 4).map((al) => (
                    <li
                      key={al.id}
                      className={`rounded-xl border p-3 text-xs ${
                        al.severity === "alta"
                          ? "border-red-200 bg-red-50/70 text-red-950 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
                          : al.severity === "media"
                          ? "border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                          : "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <div>
                          <p className="font-semibold">{al.title}</p>
                          <p className="mt-0.5 opacity-85">{al.explanation}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      )}

      {/* 5. Resumo de Economia e Impacto (Real vs Estimado) */}
      {!loading && impactReport && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
              <Leaf className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              Resumo de Economia e Impacto
            </h2>
            <Link
              to="/app/impacto"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Ver painel completo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {impactReport.real.recordedSavingsCount === 0 &&
          impactReport.estimated.activeCount === 0 ? (
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              Ainda não há melhorias sustentáveis adotadas ou economias registradas. Acesse{" "}
              <Link
                to="/app/acompanhamento?tab=recomendacoes"
                className="font-semibold text-emerald-700 underline dark:text-emerald-400"
              >
                Recomendações Contextuais
              </Link>{" "}
              para adotar soluções práticas e acompanhar economia real e estimativas de impacto.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <PiggyBank className="h-3.5 w-3.5" />
                  Economia real registrada
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                  {formatBRL(impactReport.real.recordedSavingsTotal)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="text-[11px] text-slate-500">Economia potencial (est.)</p>
                <p className="mt-1 font-mono text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  {formatBRL(impactReport.estimated.estimatedSavingsTotal)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {impactReport.estimated.activeCount} melhoria(s) ativa(s)
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Droplets className="h-3.5 w-3.5 text-sky-600" />
                  Água economizada (est.)
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                  {formatNumberBR(impactReport.estimated.waterSavedLitersTotal)} L
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Leaf className="h-3.5 w-3.5 text-emerald-600" />
                  CO₂ evitado (est.)
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                  {formatNumberBR(impactReport.estimated.co2AvoidedKgTotal)} kg
                </p>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
