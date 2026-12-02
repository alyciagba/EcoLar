import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Cpu,
  History,
  Layers,
  ListChecks,
  Loader2,
  PiggyBank,
  Plus,
  RefreshCw,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { getProjectById, type ProjectRow } from "../repositories/projectsRepository";
import {
  listProjectPlansWithProposals,
  listProjectStagesAndTasks,
  parseProposalRow,
  type ActivatePlanningResult,
  type PlanVersionWithProposals,
  type ProjectStageRow,
  type ProjectTaskRow,
} from "../repositories/planningRepository";
import { APPROACH_META, type ApproachKey } from "../services/planningService";
import { GuidedPlanningWizard } from "../components/planning/GuidedPlanningWizard";
import { formatBRL, WORK_TYPE_LABELS } from "../utils/formatters";

const STAGE_STATUS_LABELS: Record<string, { label: string; className: string }> = {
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

function formatDateTimeBR(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function PlanningPage() {
  const { user, activeProject } = useAuth();

  const [projectRow, setProjectRow] = useState<ProjectRow | null>(null);
  const [planVersions, setPlanVersions] = useState<PlanVersionWithProposals[]>([]);
  const [stages, setStages] = useState<ProjectStageRow[]>([]);
  const [tasks, setTasks] = useState<ProjectTaskRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isReplanning, setIsReplanning] = useState(false);
  const [showAllVersionProposals, setShowAllVersionProposals] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const loadPlanningData = useCallback(async () => {
    if (!user || !activeProject) {
      setProjectRow(null);
      setPlanVersions([]);
      setStages([]);
      setTasks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [proj, plans, stagesAndTasks] = await Promise.all([
        getProjectById(user.id, activeProject.id),
        listProjectPlansWithProposals(activeProject.id, user.id),
        listProjectStagesAndTasks(activeProject.id, user.id),
      ]);
      setProjectRow(proj);
      setPlanVersions(plans);
      setStages(stagesAndTasks.stages);
      setTasks(stagesAndTasks.tasks);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar o planejamento da obra ativa."
      );
    } finally {
      setLoading(false);
    }
  }, [user, activeProject]);

  useEffect(() => {
    setIsReplanning(false);
    setSuccessBanner(null);
    void loadPlanningData();
  }, [loadPlanningData]);

  const handleWizardActivated = async (result: ActivatePlanningResult) => {
    setIsReplanning(false);
    setSuccessBanner(
      result.isReplan
        ? `Replanejamento concluído! Versão v${result.versionNumber} ativada com ${result.stagesCount} etapas (gastos, diário e progresso preservados).`
        : `Planejamento inicial v${result.versionNumber} ativado com ${result.stagesCount} etapas e ${result.createdTasksCount} atividades iniciais.`
    );
    await loadPlanningData();
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (!activeProject) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <ClipboardList className="mx-auto h-9 w-9 text-emerald-700 dark:text-emerald-400" />
          <h1 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Nenhuma obra ativa para planejar
          </h1>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Inicie o planejamento guiado para criar sua primeira obra já com 3 propostas
            comparativas, etapas e atividades iniciais.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              to="/onboarding/planejamento"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" />
              Iniciar planejamento guiado
            </Link>
            <Link
              to="/app/obras"
              className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Ir para Minhas Obras
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-700 dark:text-emerald-400" />
          <span>Carregando planejamento da obra...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
        <p className="font-semibold">Erro ao carregar planejamento</p>
        <p className="mt-1 text-xs">{error}</p>
        <button
          type="button"
          onClick={() => void loadPlanningData()}
          className="mt-4 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const activeVersion =
    planVersions.find((v) => v.plan.is_active) ?? planVersions[0] ?? null;

  const lastSnapshot =
    activeVersion?.plan.questionnaire_snapshot &&
    typeof activeVersion.plan.questionnaire_snapshot === "object" &&
    !Array.isArray(activeVersion.plan.questionnaire_snapshot)
      ? (activeVersion.plan.questionnaire_snapshot as Record<string, unknown>)
      : null;

  // Caso a obra ativa ainda não tenha plano OU o usuário clicou em Replanejar
  if (!activeVersion || isReplanning) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              {activeVersion ? "Replanejamento da Obra Ativa" : "Primeiro Planejamento da Obra"}
            </p>
            <h1 className="mt-0.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {projectRow?.name ?? activeProject.name}
            </h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {activeVersion
                ? `Revisando a versão v${activeVersion.plan.version_number} para gerar v${activeVersion.plan.version_number + 1} com 3 novas propostas.`
                : "Preencha ou revise os 4 passos abaixo para gerar 3 propostas personalizadas e ativar o plano desta obra."}
            </p>
          </div>
        </div>

        <GuidedPlanningWizard
          mode={activeVersion ? "replan" : "project_initial"}
          initialProject={projectRow}
          lastQuestionnaireSnapshot={lastSnapshot}
          onCancel={activeVersion ? () => setIsReplanning(false) : undefined}
          onActivated={handleWizardActivated}
        />
      </div>
    );
  }

  const selectedProposal = activeVersion.selectedProposal;
  const parsedSelected = selectedProposal ? parseProposalRow(selectedProposal) : null;
  const selectedMeta = selectedProposal
    ? APPROACH_META[(selectedProposal.approach_key as ApproachKey) || "equilibrada"]
    : null;
  const planOriginTasksCount = tasks.filter((t) => t.origin === "plan").length;

  return (
    <div className="space-y-6">
      {/* Cabeçalho principal */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              Versão v{activeVersion.plan.version_number} · Ativo
            </span>
            {selectedMeta && (
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${selectedMeta.accentClass}`}
              >
                Proposta {selectedMeta.badge}
              </span>
            )}
            {selectedProposal && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {selectedProposal.generated_by === "hybrid_ai" ? (
                  <>
                    <Sparkles className="h-3 w-3 text-emerald-600" />
                    IA Híbrida
                  </>
                ) : (
                  <>
                    <Cpu className="h-3 w-3 text-amber-600" />
                    Determinístico
                  </>
                )}
              </span>
            )}
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Planejamento — {projectRow?.name ?? activeProject.name}
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {WORK_TYPE_LABELS[activeProject.workType]} · {activeProject.city}/
            {activeProject.stateUf} · {activeProject.areaM2} m² · Atualizado em{" "}
            {formatDateTimeBR(activeVersion.plan.updated_at)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSuccessBanner(null);
            setIsReplanning(true);
            if (typeof window !== "undefined") {
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
          className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
        >
          <RefreshCw className="h-4 w-4" />
          Replanejar obra
        </button>
      </div>

      {successBanner && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successBanner}</span>
        </div>
      )}

      {/* Resumo da proposta ativa */}
      {selectedProposal && parsedSelected && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                {selectedProposal.title}
              </h2>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {selectedProposal.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllVersionProposals((prev) => !prev)}
              className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {showAllVersionProposals ? "Ocultar as 3 propostas" : "Ver as 3 propostas desta versão"}
              {showAllVersionProposals ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Wallet className="h-3.5 w-3.5" />
                Faixa de custo estimado
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                {formatBRL(selectedProposal.estimated_cost_min)} –{" "}
                {formatBRL(selectedProposal.estimated_cost_max)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <CalendarClock className="h-3.5 w-3.5" />
                Duração estimada
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                {selectedProposal.estimated_duration_weeks} semanas
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <PiggyBank className="h-3.5 w-3.5 text-emerald-600" />
                Economia potencial estimada
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">
                {formatBRL(selectedProposal.estimated_savings)}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Alinhamento ao objetivo
                </p>
                <p className="mt-1 leading-relaxed">{selectedProposal.goal_alignment}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Vantagens principais
                </h3>
                <ul className="mt-1.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {parsedSelected.pros.map((pro, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{pro}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Limitações e pontos de atenção
                </h3>
                <ul className="mt-1.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {parsedSelected.limitations.map((lim, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{lim}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Premissas técnicas explícitas
                </h3>
                <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {parsedSelected.assumptions.map((item, idx) => (
                    <li key={idx}>• {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {showAllVersionProposals && (
            <div className="mt-6 grid gap-3 border-t border-slate-200 pt-5 dark:border-slate-800 md:grid-cols-3">
              {activeVersion.proposals.map((prop) => {
                const meta =
                  APPROACH_META[(prop.approach_key as ApproachKey) || "equilibrada"];
                return (
                  <div
                    key={prop.id}
                    className={`rounded-xl border p-4 text-xs ${
                      prop.is_selected
                        ? "border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20"
                        : "border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.accentClass}`}
                      >
                        {meta.badge}
                      </span>
                      {prop.is_selected && (
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Ativa
                        </span>
                      )}
                    </div>
                    <p className="mt-2 font-semibold text-slate-900 dark:text-slate-100">
                      {prop.title}
                    </p>
                    <p className="mt-1 font-mono text-slate-700 dark:text-slate-300">
                      {formatBRL(prop.estimated_cost_min)} – {formatBRL(prop.estimated_cost_max)}
                    </p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                      {prop.estimated_duration_weeks} semanas · economia est.{" "}
                      {formatBRL(prop.estimated_savings)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Etapas da obra e atividades geradas */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              <Layers className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              Etapas planejadas e progresso atual ({stages.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Pesos e orçamento planejado refletem a versão ativa; o avanço percentual das etapas
              já executadas permanece preservado em replanejamentos.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <ListChecks className="h-3.5 w-3.5 text-emerald-600" />
            {planOriginTasksCount} atividade(s) inicial(is) do plano
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {stages.map((stage) => {
            const stMeta =
              STAGE_STATUS_LABELS[stage.status] ?? STAGE_STATUS_LABELS.nao_iniciada;
            return (
              <div
                key={stage.id}
                className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {stage.sort_order + 1}. {stage.name}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                      Peso {Number(stage.weight_pct)}% · Previsto{" "}
                      {formatBRL(Number(stage.planned_amount))}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${stMeta.className}`}
                  >
                    {stMeta.label}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, Number(stage.progress_pct)))}%` }}
                    />
                  </div>
                  <span className="w-10 text-right font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {Number(stage.progress_pct)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Histórico de versões do planejamento */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
          <History className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          Histórico de versões do planejamento ({planVersions.length})
        </h2>
        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
          Todas as versões ficam registradas para auditoria e comparação entre decisões.
        </p>

        <div className="mt-4 space-y-2.5">
          {planVersions.map(({ plan, selectedProposal: versionSelected, proposals }) => {
            const isOpen = expandedHistoryId === plan.id;
            const statusBadge =
              plan.status === "active"
                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                : plan.status === "superseded"
                ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300";

            const statusLabel =
              plan.status === "active"
                ? "Ativo"
                : plan.status === "superseded"
                ? "Substituído"
                : plan.status;

            return (
              <div
                key={plan.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800"
              >
                <button
                  type="button"
                  onClick={() => setExpandedHistoryId(isOpen ? null : plan.id)}
                  className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-left"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                      v{plan.version_number}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge}`}>
                      {statusLabel}
                    </span>
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {versionSelected?.title ?? "Sem proposta selecionada"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span>{formatDateTimeBR(plan.created_at)}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-200 px-4 py-3 text-xs dark:border-slate-800">
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {proposals.map((p) => (
                        <div
                          key={p.id}
                          className={`rounded-lg border p-3 ${
                            p.is_selected
                              ? "border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20"
                              : "border-slate-200 dark:border-slate-800"
                          }`}
                        >
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {p.title} {p.is_selected ? "(Escolhida)" : ""}
                          </p>
                          <p className="mt-1 font-mono text-slate-600 dark:text-slate-400">
                            {formatBRL(p.estimated_cost_min)} – {formatBRL(p.estimated_cost_max)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {p.estimated_duration_weeks} semanas ·{" "}
                            {p.generated_by === "hybrid_ai" ? "IA Híbrida" : "Determinístico"}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
