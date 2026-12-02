import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Compass,
  Droplets,
  Home,
  Loader2,
  ShieldCheck,
  Sparkles,
  Target,
  Wallet,
  Zap,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import type {
  ArchitecturalPlanLevel,
  ProjectMainGoal,
  ProjectRow,
  ProjectWorkType,
} from "../../repositories/projectsRepository";
import {
  saveAndActivatePlanProposal,
  type ActivatePlanningResult,
} from "../../repositories/planningRepository";
import {
  ARCH_PLAN_LABELS,
  BRAZIL_UFS,
  PLANNING_PRIORITY_OPTIONS,
  TERRAIN_OPTIONS,
  buildQuestionnaireFromProject,
  requestPlanningProposals,
  validatePlanningStep,
  type ApproachKey,
  type GeneratedPlanProposal,
  type PlanningQuestionnaireInput,
  type PreviousProposalSummary,
  type ProposalGeneratorMode,
} from "../../services/planningService";
import { formatBRL, GOAL_LABELS, WORK_TYPE_LABELS } from "../../utils/formatters";
import {
  formatCurrencyInput,
  formatDecimalInput,
  isZeroLikeInput,
  parseCurrencyInput,
  parseDecimalInput,
  parseIntegerInput,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
} from "../../utils/numericInput";
import { CurrencyInput } from "../common/CurrencyInput";
import { StyledSelect } from "../common/StyledSelect";
import { ProposalComparisonView } from "./ProposalComparisonView";

interface GuidedPlanningWizardProps {
  mode: "onboarding" | "project_initial" | "replan";
  initialProject?: ProjectRow | null;
  lastQuestionnaireSnapshot?: Record<string, unknown> | null;
  onCancel?: () => void;
  onActivated: (result: ActivatePlanningResult) => Promise<void> | void;
}

const STEPS = [
  { id: 1 as const, title: "Obra e terreno", icon: Home },
  { id: 2 as const, title: "Orçamento e infra", icon: Wallet },
  { id: 3 as const, title: "Objetivos e materiais", icon: Target },
  { id: 4 as const, title: "Revisão e propostas", icon: ClipboardList },
];

export function GuidedPlanningWizard({
  mode,
  initialProject = null,
  lastQuestionnaireSnapshot = null,
  onCancel,
  onActivated,
}: GuidedPlanningWizardProps) {
  const { user, refreshAccountState } = useAuth();

  const [form, setForm] = useState<PlanningQuestionnaireInput>(() =>
    buildQuestionnaireFromProject(initialProject, lastQuestionnaireSnapshot)
  );
  const [areaInput, setAreaInput] = useState<string>(() =>
    formatDecimalInput(
      buildQuestionnaireFromProject(initialProject, lastQuestionnaireSnapshot).area_m2,
      { emptyOnZero: true }
    )
  );
  const [budgetInput, setBudgetInput] = useState<string>(() =>
    formatCurrencyInput(
      buildQuestionnaireFromProject(initialProject, lastQuestionnaireSnapshot).total_budget,
      { emptyOnZero: true }
    )
  );
  const [beneficiariesInput, setBeneficiariesInput] = useState<string>(() =>
    formatDecimalInput(
      buildQuestionnaireFromProject(initialProject, lastQuestionnaireSnapshot)
        .beneficiaries_count,
      { emptyOnZero: true }
    )
  );
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [stepError, setStepError] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationAttempt, setGenerationAttempt] = useState(0);
  const [previousProposalsHistory, setPreviousProposalsHistory] = useState<
    PreviousProposalSummary[]
  >([]);
  const [generatedProposals, setGeneratedProposals] = useState<GeneratedPlanProposal[] | null>(
    null
  );
  const [generatedBy, setGeneratedBy] = useState<ProposalGeneratorMode>("deterministic");
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [selectedApproach, setSelectedApproach] = useState<ApproachKey>("equilibrada");
  const [regenerationNotice, setRegenerationNotice] = useState<string | null>(null);
  const [regenerationError, setRegenerationError] = useState<string | null>(null);

  const [isActivating, setIsActivating] = useState(false);
  const [activationError, setActivationError] = useState<string | null>(null);

  const wizardTopRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);
  const hasProposals = generatedProposals !== null;

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (typeof window === "undefined") return;

    const el = wizardTopRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const absTop = rect.top + window.scrollY;
      // Se o wizard estiver próximo ao topo (Onboarding / Planning), exibe o cabeçalho completo da página
      if (absTop <= 220) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        window.scrollTo({ top: Math.max(0, absTop - 80), behavior: "smooth" });
      }
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [step, hasProposals]);

  const isReplan = mode === "replan";

  const updateField = <K extends keyof PlanningQuestionnaireInput>(
    field: K,
    value: PlanningQuestionnaireInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setStepError(null);
  };

  const togglePriority = (priorityId: string) => {
    setForm((prev) => {
      const exists = prev.priorities.includes(priorityId);
      const next = exists
        ? prev.priorities.filter((id) => id !== priorityId)
        : [...prev.priorities, priorityId];
      return { ...prev, priorities: next };
    });
    setStepError(null);
  };

  const buildValidatedFormForStep = (
    targetStep: 1 | 2 | 3 | 4
  ): { form: PlanningQuestionnaireInput; error: string | null } => {
    const parsedArea = parseDecimalInput(areaInput);
    const parsedBudget = parseCurrencyInput(budgetInput);
    const parsedBeneficiaries = parseIntegerInput(beneficiariesInput);

    if ((targetStep === 1 || targetStep === 4) && (parsedArea === null || parsedArea <= 0)) {
      return {
        form,
        error: "Informe uma área estimada (m²) maior que zero.",
      };
    }

    if (targetStep === 2 || targetStep === 4) {
      if (parsedBudget === null || parsedBudget < 0) {
        return {
          form,
          error: "Informe o orçamento total previsto (zero ou positivo).",
        };
      }
      if (
        parsedBeneficiaries === null ||
        parsedBeneficiaries < 1 ||
        parsedBeneficiaries > 500
      ) {
        return {
          form,
          error: "Informe quantas pessoas serão beneficiadas (entre 1 e 500).",
        };
      }
    }

    const nextForm: PlanningQuestionnaireInput = {
      ...form,
      area_m2: parsedArea ?? form.area_m2,
      total_budget: parsedBudget ?? form.total_budget,
      beneficiaries_count: parsedBeneficiaries ?? form.beneficiaries_count,
    };

    const err = validatePlanningStep(targetStep, nextForm);
    return { form: nextForm, error: err };
  };

  const handleNext = () => {
    const { form: syncedForm, error } = buildValidatedFormForStep(step);
    if (error) {
      setStepError(error);
      return;
    }
    setForm(syncedForm);
    setStepError(null);
    if (step < 4) {
      setStep((prev) => (prev + 1) as 1 | 2 | 3 | 4);
    }
  };

  const handlePrev = () => {
    setStepError(null);
    if (step > 1) {
      setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
    }
  };

  const handleGenerateProposals = async (options: { isRegeneration?: boolean } = {}) => {
    const isRegeneration = Boolean(options.isRegeneration);
    const { form: syncedForm, error } = buildValidatedFormForStep(4);
    if (error) {
      if (isRegeneration) {
        setRegenerationError(error);
      } else {
        setStepError(error);
      }
      return;
    }
    setForm(syncedForm);

    setStepError(null);
    setActivationError(null);
    setRegenerationError(null);
    setRegenerationNotice(null);
    setIsGenerating(true);

    const nextAttempt = isRegeneration ? Math.max(2, generationAttempt + 1) : 1;
    const currentSnapshotForHistory: PreviousProposalSummary[] =
      isRegeneration && generatedProposals
        ? generatedProposals.map((p) => ({
            approach_key: p.approach_key,
            title: p.title,
            summary: p.summary,
          }))
        : [];

    const combinedPrevious = isRegeneration
      ? [...previousProposalsHistory, ...currentSnapshotForHistory].slice(-9)
      : [];

    const regenerationSeed = `ecolar-${nextAttempt}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    try {
      const response = await requestPlanningProposals(syncedForm, {
        attempt: nextAttempt,
        regenerationSeed,
        previousProposals: combinedPrevious,
      });
      setGeneratedProposals(response.proposals);
      setGeneratedBy(response.generated_by);
      setFallbackReason(response.fallback_reason);
      setGenerationAttempt(response.attempt ?? nextAttempt);
      setPreviousProposalsHistory(combinedPrevious);

      if (isRegeneration) {
        setRegenerationNotice(
          `Novas 3 propostas geradas (rodada #${response.attempt ?? nextAttempt}) com abordagem e combinação de materiais atualizadas.`
        );
      } else {
        // Sugere abordagem mais alinhada ao objetivo principal como seleção inicial
        if (syncedForm.main_goal === "economizar" || syncedForm.main_goal === "evitar_desperdicio") {
          setSelectedApproach("economica");
        } else if (
          syncedForm.main_goal === "reduzir_impacto" ||
          syncedForm.main_goal === "conforto_termico"
        ) {
          setSelectedApproach("sustentavel");
        } else {
          setSelectedApproach("equilibrada");
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Não foi possível gerar as propostas agora. Tente novamente.";
      if (isRegeneration) {
        setRegenerationError(msg);
      } else {
        setStepError(msg);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleActivateProposal = async () => {
    if (!user || !generatedProposals) return;

    setActivationError(null);
    setIsActivating(true);

    try {
      const result = await saveAndActivatePlanProposal({
        userId: user.id,
        existingProjectId: initialProject?.id ?? null,
        questionnaire: form,
        proposals: generatedProposals,
        selectedApproachKey: selectedApproach,
        setAsActiveProject: true,
      });

      await refreshAccountState();
      await onActivated(result);
    } catch (err) {
      setActivationError(
        err instanceof Error
          ? err.message
          : "Não foi possível ativar o planejamento selecionado. Tente novamente."
      );
    } finally {
      setIsActivating(false);
    }
  };

  // Tela de comparação de propostas após geração
  if (generatedProposals) {
    return (
      <div ref={wizardTopRef} className="scroll-mt-20">
        <ProposalComparisonView
          proposals={generatedProposals}
          generatedBy={generatedBy}
          fallbackReason={fallbackReason}
          generationAttempt={generationAttempt}
          regenerationNotice={regenerationNotice}
          selectedApproach={selectedApproach}
          onSelectApproach={setSelectedApproach}
          onBackToEdit={() => {
            setGeneratedProposals(null);
            setActivationError(null);
            setRegenerationError(null);
            setRegenerationNotice(null);
            setGenerationAttempt(0);
            setPreviousProposalsHistory([]);
            setStep(4);
          }}
          onRegenerate={() => void handleGenerateProposals({ isRegeneration: true })}
          onConfirmActivate={() => void handleActivateProposal()}
          isRegenerating={isGenerating}
          isActivating={isActivating}
          isReplan={isReplan}
          errorMessage={regenerationError || activationError}
        />
      </div>
    );
  }

  return (
    <div ref={wizardTopRef} className="scroll-mt-20 space-y-6">
      {/* Aviso de preservação em caso de replanejamento */}
      {isReplan && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <div>
            <p className="font-semibold">Modo de replanejamento seguro</p>
            <p className="mt-0.5 leading-relaxed">
              Você está criando uma nova versão do planejamento desta obra. O plano anterior
              ficará registrado no histórico como substituído, e seus gastos, entradas do Diário
              e progresso das etapas já executadas serão preservados integralmente.
            </p>
          </div>
        </div>
      )}

      {/* Indicador de progresso das 4 etapas */}
      <nav aria-label="Etapas do planejamento" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400 sm:hidden">
          <span>
            Etapa {step} de {STEPS.length}
          </span>
          <span className="text-emerald-700 dark:text-emerald-400">
            {STEPS[step - 1].title}
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 sm:hidden">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all"
            style={{ width: `${(step / STEPS.length) * 100}%` }}
          />
        </div>

        <ol className="hidden grid-cols-4 gap-3 sm:grid">
          {STEPS.map((item) => {
            const Icon = item.icon;
            const isCurrent = step === item.id;
            const isCompleted = step > item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (item.id < step) {
                      setStepError(null);
                      setStep(item.id);
                    }
                  }}
                  disabled={item.id > step}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                    isCurrent
                      ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200"
                      : isCompleted
                      ? "cursor-pointer border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200"
                      : "cursor-default border-slate-100 bg-white text-slate-400 dark:border-slate-800/60 dark:bg-slate-900 dark:text-slate-500"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      isCurrent
                        ? "bg-emerald-700 text-white dark:bg-emerald-600"
                        : isCompleted
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300"
                        : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                    }`}
                  >
                    {isCompleted ? <Check className="h-4 w-4" /> : <Icon className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium opacity-75">Etapa {item.id}</p>
                    <p className="truncate text-xs font-semibold">{item.title}</p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Conteúdo da etapa atual */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        {/* ETAPA 1 */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                1. Dados básicos da obra e do terreno
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Essas informações ajudam a estimar custos regionais, etapas necessárias e
                cuidados técnicos iniciais.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tipo de obra *
                </label>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {(Object.entries(WORK_TYPE_LABELS) as [ProjectWorkType, string][]).map(
                    ([value, label]) => {
                      const active = form.work_type === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => updateField("work_type", value)}
                          className={`min-h-11 cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            active
                              ? "border-emerald-600 bg-emerald-50/90 text-emerald-900 shadow-2xs ring-2 ring-emerald-600/15 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-500/20"
                              : "border-slate-200/90 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/30 dark:border-slate-700/90 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-emerald-800 dark:hover:bg-slate-800/80"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="plan-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Nome da obra *
                </label>
                <input
                  id="plan-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  placeholder="Ex.: Casa Sustentável da Família, Reforma da Cozinha..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-city"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Cidade *
                </label>
                <input
                  id="plan-city"
                  type="text"
                  value={form.city}
                  onChange={(e) => updateField("city", e.target.value)}
                  placeholder="Ex.: Campinas"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-uf"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Estado (UF) *
                </label>
                <StyledSelect
                  id="plan-uf"
                  value={form.state_uf}
                  onChange={(e) => updateField("state_uf", e.target.value)}
                >
                  {BRAZIL_UFS.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </StyledSelect>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="plan-address"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Endereço ou bairro (opcional)
                </label>
                <input
                  id="plan-address"
                  type="text"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  placeholder="Ex.: Jardim das Flores, lote 14"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-terrain"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Tipo de terreno *
                </label>
                <StyledSelect
                  id="plan-terrain"
                  value={form.terrain_type}
                  onChange={(e) => updateField("terrain_type", e.target.value)}
                >
                  {TERRAIN_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </StyledSelect>
              </div>

              <div>
                <label
                  htmlFor="plan-area"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Área estimada (m²) *
                </label>
                <input
                  id="plan-area"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={areaInput}
                  onFocus={() => {
                    if (isZeroLikeInput(areaInput)) setAreaInput("");
                  }}
                  onBlur={() => {
                    const parsed = parseDecimalInput(areaInput);
                    if (parsed !== null && parsed > 0) {
                      setAreaInput(formatDecimalInput(parsed));
                    }
                  }}
                  onChange={(e) => {
                    const sanitized = sanitizeDecimalInput(e.target.value);
                    setAreaInput(sanitized);
                    setStepError(null);
                  }}
                  placeholder="Ex.: 75 ou 75,5"
                  className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 font-mono text-base tabular-nums text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-slate-600 md:text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* ETAPA 2 */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                2. Orçamento, prazos e infraestrutura
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Informe o orçamento disponível e o nível de preparo do terreno e do projeto para
                calibrarmos as estimativas.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="plan-budget"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Orçamento total previsto *
                </label>
                <CurrencyInput
                  id="plan-budget"
                  value={budgetInput}
                  onValueChange={(next) => {
                    setBudgetInput(next);
                    setStepError(null);
                  }}
                  placeholder="Ex.: 90.000,00"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-beneficiaries"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Quantas pessoas serão beneficiadas? *
                </label>
                <input
                  id="plan-beneficiaries"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={beneficiariesInput}
                  onFocus={() => {
                    if (isZeroLikeInput(beneficiariesInput)) setBeneficiariesInput("");
                  }}
                  onBlur={() => {
                    const parsed = parseIntegerInput(beneficiariesInput);
                    if (parsed !== null && parsed > 0) {
                      setBeneficiariesInput(String(parsed));
                    }
                  }}
                  onChange={(e) => {
                    setBeneficiariesInput(sanitizeIntegerInput(e.target.value));
                    setStepError(null);
                  }}
                  placeholder="Ex.: 4"
                  className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 font-mono text-base tabular-nums text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-slate-600 md:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-start"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Data prevista de início *
                </label>
                <input
                  id="plan-start"
                  type="date"
                  value={form.start_date}
                  onChange={(e) => updateField("start_date", e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-end"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Data prevista de término (opcional)
                </label>
                <input
                  id="plan-end"
                  type="date"
                  value={form.expected_end_date ?? ""}
                  onChange={(e) =>
                    updateField("expected_end_date", e.target.value ? e.target.value : null)
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nível de projeto arquitetônico *
                </label>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {(Object.entries(ARCH_PLAN_LABELS) as [ArchitecturalPlanLevel, string][]).map(
                    ([value, label]) => {
                      const active = form.architectural_plan_level === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => updateField("architectural_plan_level", value)}
                          className={`min-h-11 cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                            active
                              ? "border-emerald-600 bg-emerald-50/90 text-emerald-900 shadow-2xs ring-2 ring-emerald-600/15 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-500/20"
                              : "border-slate-200/90 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/30 dark:border-slate-700/90 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-emerald-800 dark:hover:bg-slate-800/80"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <span className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Infraestrutura já disponível no local
                </span>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {[
                    { key: "has_water" as const, label: "Água encanada", icon: Droplets },
                    { key: "has_electricity" as const, label: "Energia elétrica", icon: Zap },
                    { key: "has_sanitation" as const, label: "Rede de esgoto / saneamento", icon: Compass },
                  ].map((infra) => {
                    const Icon = infra.icon;
                    const checked = form[infra.key];
                    return (
                      <button
                        key={infra.key}
                        type="button"
                        onClick={() => updateField(infra.key, !checked)}
                        className={`flex min-h-11 cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                          checked
                            ? "border-emerald-600 bg-emerald-50/90 text-emerald-900 shadow-2xs ring-2 ring-emerald-600/15 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-500/20"
                            : "border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700/90 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:bg-slate-800/80"
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Icon className="h-4 w-4" />
                          {infra.label}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            checked
                              ? "bg-emerald-700 text-white dark:bg-emerald-600"
                              : "bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {checked ? "Sim" : "Não"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ETAPA 3 */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                3. Objetivos, prioridades e materiais
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Conte o que é mais importante para você nesta obra para que as três propostas
                reflitam suas prioridades reais.
              </p>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Objetivo principal *
              </label>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {(Object.entries(GOAL_LABELS) as [ProjectMainGoal, string][]).map(
                  ([value, label]) => {
                    const active = form.main_goal === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => updateField("main_goal", value)}
                        className={`flex min-h-11 cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                          active
                            ? "border-emerald-600 bg-emerald-50/90 text-emerald-900 shadow-2xs ring-2 ring-emerald-600/15 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-500/20"
                            : "border-slate-200/90 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/30 dark:border-slate-700/90 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-emerald-800 dark:hover:bg-slate-800/80"
                        }`}
                      >
                        <span>{label}</span>
                        {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Prioridades da obra (selecione uma ou mais) *
              </label>
              <div className="flex flex-wrap gap-2">
                {PLANNING_PRIORITY_OPTIONS.map((opt) => {
                  const selected = form.priorities.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => togglePriority(opt.id)}
                      className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? "border-emerald-600 bg-emerald-700 text-white shadow-2xs dark:border-emerald-500 dark:bg-emerald-600"
                          : "border-slate-200/90 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-emerald-800 dark:hover:bg-slate-800"
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="plan-materials"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Materiais já definidos ou adquiridos (opcional)
              </label>
              <textarea
                id="plan-materials"
                rows={3}
                value={form.defined_materials}
                onChange={(e) => updateField("defined_materials", e.target.value)}
                placeholder="Ex.: Bloco cerâmico estrutural, telha termoacústica branca, piso cerâmico claro já comprado..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
            </div>
          </div>
        )}

        {/* ETAPA 4 — REVISÃO */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                4. Revise suas respostas antes de gerar as 3 propostas
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Confira se os dados refletem sua realidade atual. Você receberá as propostas{" "}
                <strong>Econômica</strong>, <strong>Equilibrada</strong> e{" "}
                <strong>Sustentável</strong> para comparar antes de ativar.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {/* Bloco 1 */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Obra e terreno
                  </h3>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="cursor-pointer text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Editar
                  </button>
                </div>
                <dl className="mt-3 space-y-1.5 text-xs">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Obra</dt>
                    <dd className="font-semibold text-slate-900 dark:text-slate-100">
                      {form.name} ({WORK_TYPE_LABELS[form.work_type]})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Local</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {form.city}/{form.state_uf}
                      {form.address ? ` — ${form.address}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Terreno e área</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {form.terrain_type} · {form.area_m2} m²
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Bloco 2 */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Orçamento e infra
                  </h3>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="cursor-pointer text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Editar
                  </button>
                </div>
                <dl className="mt-3 space-y-1.5 text-xs">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Orçamento</dt>
                    <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatBRL(form.total_budget)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Prazos e beneficiários</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      Início {form.start_date}
                      {form.expected_end_date ? ` até ${form.expected_end_date}` : ""} ·{" "}
                      {form.beneficiaries_count} pessoa(s)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Projeto e infra</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {ARCH_PLAN_LABELS[form.architectural_plan_level]} ·{" "}
                      {[
                        form.has_water ? "Água" : null,
                        form.has_electricity ? "Energia" : null,
                        form.has_sanitation ? "Saneamento" : null,
                      ]
                        .filter(Boolean)
                        .join(", ") || "Sem infraestrutura básica"}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Bloco 3 */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Objetivos e materiais
                  </h3>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="cursor-pointer text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Editar
                  </button>
                </div>
                <dl className="mt-3 space-y-1.5 text-xs">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Objetivo principal</dt>
                    <dd className="font-semibold text-slate-900 dark:text-slate-100">
                      {GOAL_LABELS[form.main_goal]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Prioridades</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {form.priorities
                        .map(
                          (id) =>
                            PLANNING_PRIORITY_OPTIONS.find((p) => p.id === id)?.label ?? id
                        )
                        .join(", ")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Materiais definidos</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {form.defined_materials.trim() || "Nenhum informado"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}

        {/* Erro de validação ou API */}
        {stepError && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            {stepError}
          </p>
        )}

        {/* Rodapé de navegação do wizard */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={handlePrev}
                disabled={isGenerating}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </button>
            ) : onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                disabled={isGenerating}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
            ) : (
              <span />
            )}
          </div>

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Continuar
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleGenerateProposals()}
              disabled={isGenerating}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gerando 3 propostas...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Gerar 3 propostas personalizadas
                </>
              )}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
