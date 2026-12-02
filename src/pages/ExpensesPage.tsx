import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Info,
  Loader2,
  Plus,
  Receipt,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import {
  COMMON_UNITS,
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABEL_MAP,
  createManualExpense,
  deleteManualExpense,
  listProjectExpenses,
  updateManualExpense,
  type ExpenseCategory,
  type ManualExpenseInput,
  type ProjectExpenseRow,
} from "../repositories/expensesRepository";
import {
  listProjectStageSummaries,
  type StageSummaryItem,
} from "../repositories/stagesRepository";
import { aggregateExpensesByCategory } from "../services/impactCalculator";
import { formatBRL, STAGE_OPTIONS } from "../utils/formatters";
import {
  formatCurrencyInput,
  formatDecimalInput,
  isZeroLikeInput,
  parseCurrencyInput,
  parseDecimalInput,
  sanitizeDecimalInput,
} from "../utils/numericInput";
import { CurrencyInput } from "../components/common/CurrencyInput";
import { StyledSelect } from "../components/common/StyledSelect";

function buildEmptyForm(stages: StageSummaryItem[]): ManualExpenseInput {
  const activeStage =
    stages.find((s) => s.status === "em_andamento") ??
    stages.find((s) => s.status === "nao_iniciada") ??
    stages[0] ??
    null;

  return {
    expense_date: new Date().toISOString().slice(0, 10),
    description: "",
    supplier: "",
    amount_paid: 0,
    quantity: null,
    unit: "",
    category: "Alvenaria",
    stage_id: activeStage?.stageId ?? null,
    stage_label: activeStage?.stageName ?? STAGE_OPTIONS[0],
    high_waste_risk: false,
  };
}

function buildFormFromExpense(row: ProjectExpenseRow): ManualExpenseInput {
  return {
    expense_date: row.expense_date,
    description: row.description,
    supplier: row.supplier ?? "",
    amount_paid: Number(row.amount_paid),
    quantity: row.quantity !== null ? Number(row.quantity) : null,
    unit: row.unit ?? "",
    category: (row.category as ExpenseCategory) || "Outros",
    stage_id: row.stage_id,
    stage_label: row.stage_label,
    high_waste_risk: Boolean(row.high_waste_risk),
  };
}

export function ExpensesPage() {
  const { user, activeProject, refreshAccountState } = useAuth();

  const [expenses, setExpenses] = useState<ProjectExpenseRow[]>([]);
  const [stages, setStages] = useState<StageSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [originFilter, setOriginFilter] = useState<"todos" | "manual" | "diary">("todos");
  const [categoryFilter, setCategoryFilter] = useState<string>("todas");

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<ProjectExpenseRow | null>(null);
  const [form, setForm] = useState<ManualExpenseInput>(() => buildEmptyForm([]));
  const [amountInput, setAmountInput] = useState("");
  const [quantityInput, setQuantityInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user || !activeProject) {
      setExpenses([]);
      setStages([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [expRows, stageRows] = await Promise.all([
        listProjectExpenses(activeProject.id, user.id),
        listProjectStageSummaries(activeProject.id, user.id),
      ]);
      setExpenses(expRows);
      setStages(stageRows);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar os gastos da obra."
      );
    } finally {
      setLoading(false);
    }
  }, [user, activeProject?.id]);

  useEffect(() => {
    setNotice(null);
    setFormOpen(false);
    setEditingRow(null);
    void loadData();
  }, [loadData]);

  const refreshAll = async () => {
    await Promise.all([loadData(), refreshAccountState()]);
  };

  const openCreateForm = () => {
    setEditingRow(null);
    setForm(buildEmptyForm(stages));
    setAmountInput("");
    setQuantityInput("");
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (row: ProjectExpenseRow) => {
    if (row.origin !== "manual") return;
    setEditingRow(row);
    setForm(buildFormFromExpense(row));
    setAmountInput(formatCurrencyInput(Number(row.amount_paid), { emptyOnZero: true }));
    setQuantityInput(
      row.quantity !== null
        ? formatDecimalInput(Number(row.quantity), { emptyOnZero: true })
        : ""
    );
    setFormError(null);
    setFormOpen(true);
  };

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !activeProject) return;
    setFormError(null);

    const parsedAmount = parseCurrencyInput(amountInput);
    if (parsedAmount === null || parsedAmount <= 0) {
      setFormError("Informe um valor pago maior que zero.");
      return;
    }

    const parsedQty =
      quantityInput.trim().length > 0 ? parseDecimalInput(quantityInput) : null;
    if (quantityInput.trim().length > 0 && (parsedQty === null || parsedQty <= 0)) {
      setFormError("A quantidade deve ser maior que zero.");
      return;
    }

    setSubmitting(true);
    try {
      const input: ManualExpenseInput = {
        ...form,
        amount_paid: parsedAmount,
        quantity: parsedQty,
      };
      if (editingRow) {
        await updateManualExpense({
          userId: user.id,
          projectId: activeProject.id,
          expenseId: editingRow.id,
          input,
        });
        setNotice("Compra manual atualizada com sucesso.");
      } else {
        await createManualExpense({
          userId: user.id,
          projectId: activeProject.id,
          input,
        });
        setNotice("Compra manual registrada em Gastos e Materiais.");
      }
      setFormOpen(false);
      setEditingRow(null);
      await refreshAll();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Não foi possível salvar o lançamento."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (row: ProjectExpenseRow) => {
    if (!user || !activeProject || row.origin !== "manual") return;
    setDeletingId(row.id);
    try {
      await deleteManualExpense({
        userId: user.id,
        projectId: activeProject.id,
        expenseId: row.id,
      });
      setConfirmDeleteId(null);
      setNotice("Compra manual excluída com sucesso.");
      await refreshAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível excluir o lançamento."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const categorySummary = useMemo(
    () => aggregateExpensesByCategory(expenses),
    [expenses]
  );

  const filteredExpenses = useMemo(() => {
    return expenses.filter((row) => {
      if (originFilter !== "todos" && row.origin !== originFilter) return false;
      if (categoryFilter !== "todas" && row.category !== categoryFilter) return false;
      return true;
    });
  }, [expenses, originFilter, categoryFilter]);

  if (!activeProject || !user) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
        <Wallet className="mx-auto h-9 w-9 text-emerald-700 dark:text-emerald-400" />
        <h1 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          Nenhuma obra ativa selecionada
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Crie ou selecione uma obra ativa para registrar compras de materiais, controlar o
          saldo e acompanhar Previsto × Realizado por etapa.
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

  const totalBudget = activeProject.totalBudget;
  const totalSpent = activeProject.totalSpent;
  const remainingBudget = activeProject.remainingBudget;
  const executedPct =
    totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 1000) / 10 : 0;
  const isOverTotalBudget = totalBudget > 0 && remainingBudget < 0;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            Gastos e Materiais · Fonte Financeira Única
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {activeProject.name}
          </h1>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
        >
          <Plus className="h-4 w-4" />
          Registrar compra manual
        </button>
      </header>

      {/* Nota clara sobre origem Diário vs Compras detalhadas */}
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <p className="leading-relaxed">
          Lançamentos marcados como <strong>Diário da Obra</strong> representam o gasto
          consolidado de um registro diário e devem ser editados no próprio Diário. Para
          compras detalhadas por item, quantidade e fornecedor, utilize o cadastro manual nesta
          tela.
        </p>
      </div>

      {/* Resumo financeiro real */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Orçamento planejado</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatBRL(totalBudget)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total gasto real</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatBRL(totalSpent)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {expenses.length} lançamento(s) consolidado(s)
          </p>
        </div>

        <div
          className={`rounded-2xl border p-5 shadow-sm ${
            isOverTotalBudget
              ? "border-red-200 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30"
              : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          }`}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Saldo disponível</p>
          <p
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              isOverTotalBudget
                ? "text-red-700 dark:text-red-400"
                : "text-emerald-700 dark:text-emerald-400"
            }`}
          >
            {formatBRL(remainingBudget)}
          </p>
          {isOverTotalBudget && (
            <p className="mt-1 text-[11px] font-semibold text-red-700 dark:text-red-400">
              Acima do orçamento planejado
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Percentual executado</p>
          <p
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              executedPct > 100
                ? "text-red-700 dark:text-red-400"
                : "text-slate-900 dark:text-slate-100"
            }`}
          >
            {executedPct}%
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full ${
                executedPct > 100
                  ? "bg-red-600"
                  : executedPct >= 85
                  ? "bg-amber-500"
                  : "bg-emerald-600"
              }`}
              style={{ width: `${Math.min(100, Math.max(0, executedPct))}%` }}
            />
          </div>
        </div>
      </section>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* Formulário de compra manual */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm dark:border-emerald-900/60 dark:bg-slate-900 sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {editingRow ? "Editar compra manual" : "Nova compra manual"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingRow(null);
              }}
              aria-label="Fechar formulário"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="exp-desc"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Descrição do material ou serviço *
              </label>
              <input
                id="exp-desc"
                type="text"
                required
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Ex.: Cimento CP-II 50kg, Tijolo cerâmico 9 furos, Frete de areia"
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="exp-date"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Data da compra *
              </label>
              <input
                id="exp-date"
                type="date"
                required
                value={form.expense_date}
                onChange={(e) => setForm((p) => ({ ...p, expense_date: e.target.value }))}
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="exp-amount"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Valor pago *
              </label>
              <CurrencyInput
                id="exp-amount"
                value={amountInput}
                onValueChange={setAmountInput}
                placeholder="Ex.: 1.250,00"
              />
            </div>

            <div>
              <label
                htmlFor="exp-category"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Categoria *
              </label>
              <StyledSelect
                id="exp-category"
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value as ExpenseCategory }))
                }
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div>
              <label
                htmlFor="exp-stage"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Etapa relacionada *
              </label>
              <StyledSelect
                id="exp-stage"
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
                htmlFor="exp-supplier"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Fornecedor (opcional)
              </label>
              <input
                id="exp-supplier"
                type="text"
                value={form.supplier}
                onChange={(e) => setForm((p) => ({ ...p, supplier: e.target.value }))}
                placeholder="Ex.: Depósito Central"
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-slate-600 md:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="exp-qty"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Quantidade (opcional)
              </label>
              <input
                id="exp-qty"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={quantityInput}
                onFocus={() => {
                  if (isZeroLikeInput(quantityInput)) setQuantityInput("");
                }}
                onBlur={() => {
                  const parsed = parseDecimalInput(quantityInput);
                  if (parsed !== null && parsed > 0) {
                    setQuantityInput(formatDecimalInput(parsed));
                  }
                }}
                onChange={(e) => setQuantityInput(sanitizeDecimalInput(e.target.value))}
                placeholder="Ex.: 20 ou 2,5"
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 font-mono text-base tabular-nums text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-slate-600 md:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="exp-unit"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Unidade (opcional)
              </label>
              <input
                id="exp-unit"
                list="common-expense-units"
                type="text"
                value={form.unit}
                onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                placeholder="Ex.: saco, m³, un"
                className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:text-sm"
              />
              <datalist id="common-expense-units">
                {COMMON_UNITS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(form.high_waste_risk)}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, high_waste_risk: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 accent-amber-600"
                />
                <span>
                  Marcar como item com alto risco de desperdício ou perda (perecível / frágil)
                </span>
              </label>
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

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingRow(null);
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
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingRow ? "Salvar alterações" : "Salvar compra"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex min-h-52 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-700 dark:text-emerald-400" />
            <span>Carregando dados financeiros...</span>
          </div>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <p className="font-semibold">Erro ao carregar gastos</p>
          <p className="mt-1 text-xs">{error}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="mt-4 inline-flex min-h-9 cursor-pointer items-center rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <>
          {/* Visão consolidada: Previsto x Realizado por etapa + Gastos por categoria */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Previsto x Realizado por etapa */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Previsto × Realizado por etapa
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Consolidado automaticamente pela view{" "}
                <code className="font-mono">v_project_stage_summary</code>.
              </p>

              {stages.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800">
                  Ative um planejamento para visualizar a divisão prevista por etapa.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {stages.map((st) => {
                    const isOver = st.plannedAmount > 0 && st.spentAmount > st.plannedAmount;
                    return (
                      <div
                        key={st.stageId}
                        className={`rounded-xl border p-3 text-xs ${
                          isOver
                            ? "border-red-200 bg-red-50/50 dark:border-red-900/60 dark:bg-red-950/20"
                            : "border-slate-200 dark:border-slate-800"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {st.sortOrder + 1}. {st.stageName}
                          </span>
                          {isOver && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-800 dark:bg-red-950/60 dark:text-red-300">
                              <AlertTriangle className="h-3 w-3" />
                              Acima do previsto
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="text-slate-600 dark:text-slate-400">
                            Previsto: <strong>{formatBRL(st.plannedAmount)}</strong>
                          </span>
                          <span
                            className={
                              isOver
                                ? "font-bold text-red-700 dark:text-red-400"
                                : "text-slate-800 dark:text-slate-200"
                            }
                          >
                            Realizado: <strong>{formatBRL(st.spentAmount)}</strong> (
                            {st.spentPct}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              isOver ? "bg-red-600" : "bg-emerald-600"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, st.spentPct))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Gastos por categoria */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Gastos por categoria
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Soma real de compras manuais e registros consolidados do Diário.
              </p>

              {categorySummary.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800">
                  Nenhum gasto registrado ainda nesta obra.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {categorySummary.map((cat) => (
                    <div key={cat.category} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {EXPENSE_CATEGORY_LABEL_MAP[cat.category] ?? cat.category}{" "}
                          <span className="font-normal text-slate-500">({cat.count})</span>
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {formatBRL(cat.totalAmount)} · {cat.sharePct}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                          style={{ width: `${Math.min(100, Math.max(3, cat.sharePct))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Listagem completa de lançamentos */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                <Receipt className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                Lançamentos financeiros ({filteredExpenses.length})
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    ["todos", "Todos"],
                    ["manual", "Compras manuais"],
                    ["diary", "Diário da Obra"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setOriginFilter(key)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      originFilter === key
                        ? "border-emerald-600 bg-emerald-700 text-white dark:bg-emerald-600"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}

                <StyledSelect
                  variant="pill"
                  aria-label="Filtrar por categoria"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="todas">Todas as categorias</option>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </StyledSelect>
              </div>
            </div>

            {filteredExpenses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Nenhum lançamento encontrado para os filtros selecionados.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredExpenses.map((row) => {
                  const isDiary = row.origin === "diary";

                  return (
                    <li key={row.id} className="py-4 first:pt-1 last:pb-1">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {row.expense_date}
                            </span>
                            {isDiary ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                                <BookOpen className="h-3 w-3" />
                                Diário da Obra
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                Compra manual
                              </span>
                            )}
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {EXPENSE_CATEGORY_LABEL_MAP[row.category] ?? row.category}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              · {row.stage_label}
                            </span>
                            {row.high_waste_risk && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                <AlertTriangle className="h-3 w-3" />
                                Risco de desperdício
                              </span>
                            )}
                          </div>

                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {row.description}
                          </p>

                          {(row.supplier || row.quantity !== null) && (
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              {row.quantity !== null
                                ? `Quantidade: ${row.quantity}${row.unit ? ` ${row.unit}` : ""}`
                                : null}
                              {row.quantity !== null && row.supplier ? " · " : null}
                              {row.supplier ? `Fornecedor: ${row.supplier}` : null}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                          <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                            {formatBRL(Number(row.amount_paid))}
                          </p>

                          {isDiary ? (
                            <Link
                              to={`/app/acompanhamento?tab=diario&editEntryId=${row.diary_entry_id ?? ""}`}
                              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-900 transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
                            >
                              Editar no Diário
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditForm(row)}
                                aria-label="Editar compra manual"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteId(
                                    confirmDeleteId === row.id ? null : row.id
                                  )
                                }
                                aria-label="Excluir compra manual"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {!isDiary && confirmDeleteId === row.id && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                          <span>Confirmar exclusão desta compra manual?</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={deletingId === row.id}
                              className="cursor-pointer rounded-lg border border-red-300 px-2.5 py-1 font-semibold"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(row)}
                              disabled={deletingId === row.id}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-red-700 px-2.5 py-1 font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                            >
                              {deletingId === row.id && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              Excluir
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
