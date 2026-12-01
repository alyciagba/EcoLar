import type { DiaryEntryRow } from "../repositories/diaryRepository";
import type { ProjectExpenseRow } from "../repositories/expensesRepository";
import type { ProjectImprovementRow } from "../repositories/improvementsRepository";
import type { StageSummaryItem } from "../repositories/stagesRepository";

export interface CategorySpendItem {
  category: string;
  totalAmount: number;
  count: number;
  sharePct: number;
}

export interface StageVarianceItem {
  stageId: string;
  stageName: string;
  plannedAmount: number;
  spentAmount: number;
  varianceAmount: number; // planned - spent (positivo = abaixo do previsto; negativo = acima)
  spentPct: number;
  isOverBudget: boolean;
}

export interface WasteRealSummary {
  totalDiaryEntries: number;
  byLevel: {
    nenhum: number;
    baixo: number;
    medio: number;
    alto: number;
  };
  highWasteExpensesCount: number;
  highWasteExpensesTotal: number;
}

export interface RealImpactData {
  totalBudget: number;
  totalSpent: number;
  remainingBudget: number;
  executedPct: number;
  manualExpensesCount: number;
  diaryExpensesCount: number;
  stageVariances: StageVarianceItem[];
  overBudgetStagesCount: number;
  wasteSummary: WasteRealSummary;
  recordedSavingsTotal: number;
  recordedSavingsCount: number;
}

export interface EstimatedImprovementSummary {
  adoptedCount: number;
  implementedCount: number;
  activeCount: number;
  estimatedCostTotal: number;
  estimatedSavingsTotal: number;
  co2AvoidedKgTotal: number;
  waterSavedLitersTotal: number;
  wasteAvoidedKgTotal: number;
  items: ProjectImprovementRow[];
}

export interface ConsolidatedImpactReport {
  real: RealImpactData;
  estimated: EstimatedImprovementSummary;
}

export function aggregateExpensesByCategory(
  expenses: ProjectExpenseRow[]
): CategorySpendItem[] {
  const map = new Map<string, { total: number; count: number }>();
  let grandTotal = 0;

  for (const exp of expenses) {
    const amount = Number(exp.amount_paid ?? 0);
    grandTotal += amount;
    const prev = map.get(exp.category) ?? { total: 0, count: 0 };
    map.set(exp.category, {
      total: Math.round((prev.total + amount) * 100) / 100,
      count: prev.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([category, info]) => ({
      category,
      totalAmount: info.total,
      count: info.count,
      sharePct:
        grandTotal > 0 ? Math.round((info.total / grandTotal) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount);
}

/**
 * Calcula estritamente separados:
 * - Bloco 1 (real): somente fatos registrados no banco (gastos, saldo, variação por etapa, desperdício do Diário e recorded_savings).
 * - Bloco 2 (estimated): somente estimativas das melhorias adotadas ou implementadas em project_improvements, preservando premissas.
 */
export function buildConsolidatedImpactReport(params: {
  totalBudget: number;
  expenses: ProjectExpenseRow[];
  stages: StageSummaryItem[];
  diaryEntries: DiaryEntryRow[];
  improvements: ProjectImprovementRow[];
}): ConsolidatedImpactReport {
  const { totalBudget, expenses, stages, diaryEntries, improvements } = params;

  const totalSpent =
    Math.round(
      expenses.reduce((acc, e) => acc + Number(e.amount_paid ?? 0), 0) * 100
    ) / 100;
  const remainingBudget = Math.round((totalBudget - totalSpent) * 100) / 100;
  const executedPct =
    totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 1000) / 10 : 0;

  const manualExpensesCount = expenses.filter((e) => e.origin === "manual").length;
  const diaryExpensesCount = expenses.filter((e) => e.origin === "diary").length;

  const stageVariances: StageVarianceItem[] = stages.map((st) => {
    const variance = Math.round((st.plannedAmount - st.spentAmount) * 100) / 100;
    return {
      stageId: st.stageId,
      stageName: st.stageName,
      plannedAmount: st.plannedAmount,
      spentAmount: st.spentAmount,
      varianceAmount: variance,
      spentPct: st.spentPct,
      isOverBudget: st.plannedAmount > 0 && st.spentAmount > st.plannedAmount,
    };
  });

  const byLevel = { nenhum: 0, baixo: 0, medio: 0, alto: 0 };
  for (const entry of diaryEntries) {
    if (entry.perceived_waste === "alto") byLevel.alto += 1;
    else if (entry.perceived_waste === "medio") byLevel.medio += 1;
    else if (entry.perceived_waste === "baixo") byLevel.baixo += 1;
    else byLevel.nenhum += 1;
  }

  const highWasteExpenses = expenses.filter((e) => Boolean(e.high_waste_risk));
  const highWasteExpensesTotal =
    Math.round(
      highWasteExpenses.reduce((acc, e) => acc + Number(e.amount_paid ?? 0), 0) * 100
    ) / 100;

  const activeImprovements = improvements.filter(
    (imp) => imp.status === "adotada" || imp.status === "implementada"
  );
  const adoptedCount = improvements.filter((i) => i.status === "adotada").length;
  const implementedCount = improvements.filter(
    (i) => i.status === "implementada"
  ).length;

  const recordedList = improvements.filter(
    (i) =>
      i.status === "implementada" &&
      i.recorded_savings !== null &&
      Number(i.recorded_savings) > 0
  );
  const recordedSavingsTotal =
    Math.round(
      recordedList.reduce((acc, i) => acc + Number(i.recorded_savings ?? 0), 0) * 100
    ) / 100;

  const estimatedCostTotal =
    Math.round(
      activeImprovements.reduce((acc, i) => acc + Number(i.estimated_cost ?? 0), 0) *
        100
    ) / 100;
  const estimatedSavingsTotal =
    Math.round(
      activeImprovements.reduce(
        (acc, i) => acc + Number(i.estimated_savings ?? 0),
        0
      ) * 100
    ) / 100;
  const co2AvoidedKgTotal = activeImprovements.reduce(
    (acc, i) => acc + Math.round(Number(i.co2_avoided_kg ?? 0)),
    0
  );
  const waterSavedLitersTotal = activeImprovements.reduce(
    (acc, i) => acc + Math.round(Number(i.water_saved_liters ?? 0)),
    0
  );
  const wasteAvoidedKgTotal = activeImprovements.reduce(
    (acc, i) => acc + Math.round(Number(i.waste_avoided_kg ?? 0)),
    0
  );

  return {
    real: {
      totalBudget,
      totalSpent,
      remainingBudget,
      executedPct,
      manualExpensesCount,
      diaryExpensesCount,
      stageVariances,
      overBudgetStagesCount: stageVariances.filter((s) => s.isOverBudget).length,
      wasteSummary: {
        totalDiaryEntries: diaryEntries.length,
        byLevel,
        highWasteExpensesCount: highWasteExpenses.length,
        highWasteExpensesTotal,
      },
      recordedSavingsTotal,
      recordedSavingsCount: recordedList.length,
    },
    estimated: {
      adoptedCount,
      implementedCount,
      activeCount: activeImprovements.length,
      estimatedCostTotal,
      estimatedSavingsTotal,
      co2AvoidedKgTotal,
      waterSavedLitersTotal,
      wasteAvoidedKgTotal,
      items: activeImprovements,
    },
  };
}
