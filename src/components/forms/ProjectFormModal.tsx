import { type FormEvent, useState } from "react";
import { Loader2, X } from "lucide-react";
import type {
  ArchitecturalPlanLevel,
  ProjectFormInput,
  ProjectMainGoal,
  ProjectRow,
  ProjectWorkType,
} from "../../repositories/projectsRepository";
import { GOAL_LABELS, WORK_TYPE_LABELS } from "../../utils/formatters";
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

const PRIORITY_OPTIONS = [
  { id: "menor_custo", label: "Menor custo" },
  { id: "durabilidade", label: "Durabilidade" },
  { id: "conforto_termico", label: "Conforto térmico" },
  { id: "economia_agua", label: "Economia de água" },
  { id: "reducao_residuos", label: "Redução de resíduos" },
  { id: "prazo_curto", label: "Prazo enxuto" },
  { id: "acessibilidade", label: "Acessibilidade" },
];

const BRAZIL_UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS",
  "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
  "SP", "SE", "TO",
];

function buildInitialForm(project?: ProjectRow | null): ProjectFormInput {
  if (project) {
    return {
      name: project.name,
      work_type: (project.work_type as ProjectWorkType) || "construcao",
      address: project.address ?? "",
      city: project.city,
      state_uf: project.state_uf,
      climate_region: project.climate_region ?? "",
      terrain_type: project.terrain_type ?? "",
      area_m2: Number(project.area_m2),
      total_budget: Number(project.total_budget),
      main_goal: (project.main_goal as ProjectMainGoal) || "economizar",
      priorities: project.priorities ?? [],
      defined_materials: project.defined_materials ?? "",
      architectural_plan_level:
        (project.architectural_plan_level as ArchitecturalPlanLevel) || "basico",
      has_water: project.has_water,
      has_electricity: project.has_electricity,
      has_sanitation: project.has_sanitation,
      start_date: project.start_date,
      expected_end_date: project.expected_end_date ?? null,
      beneficiaries_count: project.beneficiaries_count,
    };
  }

  return {
    name: "",
    work_type: "construcao",
    address: "",
    city: "",
    state_uf: "SP",
    climate_region: "",
    terrain_type: "",
    area_m2: 60,
    total_budget: 50000,
    main_goal: "economizar",
    priorities: ["menor_custo"],
    defined_materials: "",
    architectural_plan_level: "basico",
    has_water: true,
    has_electricity: true,
    has_sanitation: true,
    start_date: new Date().toISOString().slice(0, 10),
    expected_end_date: null,
    beneficiaries_count: 3,
  };
}

interface ProjectFormModalProps {
  mode: "create" | "edit";
  initialProject?: ProjectRow | null;
  onClose: () => void;
  onSubmit: (input: ProjectFormInput, goToPlanning?: boolean) => Promise<void>;
}

export function ProjectFormModal({
  mode,
  initialProject,
  onClose,
  onSubmit,
}: ProjectFormModalProps) {
  const [form, setForm] = useState<ProjectFormInput>(() =>
    buildInitialForm(initialProject)
  );
  const [areaInput, setAreaInput] = useState<string>(() =>
    formatDecimalInput(buildInitialForm(initialProject).area_m2, { emptyOnZero: true })
  );
  const [budgetInput, setBudgetInput] = useState<string>(() =>
    formatCurrencyInput(buildInitialForm(initialProject).total_budget, { emptyOnZero: true })
  );
  const [beneficiariesInput, setBeneficiariesInput] = useState<string>(() =>
    formatDecimalInput(buildInitialForm(initialProject).beneficiaries_count, { emptyOnZero: true })
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const togglePriority = (priorityId: string) => {
    setForm((prev) => ({
      ...prev,
      priorities: prev.priorities.includes(priorityId)
        ? prev.priorities.filter((item) => item !== priorityId)
        : [...prev.priorities, priorityId],
    }));
  };

  const validateAndSubmit = async (goToPlanning = false) => {
    if (submitting) return;
    setErrorMessage(null);

    const parsedArea = parseDecimalInput(areaInput);
    const parsedBudget = parseCurrencyInput(budgetInput);
    const parsedBeneficiaries = parseIntegerInput(beneficiariesInput);

    if (!form.name.trim()) {
      setErrorMessage("Informe o nome da obra.");
      return;
    }
    if (!form.city.trim()) {
      setErrorMessage("Informe a cidade da obra.");
      return;
    }
    if (!/^[A-Z]{2}$/.test(form.state_uf.trim().toUpperCase())) {
      setErrorMessage("Selecione um estado (UF) válido.");
      return;
    }
    if (parsedArea === null || parsedArea <= 0) {
      setErrorMessage("A área da obra deve ser maior que zero.");
      return;
    }
    if (parsedBudget === null || parsedBudget < 0) {
      setErrorMessage("O orçamento total deve ser zero ou positivo.");
      return;
    }
    if (form.expected_end_date && form.expected_end_date < form.start_date) {
      setErrorMessage("A previsão de conclusão não pode ser anterior à data de início.");
      return;
    }
    if (parsedBeneficiaries === null || parsedBeneficiaries < 1) {
      setErrorMessage("Informe ao menos 1 beneficiário.");
      return;
    }

    const normalizedForm: ProjectFormInput = {
      ...form,
      area_m2: parsedArea,
      total_budget: parsedBudget,
      beneficiaries_count: parsedBeneficiaries,
    };

    setSubmitting(true);
    try {
      await onSubmit(normalizedForm, goToPlanning);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar os dados da obra. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void validateAndSubmit(false);
  };

  const inputClass =
    "w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600 md:text-sm";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "create" ? "Criar nova obra" : "Editar informações da obra"}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold">
              {mode === "create" ? "Cadastrar nova obra" : "Editar informações da obra"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {mode === "edit"
                ? "Alterações em orçamento, prazo ou escopo preservam gastos já lançados e o progresso das etapas, ficando registradas no histórico."
                : "Preencha as características da obra para organizar planejamento, etapas e controle financeiro."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Fechar janela"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">
                Nome da obra *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex.: Reforma da cozinha ou Casa Jardim Europa"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Tipo de obra *</label>
              <StyledSelect
                value={form.work_type}
                onChange={(e) =>
                  setForm({ ...form, work_type: e.target.value as ProjectWorkType })
                }
              >
                {Object.entries(WORK_TYPE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Objetivo principal *
              </label>
              <StyledSelect
                value={form.main_goal}
                onChange={(e) =>
                  setForm({ ...form, main_goal: e.target.value as ProjectMainGoal })
                }
              >
                {Object.entries(GOAL_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Área estimada (m²) *
              </label>
              <input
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
                onChange={(e) => setAreaInput(sanitizeDecimalInput(e.target.value))}
                placeholder="Ex.: 75 ou 75,5"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Orçamento planejado *
              </label>
              <CurrencyInput
                value={budgetInput}
                onValueChange={setBudgetInput}
                placeholder="Ex.: 80.000,00"
                className="dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Cidade *</label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Ex.: Belo Horizonte"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Estado (UF) *</label>
              <StyledSelect
                value={form.state_uf}
                onChange={(e) => setForm({ ...form, state_uf: e.target.value })}
              >
                {BRAZIL_UFS.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">
                Endereço ou bairro
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Opcional: rua, número ou bairro"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Data de início *</label>
              <input
                type="date"
                required
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Previsão de conclusão
              </label>
              <input
                type="date"
                value={form.expected_end_date ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    expected_end_date: e.target.value ? e.target.value : null,
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Projeto arquitetônico
              </label>
              <StyledSelect
                value={form.architectural_plan_level}
                onChange={(e) =>
                  setForm({
                    ...form,
                    architectural_plan_level: e.target.value as ArchitecturalPlanLevel,
                  })
                }
              >
                <option value="sim_completo">Sim, projeto completo</option>
                <option value="basico">Projeto básico / croqui</option>
                <option value="nao">Ainda não possui projeto</option>
              </StyledSelect>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Pessoas beneficiadas *
              </label>
              <input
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
                onChange={(e) =>
                  setBeneficiariesInput(sanitizeIntegerInput(e.target.value))
                }
                placeholder="Ex.: 3"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Tipo de terreno</label>
              <input
                type="text"
                value={form.terrain_type}
                onChange={(e) => setForm({ ...form, terrain_type: e.target.value })}
                placeholder="Ex.: Plano, declive leve, solo firme"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Clima predominante
              </label>
              <input
                type="text"
                value={form.climate_region}
                onChange={(e) => setForm({ ...form, climate_region: e.target.value })}
                placeholder="Ex.: Quente e úmido, tropical de altitude"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">
                Materiais já definidos (opcional)
              </label>
              <textarea
                rows={2}
                value={form.defined_materials}
                onChange={(e) => setForm({ ...form, defined_materials: e.target.value })}
                placeholder="Ex.: Bloco cerâmico, telha metálica com isolamento, piso cerâmico"
                className={inputClass}
              />
            </div>
          </div>

          {/* Prioridades */}
          <div>
            <p className="mb-2 text-xs font-semibold">Prioridades da obra</p>
            <div className="flex flex-wrap gap-2">
              {PRIORITY_OPTIONS.map((opt) => {
                const active = form.priorities.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => togglePriority(opt.id)}
                    className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-600"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Infraestrutura */}
          <div>
            <p className="mb-2 text-xs font-semibold">Infraestrutura disponível no local</p>
            <div className="flex flex-wrap gap-5 text-sm">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.has_water}
                  onChange={(e) => setForm({ ...form, has_water: e.target.checked })}
                  className="h-4 w-4 rounded accent-emerald-700"
                />
                <span>Água encanada</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.has_electricity}
                  onChange={(e) =>
                    setForm({ ...form, has_electricity: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-emerald-700"
                />
                <span>Energia elétrica</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.has_sanitation}
                  onChange={(e) =>
                    setForm({ ...form, has_sanitation: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-emerald-700"
                />
                <span>Saneamento / esgoto</span>
              </label>
            </div>
          </div>

          {errorMessage && (
            <p
              className="rounded-lg bg-red-50 p-3 text-xs font-medium text-red-800 dark:bg-red-950/40 dark:text-red-200"
              role="alert"
            >
              {errorMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>

            {mode === "create" && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void validateAndSubmit(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-700 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-500 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Criar e ir para Planejamento
              </button>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {mode === "create" ? "Criar obra" : "Salvar alterações"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
