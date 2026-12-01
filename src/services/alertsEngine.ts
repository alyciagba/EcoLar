import type { DiaryEntryRow } from "../repositories/diaryRepository";
import type { ProjectExpenseRow } from "../repositories/expensesRepository";
import type { ProjectRow, ProjectSummaryForRouting } from "../repositories/projectsRepository";
import type { StageSummaryItem } from "../repositories/stagesRepository";
import type { ProjectTaskRow } from "../repositories/tasksRepository";
import type { WeatherApiResponse } from "./weatherService";
import { formatBRL } from "../utils/formatters";

export type AlertType =
  | "meteorologico"
  | "financeiro"
  | "operacional"
  | "desperdicio"
  | "prazo"
  | "problema_tecnico";

export type AlertSeverity = "alta" | "media" | "baixa";

export type AlertSource =
  | "weather_api"
  | "financial_rule"
  | "diary"
  | "task"
  | "system";

export interface AlertCandidate {
  alert_type: AlertType;
  severity: AlertSeverity;
  source: AlertSource;
  title: string;
  explanation: string;
  recommended_action: string;
  dedup_key: string;
  source_diary_id: string | null;
  source_task_id: string | null;
  expires_at: string | null;
  metadata: Record<string, string | number | boolean | null>;
}

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  meteorologico: "Meteorológico",
  financeiro: "Financeiro",
  prazo: "Prazo",
  operacional: "Operacional",
  desperdicio: "Desperdício",
  problema_tecnico: "Problema técnico",
};

export const ALERT_SOURCE_LABELS: Record<AlertSource, string> = {
  weather_api: "Previsão Open-Meteo",
  financial_rule: "Regra Financeira",
  diary: "Diário da Obra",
  task: "Tarefas da Obra",
  system: "Monitoramento da Obra",
};

export const ALERT_SEVERITY_LABELS: Record<AlertSeverity, string> = {
  alta: "Alta",
  media: "Média",
  baixa: "Baixa",
};

/**
 * Avalia exclusivamente dados reais da obra ativa + previsão real da Open-Meteo
 * e retorna candidatos de alertas com dedup_key determinística.
 * Nunca cria alertas fictícios quando nenhuma condição real foi disparada.
 */
export function evaluateProjectAlerts(params: {
  project: ProjectRow;
  overview: ProjectSummaryForRouting;
  stages: StageSummaryItem[];
  tasks: ProjectTaskRow[];
  diaryEntries: DiaryEntryRow[];
  expenses: ProjectExpenseRow[];
  weather: WeatherApiResponse | null;
  todayIso?: string;
}): AlertCandidate[] {
  const { project, overview, stages, tasks, diaryEntries, expenses, weather } = params;
  const today = params.todayIso ?? new Date().toISOString().slice(0, 10);
  const candidates: AlertCandidate[] = [];

  // 1. ALERTAS METEOROLÓGICOS (Open-Meteo real: chuva >= 10 mm, prob >= 60% ou rajadas >= 40 km/h)
  if (weather && weather.available && Array.isArray(weather.daily)) {
    const horizon = weather.daily.slice(0, 3);
    for (const day of horizon) {
      const heavyRain = day.precipitation_mm >= 10;
      const highRainProb = day.precipitation_probability_pct >= 60;
      const strongWind = day.wind_gusts_max_kmh >= 40;

      if (!heavyRain && !highRainProb && !strongWind) continue;

      const severity: AlertSeverity =
        day.precipitation_mm >= 25 || day.wind_gusts_max_kmh >= 60
          ? "alta"
          : "media";

      const reasons: string[] = [];
      if (heavyRain || highRainProb) {
        reasons.push(
          `precipitação estimada de ${day.precipitation_mm.toFixed(1)} mm (${Math.round(
            day.precipitation_probability_pct
          )}% de probabilidade)`
        );
      }
      if (strongWind) {
        reasons.push(
          `rajadas de vento de até ${Math.round(day.wind_gusts_max_kmh)} km/h`
        );
      }

      candidates.push({
        alert_type: "meteorologico",
        severity,
        source: "weather_api",
        title: strongWind && !heavyRain
          ? `Rajadas de vento previstas em ${weather.location.city} (${day.date})`
          : `Chuva prevista em ${weather.location.city} (${day.date})`,
        explanation: `A previsão real Open-Meteo para ${day.date} (${day.condition_label}) indica ${reasons.join(" e ")}.`,
        recommended_action:
          "Proteja areia, cimento e madeira com lonas presas, verifique escoramentos e evite concretagem, impermeabilização ou pintura externa desprotegida nessa data.",
        dedup_key: `weather:${day.date}`,
        source_diary_id: null,
        source_task_id: null,
        expires_at: `${day.date}T23:59:59Z`,
        metadata: {
          date: day.date,
          city: weather.location.city,
          state_uf: weather.location.state_uf,
          precipitation_mm: day.precipitation_mm,
          precipitation_probability_pct: day.precipitation_probability_pct,
          wind_gusts_max_kmh: day.wind_gusts_max_kmh,
          condition_label: day.condition_label,
        },
      });
    }
  }

  // 2. ALERTAS FINANCEIROS (saldo negativo, etapa acima do previsto ou execução >= 90% desproporcional)
  const totalBudget = Number(overview.totalBudget ?? 0);
  const totalSpent = Number(overview.totalSpent ?? 0);
  const remainingBudget = Number(overview.remainingBudget ?? 0);
  const realProgressPct = Number(overview.realProgressPct ?? 0);

  if (totalBudget > 0 && remainingBudget < 0) {
    const excess = Math.abs(remainingBudget);
    candidates.push({
      alert_type: "financeiro",
      severity: "alta",
      source: "financial_rule",
      title: "Orçamento total da obra ultrapassado",
      explanation: `O total gasto real (${formatBRL(totalSpent)}) superou o orçamento planejado (${formatBRL(totalBudget)}) em ${formatBRL(excess)}.`,
      recommended_action:
        "Revise imediatamente os lançamentos em Gastos e Materiais, congele compras não essenciais e avalie replanejar o orçamento da obra.",
      dedup_key: "financial:total_over_budget",
      source_diary_id: null,
      source_task_id: null,
      expires_at: null,
      metadata: {
        total_budget: totalBudget,
        total_spent: totalSpent,
        excess_amount: excess,
      },
    });
  } else if (totalBudget > 0) {
    const executedPct = Math.round((totalSpent / totalBudget) * 100);
    if (executedPct >= 90 && realProgressPct < executedPct - 20) {
      candidates.push({
        alert_type: "financeiro",
        severity: "alta",
        source: "financial_rule",
        title: `Alto consumo do orçamento (${executedPct}%) frente ao progresso (${realProgressPct}%)`,
        explanation: `Você já utilizou ${executedPct}% do orçamento total (${formatBRL(totalSpent)} de ${formatBRL(totalBudget)}), mas o avanço físico ponderado está em ${realProgressPct}%.`,
        recommended_action:
          "Compare o saldo disponível com as etapas restantes e replaneje compras futuras para evitar falta de caixa antes da conclusão.",
        dedup_key: "financial:high_burn_low_progress",
        source_diary_id: null,
        source_task_id: null,
        expires_at: null,
        metadata: {
          executed_pct: executedPct,
          real_progress_pct: realProgressPct,
          remaining_budget: remainingBudget,
        },
      });
    }
  }

  for (const stage of stages) {
    if (stage.plannedAmount > 0 && stage.spentAmount > stage.plannedAmount) {
      const over = Math.round((stage.spentAmount - stage.plannedAmount) * 100) / 100;
      const pct = Math.round((stage.spentAmount / stage.plannedAmount) * 100);
      candidates.push({
        alert_type: "financeiro",
        severity: pct >= 115 ? "alta" : "media",
        source: "financial_rule",
        title: `Etapa "${stage.stageName}" acima do orçamento previsto`,
        explanation: `Os gastos reais da etapa (${formatBRL(stage.spentAmount)}) superaram o previsto (${formatBRL(stage.plannedAmount)}) em ${formatBRL(over)} (${pct}%).`,
        recommended_action:
          "Busque cotações comparativas nas próximas etapas para compensar o desvio ou ajuste o orçamento no planejamento.",
        dedup_key: `financial:stage_over:${stage.stageId}`,
        source_diary_id: null,
        source_task_id: null,
        expires_at: null,
        metadata: {
          stage_id: stage.stageId,
          stage_name: stage.stageName,
          planned_amount: stage.plannedAmount,
          spent_amount: stage.spentAmount,
          excess_amount: over,
        },
      });
    }
  }

  // 3. ALERTAS DE PRAZO (expected_end_date vencida ou tarefas abertas vencidas)
  if (
    project.expected_end_date &&
    project.expected_end_date < today &&
    realProgressPct < 100 &&
    project.status !== "concluida"
  ) {
    candidates.push({
      alert_type: "prazo",
      severity: "alta",
      source: "system",
      title: "Data prevista de término da obra ultrapassada",
      explanation: `A data prevista de término (${project.expected_end_date}) já passou e o progresso físico real está em ${realProgressPct}%.`,
      recommended_action:
        "Atualize o cronograma em Minhas Obras ou faça um replanejamento para ajustar prazos e prioridades das etapas pendentes.",
      dedup_key: `deadline:project_end:${project.expected_end_date}`,
      source_diary_id: null,
      source_task_id: null,
      expires_at: null,
      metadata: {
        expected_end_date: project.expected_end_date,
        real_progress_pct: realProgressPct,
      },
    });
  }

  const overdueTasks = tasks.filter(
    (t) =>
      (t.status === "pendente" || t.status === "em_andamento") &&
      t.due_date !== null &&
      t.due_date < today
  );

  for (const task of overdueTasks) {
    candidates.push({
      alert_type: "prazo",
      severity: task.priority === "alta" ? "alta" : "media",
      source: "task",
      title: `Tarefa com prazo vencido: ${task.title}`,
      explanation: `A atividade "${task.title}" tinha prazo para ${task.due_date} e ainda consta como ${task.status === "em_andamento" ? "em andamento" : "pendente"}.`,
      recommended_action:
        "Conclua a atividade em Acompanhamento da Obra (ou no Painel Inicial) caso já tenha sido feita, ou priorize sua execução com a equipe.",
      dedup_key: `deadline:task:${task.id}`,
      source_diary_id: null,
      source_task_id: task.id,
      expires_at: null,
      metadata: {
        task_id: task.id,
        due_date: task.due_date,
        priority: task.priority,
      },
    });
  }

  // 4. ALERTAS OPERACIONAIS (obra ativa sem plano, sem etapas ou sem infraestrutura básica)
  if (project.status === "em_andamento") {
    if (!overview.hasActivePlan) {
      candidates.push({
        alert_type: "operacional",
        severity: "media",
        source: "system",
        title: "Obra em andamento sem planejamento ativo",
        explanation:
          "Esta obra ainda não possui uma proposta de planejamento ativada, o que impede acompanhar desvios de prazo e previsto × realizado por etapa.",
        recommended_action:
          "Acesse a aba Planejamento, responda às 4 etapas e ative uma das 3 propostas personalizadas.",
        dedup_key: "operational:no_active_plan",
        source_diary_id: null,
        source_task_id: null,
        expires_at: null,
        metadata: { project_status: project.status },
      });
    } else if (stages.length === 0) {
      candidates.push({
        alert_type: "operacional",
        severity: "media",
        source: "system",
        title: "Nenhuma etapa estruturada para acompanhamento",
        explanation:
          "A obra está em andamento, mas não há etapas cadastradas em project_stages para calcular o progresso real ponderado.",
        recommended_action:
          "Revise ou replaneje a obra em Planejamento para gerar a estrutura de etapas e pesos.",
        dedup_key: "operational:no_stages",
        source_diary_id: null,
        source_task_id: null,
        expires_at: null,
        metadata: { stages_count: 0 },
      });
    }

    const missingInfra: string[] = [];
    if (!project.has_water) missingInfra.push("água");
    if (!project.has_electricity) missingInfra.push("energia");
    if (!project.has_sanitation) missingInfra.push("saneamento");

    if (missingInfra.length > 0) {
      candidates.push({
        alert_type: "operacional",
        severity: "media",
        source: "system",
        title: `Infraestrutura pendente no canteiro (${missingInfra.join(", ")})`,
        explanation: `A obra em andamento está cadastrada sem disponibilidade inicial de: ${missingInfra.join(", ")}.`,
        recommended_action:
          "Garanta providências provisórias ou definitivas para essa infraestrutura antes de avançar para etapas dependentes e atualize o cadastro em Minhas Obras quando regularizar.",
        dedup_key: `operational:missing_infra:${missingInfra.join("-")}`,
        source_diary_id: null,
        source_task_id: null,
        expires_at: null,
        metadata: {
          has_water: project.has_water,
          has_electricity: project.has_electricity,
          has_sanitation: project.has_sanitation,
        },
      });
    }
  }

  // 5. ALERTAS DE DESPERDÍCIO (Diário com perceived_waste = 'alto' ou gastos manuais high_waste_risk)
  const highWasteDiaries = diaryEntries.filter((e) => e.perceived_waste === "alto");
  for (const entry of highWasteDiaries) {
    candidates.push({
      alert_type: "desperdicio",
      severity: "alta",
      source: "diary",
      title: `Desperdício alto registrado em ${entry.stage_label}`,
      explanation: `No Diário de ${entry.entry_date}, foi informado nível alto de desperdício na etapa "${entry.stage_label}"${
        entry.materials_description ? ` (${entry.materials_description})` : ""
      }.`,
      recommended_action:
        "Padronize dosagem de argamassa com balde medidor, revise proteção de estoque (lona/estrados) e fracione os próximos pedidos de insumos.",
      dedup_key: `waste:diary:${entry.id}`,
      source_diary_id: entry.id,
      source_task_id: null,
      expires_at: null,
      metadata: {
        diary_entry_id: entry.id,
        entry_date: entry.entry_date,
        stage_label: entry.stage_label,
      },
    });
  }

  const highWasteManualExpenses = expenses.filter(
    (e) => e.origin === "manual" && Boolean(e.high_waste_risk)
  );
  for (const exp of highWasteManualExpenses) {
    candidates.push({
      alert_type: "desperdicio",
      severity: "media",
      source: "financial_rule",
      title: `Compra com alto risco de perda: ${exp.description}`,
      explanation: `O lançamento manual de ${formatBRL(Number(exp.amount_paid))} (${exp.expense_date} · ${exp.stage_label}) foi sinalizado com alto risco de desperdício.`,
      recommended_action:
        "Confira o armazenamento imediato deste material em local seco e protegido e acompanhe o consumo diário para evitar sobras inutilizadas.",
      dedup_key: `waste:expense:${exp.id}`,
      source_diary_id: null,
      source_task_id: null,
      expires_at: null,
      metadata: {
        expense_id: exp.id,
        amount_paid: Number(exp.amount_paid),
        stage_label: exp.stage_label,
      },
    });
  }

  // 6. ALERTAS DE PROBLEMA TÉCNICO (registros recentes do Diário com problems_found preenchido)
  const problemEntries = diaryEntries
    .filter(
      (e) =>
        e.problems_found.trim().length > 0 &&
        e.problems_found.trim().toLowerCase() !== "nenhum"
    )
    .slice(0, 5);

  for (const entry of problemEntries) {
    candidates.push({
      alert_type: "problema_tecnico",
      severity: "alta",
      source: "diary",
      title: `Ocorrência técnica registrada em ${entry.stage_label}`,
      explanation: `Em ${entry.entry_date}, foi registrado no Diário: "${entry.problems_found.trim()}".`,
      recommended_action:
        "Inspecione e corrija a ocorrência antes de liberar etapas dependentes; em caso de dúvida estrutural ou hidráulica, consulte profissional habilitado.",
      dedup_key: `problem:diary:${entry.id}`,
      source_diary_id: entry.id,
      source_task_id: null,
      expires_at: null,
      metadata: {
        diary_entry_id: entry.id,
        entry_date: entry.entry_date,
        stage_label: entry.stage_label,
      },
    });
  }

  return candidates;
}
