import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Droplets,
  Info,
  Leaf,
  Loader2,
  PiggyBank,
  Plus,
  Recycle,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import {
  listDiaryEntries,
  type DiaryEntryRow,
} from "../repositories/diaryRepository";
import {
  listProjectExpenses,
  type ProjectExpenseRow,
} from "../repositories/expensesRepository";
import {
  IMPROVEMENT_STATUS_LABELS,
  listProjectImprovements,
  type ImprovementStatus,
  type ProjectImprovementRow,
} from "../repositories/improvementsRepository";
import {
  listProjectStageSummaries,
  type StageSummaryItem,
} from "../repositories/stagesRepository";
import { buildConsolidatedImpactReport } from "../services/impactCalculator";
import { formatBRL, formatNumberBR } from "../utils/formatters";

export function ImpactPage() {
  const { user, activeProject } = useAuth();

  const [expenses, setExpenses] = useState<ProjectExpenseRow[]>([]);
  const [stages, setStages] = useState<StageSummaryItem[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntryRow[]>([]);
  const [improvements, setImprovements] = useState<ProjectImprovementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadImpactData = useCallback(async () => {
    if (!user || !activeProject) {
      setExpenses([]);
      setStages([]);
      setDiaryEntries([]);
      setImprovements([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [expRows, stageRows, diaryRows, impRows] = await Promise.all([
        listProjectExpenses(activeProject.id, user.id),
        listProjectStageSummaries(activeProject.id, user.id),
        listDiaryEntries(activeProject.id, user.id),
        listProjectImprovements(activeProject.id, user.id),
      ]);
      setExpenses(expRows);
      setStages(stageRows);
      setDiaryEntries(diaryRows);
      setImprovements(impRows);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar o relatório de economia e impacto."
      );
    } finally {
      setLoading(false);
    }
  }, [user, activeProject?.id]);

  useEffect(() => {
    void loadImpactData();
  }, [loadImpactData]);

  const report = useMemo(() => {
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
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
        <Leaf className="mx-auto h-9 w-9 text-emerald-700 dark:text-emerald-400" />
        <h1 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          Nenhuma obra ativa selecionada
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Selecione ou crie uma obra ativa para acompanhar separadamente seus dados reais
          registrados e as estimativas das melhorias sustentáveis adotadas.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            to="/onboarding/planejamento"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600"
          >
            <Plus className="h-4 w-4" />
            Iniciar planejamento guiado
          </Link>
          <Link
            to="/app/obras"
            className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
          >
            Ir para Minhas Obras
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
          Economia e Impacto · Transparência entre Real e Estimado
        </p>
        <h1 className="mt-0.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          {activeProject.name}
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Aqui separamos rigorosamente o que foi registrado de fato na sua obra (Bloco 1) do
          que é estimativa técnica das melhorias sustentáveis adotadas ou implementadas (Bloco
          2).
        </p>
      </header>

      {loading ? (
        <div className="flex min-h-52 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-700 dark:text-emerald-400" />
            <span>Consolidando indicadores reais e estimativas...</span>
          </div>
        </div>
      ) : error || !report ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <p className="font-semibold">Erro ao carregar Economia e Impacto</p>
          <p className="mt-1 text-xs">{error}</p>
          <button
            type="button"
            onClick={() => void loadImpactData()}
            className="mt-4 inline-flex min-h-9 cursor-pointer items-center rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <>
          {/* BLOCO 1 — DADOS REAIS REGISTRADOS */}
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Bloco 1 · Dados Reais Registrados
                </span>
                <h2 className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  O que já foi efetivamente registrado na obra
                </h2>
              </div>
              <Link
                to="/app/gastos"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Ver Gastos e Materiais
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Cards principais reais */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Wallet className="h-3.5 w-3.5" />
                  Total gasto real
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {formatBRL(report.real.totalSpent)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {report.real.manualExpensesCount} manual(is) · {report.real.diaryExpensesCount}{" "}
                  do Diário ({report.real.executedPct}% do orçamento)
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="text-xs text-slate-500 dark:text-slate-400">Saldo disponível real</p>
                <p
                  className={`mt-1 font-mono text-2xl font-bold ${
                    report.real.remainingBudget < 0
                      ? "text-red-700 dark:text-red-400"
                      : "text-emerald-700 dark:text-emerald-400"
                  }`}
                >
                  {formatBRL(report.real.remainingBudget)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Sobre orçamento planejado de {formatBRL(report.real.totalBudget)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <PiggyBank className="h-3.5 w-3.5 text-emerald-600" />
                  Economia efetivamente registrada
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                  {formatBRL(report.real.recordedSavingsTotal)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {report.real.recordedSavingsCount > 0
                    ? `Informada em ${report.real.recordedSavingsCount} melhoria(s) implementada(s)`
                    : "Nenhuma economia real informada ainda"}
                </p>
              </div>
            </div>

            {/* Variação financeira por etapa + Desperdício real no Diário */}
            <div className="grid gap-5 lg:grid-cols-2">
              {/* Variação por etapa */}
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Variação financeira por etapa (Previsto − Realizado)
                </h3>
                {report.real.stageVariances.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Ainda não há etapas planejadas. Ative um plano em{" "}
                    <Link
                      to="/app/planejamento"
                      className="font-semibold text-emerald-700 underline dark:text-emerald-400"
                    >
                      Planejamento
                    </Link>{" "}
                    para acompanhar a variação financeira por etapa.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {report.real.stageVariances.map((st) => (
                      <div
                        key={st.stageId}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/50"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800 dark:text-slate-200">
                            {st.stageName}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            Prev. {formatBRL(st.plannedAmount)} · Real {formatBRL(st.spentAmount)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 font-mono text-xs font-bold ${
                            st.varianceAmount < 0
                              ? "text-red-700 dark:text-red-400"
                              : "text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          {st.varianceAmount >= 0 ? "+" : ""}
                          {formatBRL(st.varianceAmount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Desperdício percebido real */}
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Desperdício real observado no Diário e em Gastos
                </h3>
                {report.real.wasteSummary.totalDiaryEntries === 0 &&
                report.real.wasteSummary.highWasteExpensesCount === 0 ? (
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Ainda não há registros de desperdício no Diário nem gastos com risco de
                    desperdício. Registre entradas em{" "}
                    <Link
                      to="/app/acompanhamento?tab=diario"
                      className="font-semibold text-emerald-700 underline dark:text-emerald-400"
                    >
                      Diário da Obra
                    </Link>{" "}
                    para acompanhar perdas reais.
                  </p>
                ) : (
                  <div className="mt-3 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {[
                        { label: "Nenhum", value: report.real.wasteSummary.byLevel.nenhum, tone: "text-emerald-700 dark:text-emerald-400" },
                        { label: "Baixo", value: report.real.wasteSummary.byLevel.baixo, tone: "text-slate-700 dark:text-slate-300" },
                        { label: "Médio", value: report.real.wasteSummary.byLevel.medio, tone: "text-amber-700 dark:text-amber-400" },
                        { label: "Alto", value: report.real.wasteSummary.byLevel.alto, tone: "text-red-700 dark:text-red-400" },
                      ].map((lvl) => (
                        <div
                          key={lvl.label}
                          className="rounded-lg bg-slate-50 p-2.5 text-center dark:bg-slate-800/50"
                        >
                          <p className="text-[11px] text-slate-500">{lvl.label}</p>
                          <p className={`mt-0.5 font-mono text-lg font-bold ${lvl.tone}`}>
                            {lvl.value}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div>
                        <p className="font-semibold">
                          Gastos sinalizados com alto risco de desperdício:{" "}
                          <span className="font-mono">
                            {report.real.wasteSummary.highWasteExpensesCount}
                          </span>
                        </p>
                        <p className="mt-0.5 font-mono text-[11px]">
                          Valor exposto: {formatBRL(report.real.wasteSummary.highWasteExpensesTotal)}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* BLOCO 2 — ESTIMATIVAS DE MELHORIAS ADOTADAS E IMPLEMENTADAS */}
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                  <Leaf className="h-3.5 w-3.5" />
                  Bloco 2 · Estimativas Técnicas (Melhorias Adotadas e Implementadas)
                </span>
                <h2 className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Potencial estimado das melhorias sustentáveis escolhidas
                </h2>
              </div>
              <Link
                to="/app/acompanhamento?tab=recomendacoes"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Gerenciar recomendações
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
              <p className="leading-relaxed">
                <strong>Atenção:</strong> todos os números deste bloco são{" "}
                <strong>estimativas técnicas</strong> derivadas das premissas de cada solução
                adotada ({report.estimated.adoptedCount}) ou implementada (
                {report.estimated.implementedCount}), e não resultados comprovados em campo.
              </p>
            </div>

            {report.estimated.activeCount === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
                <Leaf className="mx-auto h-8 w-8 text-emerald-700 dark:text-emerald-400" />
                <h3 className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Nenhuma melhoria adotada ou implementada ainda
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-600 dark:text-slate-400">
                  Explore as recomendações filtradas para a sua obra e adote ou implemente as
                  soluções viáveis para acompanhar as estimativas de economia, água, CO₂ e
                  resíduos.
                </p>
                <Link
                  to="/app/acompanhamento?tab=recomendacoes"
                  className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Explorar Recomendações Contextuais
                </Link>
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                    <p className="text-[11px] text-slate-500">Economia potencial (est.)</p>
                    <p className="mt-1 font-mono text-lg font-bold text-emerald-700 dark:text-emerald-400">
                      {formatBRL(report.estimated.estimatedSavingsTotal)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                    <p className="text-[11px] text-slate-500">Custo das melhorias (est.)</p>
                    <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                      {formatBRL(report.estimated.estimatedCostTotal)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                    <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Recycle className="h-3 w-3 text-teal-600" />
                      Resíduos evitados (est.)
                    </p>
                    <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                      {formatNumberBR(report.estimated.wasteAvoidedKgTotal)} kg
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                    <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Droplets className="h-3 w-3 text-sky-600" />
                      Água economizada (est.)
                    </p>
                    <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                      {formatNumberBR(report.estimated.waterSavedLitersTotal)} L
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                    <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Leaf className="h-3 w-3 text-emerald-600" />
                      CO₂ evitado (est.)
                    </p>
                    <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                      {formatNumberBR(report.estimated.co2AvoidedKgTotal)} kg
                    </p>
                  </div>
                </div>

                {/* Lista detalhada com premissas de cada melhoria */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Detalhamento e premissas por melhoria ({report.estimated.items.length})
                  </h3>
                  {report.estimated.items.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-semibold text-slate-900 dark:text-slate-100">
                          {item.title}
                        </h4>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            item.status === "implementada"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                          }`}
                        >
                          {item.status === "implementada" && (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {IMPROVEMENT_STATUS_LABELS[item.status as ImprovementStatus] ??
                            item.status}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        <span>Custo est.: {formatBRL(Number(item.estimated_cost))}</span>
                        <span>Economia est.: {formatBRL(Number(item.estimated_savings))}</span>
                        {item.recorded_savings !== null && (
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            Economia real registrada: {formatBRL(Number(item.recorded_savings))}
                          </span>
                        )}
                      </div>

                      <p className="mt-2 leading-relaxed text-slate-600 dark:text-slate-400">
                        <strong className="text-slate-800 dark:text-slate-200">Premissas: </strong>
                        {item.assumptions_text}
                      </p>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
