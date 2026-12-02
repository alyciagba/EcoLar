import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Info,
  Loader2,
  PiggyBank,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  APPROACH_META,
  type ApproachKey,
  type GeneratedPlanProposal,
  type ProposalGeneratorMode,
} from "../../services/planningService";
import { formatBRL } from "../../utils/formatters";

interface ProposalComparisonViewProps {
  proposals: GeneratedPlanProposal[];
  generatedBy: ProposalGeneratorMode;
  fallbackReason: string | null;
  generationAttempt?: number;
  regenerationNotice?: string | null;
  selectedApproach: ApproachKey;
  onSelectApproach: (key: ApproachKey) => void;
  onBackToEdit: () => void;
  onRegenerate: () => void;
  onConfirmActivate: () => void;
  isRegenerating: boolean;
  isActivating: boolean;
  isReplan: boolean;
  errorMessage: string | null;
}

const FALLBACK_LABELS: Record<string, string> = {
  missing_api_key: "IA não configurada neste ambiente; cálculo técnico determinístico aplicado.",
  timeout: "A IA demorou acima do limite de segurança; cálculo técnico determinístico aplicado.",
  provider_error: "IA temporariamente indisponível; cálculo técnico determinístico aplicado.",
  empty_ai_response: "Resposta incompleta da IA; cálculo técnico determinístico aplicado.",
  invalid_ai_output: "Validação de segurança aplicou o modo técnico determinístico.",
};

export function ProposalComparisonView({
  proposals,
  generatedBy,
  fallbackReason,
  generationAttempt = 1,
  regenerationNotice = null,
  selectedApproach,
  onSelectApproach,
  onBackToEdit,
  onRegenerate,
  onConfirmActivate,
  isRegenerating,
  isActivating,
  isReplan,
  errorMessage,
}: ProposalComparisonViewProps) {
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({
    economica: true,
    equilibrada: true,
    sustentavel: true,
  });
  const [expandedAssumptions, setExpandedAssumptions] = useState<Record<string, boolean>>({});
  const [mobileTab, setMobileTab] = useState<ApproachKey>(selectedApproach);

  const selectedProposal =
    proposals.find((p) => p.approach_key === selectedApproach) ?? proposals[0];

  const handleSelect = (key: ApproachKey) => {
    onSelectApproach(key);
    setMobileTab(key);
  };

  const toggleStages = (key: string) => {
    setExpandedStages((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAssumptions = (key: string) => {
    setExpandedAssumptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho e indicador do modo de geração */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {generatedBy === "hybrid_ai" ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                Gerado com IA Híbrida (Regras técnicas + Gemini)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                <Cpu className="h-3.5 w-3.5" />
                Gerado em Modo Determinístico
              </span>
            )}
            {generationAttempt > 1 && (
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Rodada #{generationAttempt}
              </span>
            )}
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Compare as 3 propostas e escolha a melhor para sua obra
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {generatedBy === "hybrid_ai"
              ? "Os cálculos de orçamento, pesos por etapa e prazos seguem regras técnicas determinísticas e os textos foram personalizados para o seu contexto."
              : (fallbackReason && FALLBACK_LABELS[fallbackReason]) ||
                "Propostas calculadas integralmente pelo motor técnico determinístico do EcoLar, com premissas explícitas."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToEdit}
            disabled={isActivating || isRegenerating}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Ajustar respostas
          </button>
          <button
            type="button"
            onClick={onRegenerate}
            disabled={isActivating || isRegenerating}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isRegenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Gerando novas opções...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Gerar novamente
              </>
            )}
          </button>
        </div>
      </div>

      {regenerationNotice && !isRegenerating && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{regenerationNotice}</span>
        </div>
      )}

      {/* Resumo comparativo rápido (tabela responsiva) */}
      <div
        className={`overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm transition-opacity duration-200 dark:border-slate-800 dark:bg-slate-900 ${
          isRegenerating ? "opacity-60" : "opacity-100"
        }`}
      >
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
            <tr>
              <th className="px-4 py-3 font-semibold">Cenário</th>
              <th className="px-4 py-3 font-semibold">Faixa de custo estimado</th>
              <th className="px-4 py-3 font-semibold">Duração estimada</th>
              <th className="px-4 py-3 font-semibold">Economia potencial</th>
              <th className="px-4 py-3 font-semibold">Etapas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {proposals.map((proposal) => {
              const meta = APPROACH_META[proposal.approach_key];
              const isSelected = proposal.approach_key === selectedApproach;
              return (
                <tr
                  key={proposal.approach_key}
                  onClick={() => handleSelect(proposal.approach_key)}
                  className={`cursor-pointer transition ${
                    isSelected
                      ? "bg-emerald-50/70 dark:bg-emerald-950/30"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.accentClass}`}
                      >
                        {meta.badge}
                      </span>
                      {isSelected && (
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Selecionada
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {formatBRL(proposal.estimated_cost_min)} – {formatBRL(proposal.estimated_cost_max)}
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                    {proposal.estimated_duration_weeks} semanas
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    até {formatBRL(proposal.estimated_savings)}
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                    {proposal.stage_allocation.length} etapas (100%)
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Seletor de abas no mobile */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        {proposals.map((proposal) => {
          const meta = APPROACH_META[proposal.approach_key];
          const active = mobileTab === proposal.approach_key;
          const isChosen = selectedApproach === proposal.approach_key;
          return (
            <button
              key={proposal.approach_key}
              type="button"
              onClick={() => setMobileTab(proposal.approach_key)}
              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center text-xs font-semibold transition ${
                active
                  ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200"
                  : "border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <span>{meta.badge}</span>
              {isChosen && (
                <span className="mt-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                  Escolhida
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Cards detalhados das 3 propostas */}
      <div
        className={`grid gap-5 transition-opacity duration-200 lg:grid-cols-3 ${
          isRegenerating ? "pointer-events-none opacity-60" : "opacity-100"
        }`}
      >
        {proposals.map((proposal) => {
          const meta = APPROACH_META[proposal.approach_key];
          const isSelected = proposal.approach_key === selectedApproach;
          const totalWeight = proposal.stage_allocation.reduce(
            (sum, st) => sum + Number(st.weight_pct || 0),
            0
          );
          const showOnMobile = mobileTab === proposal.approach_key;
          const stagesOpen = Boolean(expandedStages[proposal.approach_key]);
          const assumptionsOpen = Boolean(expandedAssumptions[proposal.approach_key]);

          return (
            <article
              key={proposal.approach_key}
              className={`${
                showOnMobile ? "flex" : "hidden lg:flex"
              } flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition dark:bg-slate-900 ${
                isSelected
                  ? meta.ringClass
                  : "border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700"
              }`}
            >
              <div className="space-y-4">
                {/* Topo */}
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.accentClass}`}
                  >
                    Opção {proposal.option_order} · {meta.badge}
                  </span>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-semibold text-white dark:bg-emerald-600">
                      <Check className="h-3 w-3" />
                      Selecionada
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    {proposal.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {proposal.summary}
                  </p>
                </div>

                {/* Alinhamento ao objetivo */}
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Alinhamento ao seu objetivo
                  </p>
                  <p className="mt-1 leading-relaxed">{proposal.goal_alignment}</p>
                </div>

                {/* Métricas-chave */}
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <Wallet className="h-3.5 w-3.5 text-slate-500" />
                      Custo estimado
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {formatBRL(proposal.estimated_cost_min)} –{" "}
                      {formatBRL(proposal.estimated_cost_max)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <CalendarClock className="h-3.5 w-3.5 text-slate-500" />
                      Duração estimada
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {proposal.estimated_duration_weeks} semanas
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <PiggyBank className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      Economia potencial
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatBRL(proposal.estimated_savings)}
                    </span>
                  </div>
                </div>

                {/* Vantagens */}
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Vantagens
                  </p>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {proposal.pros.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Limitações */}
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Limitações e pontos de atenção
                  </p>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {proposal.limitations.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Divisão de orçamento por etapa */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => toggleStages(proposal.approach_key)}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    <span>
                      Divisão por etapa ({proposal.stage_allocation.length} etapas ·{" "}
                      {Math.round(totalWeight)}%)
                    </span>
                    {stagesOpen ? (
                      <ChevronUp className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    )}
                  </button>
                  {stagesOpen && (
                    <div className="space-y-2 border-t border-slate-200 px-3 py-2.5 dark:border-slate-800">
                      {proposal.stage_allocation.map((stage) => (
                        <div key={stage.name} className="space-y-1 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                              {stage.name}
                            </span>
                            <span className="shrink-0 font-mono text-slate-600 dark:text-slate-400">
                              {stage.weight_pct}% · {formatBRL(stage.planned_amount)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                              style={{ width: `${Math.min(100, Math.max(4, stage.weight_pct))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Premissas explícitas */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => toggleAssumptions(proposal.approach_key)}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Info className="h-3.5 w-3.5 text-slate-500" />
                      Premissas técnicas ({proposal.assumptions.length})
                    </span>
                    {assumptionsOpen ? (
                      <ChevronUp className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    )}
                  </button>
                  {assumptionsOpen && (
                    <ul className="space-y-1.5 border-t border-slate-200 px-3 py-2.5 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-400">
                      {proposal.assumptions.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Botão de seleção */}
              <div className="mt-5 pt-2">
                <button
                  type="button"
                  onClick={() => handleSelect(proposal.approach_key)}
                  disabled={isActivating}
                  className={`flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    isSelected
                      ? "bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                      : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="h-4 w-4" />
                      Proposta selecionada
                    </>
                  ) : (
                    `Selecionar ${meta.badge}`
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          {errorMessage}
        </div>
      )}

      {/* Barra de confirmação final */}
      <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            Pronto para ativar: {selectedProposal?.title}
          </p>
          <p className="mt-0.5 text-xs text-emerald-800/80 dark:text-emerald-300/80">
            {isReplan
              ? "Uma nova versão do plano será ativada e a versão anterior ficará no histórico. Gastos, diário e progresso das etapas serão preservados."
              : "Ao ativar, criaremos as etapas e atividades iniciais da sua obra e levaremos você ao painel principal."}
          </p>
        </div>

        <button
          type="button"
          onClick={onConfirmActivate}
          disabled={isActivating || isRegenerating}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
        >
          {isActivating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Ativando planejamento...
            </>
          ) : isReplan ? (
            "Confirmar e ativar novo plano"
          ) : (
            "Ativar proposta e iniciar obra"
          )}
        </button>
      </div>
    </div>
  );
}
