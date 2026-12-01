import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Droplets,
  Info,
  Leaf,
  Loader2,
  PiggyBank,
  Recycle,
  RotateCcw,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  IMPROVEMENT_CATEGORY_LABELS,
  IMPROVEMENT_STATUS_LABELS,
  saveProjectImprovementDecision,
  type ImprovementStatus,
} from "../../repositories/improvementsRepository";
import type { ContextualRecommendationItem } from "../../services/contextualRecommendations";
import { formatBRL, formatNumberBR } from "../../utils/formatters";
import { parseDecimalInput, sanitizeDecimalInput } from "../../utils/numericInput";

interface ContextualRecommendationsTabProps {
  userId: string;
  projectId: string;
  recommendations: ContextualRecommendationItem[];
  onRefresh: () => Promise<void>;
  onNotify: (message: string) => void;
}

const STATUS_BADGE: Record<ImprovementStatus, string> = {
  sugerida: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  adotada: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
  implementada:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  descartada: "bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-500",
};

export function ContextualRecommendationsTab({
  userId,
  projectId,
  recommendations,
  onRefresh,
  onNotify,
}: ContextualRecommendationsTabProps) {
  const [filter, setFilter] = useState<
    "ativas" | "adotada" | "implementada" | "descartada"
  >("ativas");
  const [implementingSlug, setImplementingSlug] = useState<string | null>(null);
  const [recordedSavingsInput, setRecordedSavingsInput] = useState<string>("");
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visibleItems = recommendations.filter((item) => {
    if (filter === "ativas") return item.status !== "descartada";
    return item.status === filter;
  });

  const handleDecision = async (
    item: ContextualRecommendationItem,
    nextStatus: ImprovementStatus,
    recordedSavings?: number | null
  ) => {
    setError(null);
    setBusySlug(item.slug);
    try {
      await saveProjectImprovementDecision({
        userId,
        projectId,
        existingId: item.projectImprovementId,
        input: {
          catalog_id: item.catalogId,
          title: item.title,
          category: item.category,
          relevance_reason: item.relevanceReason,
          assumptions_text: item.assumptionsText,
          estimated_cost: item.estimatedCost,
          estimated_savings: item.estimatedSavings,
          co2_avoided_kg: item.co2AvoidedKg,
          water_saved_liters: item.waterSavedLiters,
          waste_avoided_kg: item.wasteAvoidedKg,
          status: nextStatus,
          recorded_savings: recordedSavings,
        },
      });
      setImplementingSlug(null);
      setRecordedSavingsInput("");
      const actionMsg: Record<ImprovementStatus, string> = {
        adotada: `Recomendação "${item.title}" adotada para esta obra.`,
        implementada: `Recomendação "${item.title}" marcada como implementada.`,
        descartada: `Recomendação "${item.title}" descartada.`,
        sugerida: `Recomendação "${item.title}" reativada como sugerida.`,
      };
      onNotify(actionMsg[nextStatus]);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar a decisão da recomendação."
      );
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Banner explicativo (sem ranking genérico + valores são estimativas) */}
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <div>
          <p className="font-semibold">
            Recomendações filtradas pelo contexto real da sua obra (sem ranking genérico)
          </p>
          <p className="mt-0.5 leading-relaxed">
            Cada solução abaixo foi cruzada com o tipo de obra, etapas em aberto, objetivo,
            infraestrutura e registros do Diário. Custos, economias potenciais e impactos
            ambientais (CO₂, água e resíduos) são <strong>estimativas</strong> baseadas em
            premissas explícitas — você pode registrar a economia efetivamente observada ao
            marcar uma melhoria como implementada.
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            [
              "ativas",
              `Relevantes e ativas (${recommendations.filter((r) => r.status !== "descartada").length})`,
            ],
            [
              "adotada",
              `Adotadas (${recommendations.filter((r) => r.status === "adotada").length})`,
            ],
            [
              "implementada",
              `Implementadas (${recommendations.filter((r) => r.status === "implementada").length})`,
            ],
            [
              "descartada",
              `Descartadas (${recommendations.filter((r) => r.status === "descartada").length})`,
            ],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
              filter === key
                ? "border-emerald-600 bg-emerald-700 text-white dark:bg-emerald-600"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          {error}
        </p>
      )}

      {/* Cards de recomendações */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <Leaf className="mx-auto h-8 w-8 text-emerald-700 dark:text-emerald-400" />
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            Nenhuma recomendação neste filtro.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visibleItems.map((item) => {
            const isBusy = busySlug === item.slug;
            const isImplementing = implementingSlug === item.slug;

            return (
              <article
                key={item.slug}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {IMPROVEMENT_CATEGORY_LABELS[item.category] ?? item.category}
                      </span>
                      {item.matchesCurrentStage && item.status !== "descartada" && (
                        <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300">
                          Momento ideal agora
                        </span>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[item.status]}`}
                    >
                      {IMPROVEMENT_STATUS_LABELS[item.status]}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.explanation}
                    </p>
                  </div>

                  {/* Motivo de relevância */}
                  <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      Por que faz sentido para sua obra
                    </p>
                    <p className="mt-0.5 leading-relaxed">{item.relevanceReason}</p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Quando aplicar: {item.idealTiming} · Complexidade: {item.difficulty}
                    </p>
                  </div>

                  {/* Estimativas financeiras e ambientais */}
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <div>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Wallet className="h-3 w-3" />
                        Custo estimado
                      </span>
                      <p className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {item.estimatedCost > 0 ? formatBRL(item.estimatedCost) : "R$ 0 (gestão)"}
                      </p>
                    </div>
                    <div>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <PiggyBank className="h-3 w-3 text-emerald-600" />
                        Economia potencial (est.)
                      </span>
                      <p className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {formatBRL(item.estimatedSavings)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                    {item.co2AvoidedKg > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                        <Leaf className="h-3 w-3 text-emerald-600" />
                        CO₂ evitado est.:{" "}
                        <strong className="font-mono">{formatNumberBR(item.co2AvoidedKg)} kg</strong>
                      </span>
                    )}
                    {item.waterSavedLiters > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                        <Droplets className="h-3 w-3 text-sky-600" />
                        Água economizada est.:{" "}
                        <strong className="font-mono">
                          {formatNumberBR(item.waterSavedLiters)} L
                        </strong>
                      </span>
                    )}
                    {item.wasteAvoidedKg > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                        <Recycle className="h-3 w-3 text-teal-600" />
                        Resíduos evitados est.:{" "}
                        <strong className="font-mono">
                          {formatNumberBR(item.wasteAvoidedKg)} kg
                        </strong>
                      </span>
                    )}
                  </div>

                  {item.status === "implementada" && item.recordedSavings !== null && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                      Economia real observada registrada:{" "}
                      <span className="font-mono">{formatBRL(item.recordedSavings)}</span>
                    </div>
                  )}

                  {/* Premissas explícitas */}
                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    <strong className="text-slate-700 dark:text-slate-300">Premissas: </strong>
                    {item.assumptionsText}
                  </p>
                </div>

                {/* Ações de decisão */}
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {isImplementing ? (
                    <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                      <label
                        htmlFor={`savings-${item.slug}`}
                        className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                      >
                        Economia efetivamente observada em R$ (opcional)
                      </label>
                      <input
                        id={`savings-${item.slug}`}
                        type="text"
                        inputMode="decimal"
                        value={recordedSavingsInput}
                        onChange={(e) =>
                          setRecordedSavingsInput(sanitizeDecimalInput(e.target.value))
                        }
                        placeholder="Ex.: 450,00 (deixe vazio se ainda não mediu)"
                        className="w-full rounded-lg border border-slate-300/90 bg-white px-3 py-1.5 font-mono text-xs tabular-nums text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setImplementingSlug(null);
                            setRecordedSavingsInput("");
                          }}
                          className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            const parsed = parseDecimalInput(recordedSavingsInput);
                            void handleDecision(
                              item,
                              "implementada",
                              parsed !== null && parsed >= 0 ? parsed : null
                            );
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                        >
                          {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                          Confirmar implementação
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {item.status === "descartada" ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDecision(item, "sugerida")}
                          className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reativar recomendação
                        </button>
                      ) : (
                        <>
                          {item.status !== "implementada" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDecision(item, "descartada")}
                              className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Descartar
                            </button>
                          )}

                          {item.status === "sugerida" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDecision(item, "adotada")}
                              className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-900 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              Adotar
                            </button>
                          )}

                          {item.status !== "implementada" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setImplementingSlug(item.slug);
                                setRecordedSavingsInput(
                                  item.recordedSavings !== null
                                    ? String(item.recordedSavings)
                                    : ""
                                );
                              }}
                              className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Implementada
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
