import type { DiaryEntryRow } from "../repositories/diaryRepository";
import type { ProjectRow, ProjectSummaryForRouting } from "../repositories/projectsRepository";
import type { StageSummaryItem } from "../repositories/stagesRepository";
import type {
  ProjectTaskRow,
  TaskCategory,
  TaskPriority,
} from "../repositories/tasksRepository";
import { formatBRL, GOAL_LABELS } from "../utils/formatters";

export type AssistantFocusKey =
  | "proximas_atividades"
  | "organizacao"
  | "materiais"
  | "sustentabilidade"
  | "economia"
  | "problemas";

export const ASSISTANT_FOCUS_LABELS: Record<AssistantFocusKey, string> = {
  proximas_atividades: "Próximas atividades",
  organizacao: "Organização da execução",
  materiais: "Cuidados com materiais",
  sustentabilidade: "Sustentabilidade prática",
  economia: "Economia e orçamento",
  problemas: "Atenção a problemas relatados",
};

export const ASSISTANT_TECHNICAL_DISCLAIMER =
  "As orientações deste painel são de apoio à organização e ao acompanhamento da obra com base nos dados que você registrou. Elas não constituem laudo técnico nem substituem engenheiro(a), arquiteto(a) ou profissional habilitado.";

export interface ContextualGuidanceItem {
  id: string;
  focus: AssistantFocusKey;
  severity: "alta" | "media" | "informativa";
  title: string;
  contextBasis: string;
  recommendation: string;
  suggestedTask: {
    title: string;
    description: string;
    category: TaskCategory;
    priority: TaskPriority;
    stage_id: string | null;
  };
}

export function buildContextualGuidance(params: {
  project: ProjectRow;
  overview: ProjectSummaryForRouting;
  stages: StageSummaryItem[];
  tasks: ProjectTaskRow[];
  diaryEntries: DiaryEntryRow[];
  todayIso?: string;
}): ContextualGuidanceItem[] {
  const { project, overview, stages, tasks, diaryEntries } = params;
  const today = params.todayIso ?? new Date().toISOString().slice(0, 10);

  const items: ContextualGuidanceItem[] = [];

  const activeStage =
    stages.find((s) => s.status === "em_andamento") ??
    stages.find((s) => s.status === "nao_iniciada") ??
    stages[stages.length - 1] ??
    null;

  const pendingTasks = tasks.filter(
    (t) => t.status === "pendente" || t.status === "em_andamento"
  );
  const overdueTasks = pendingTasks.filter(
    (t) => t.due_date && t.due_date < today
  );

  // 1. Problemas relatados no Diário
  const entriesWithProblems = diaryEntries.filter(
    (e) =>
      e.problems_found.trim().length > 0 &&
      e.problems_found.trim().toLowerCase() !== "nenhum"
  );
  if (entriesWithProblems.length > 0) {
    const latestProblem = entriesWithProblems[0];
    items.push({
      id: `problem-${latestProblem.id}`,
      focus: "problemas",
      severity: "alta",
      title: `Resolver ocorrência registrada em ${latestProblem.stage_label}`,
      contextBasis: `No Diário de ${latestProblem.entry_date}, você relatou: "${latestProblem.problems_found.trim()}".`,
      recommendation:
        "Priorize a correção dessa ocorrência antes de avançar para a próxima frente de serviço para evitar retrabalho e custo acumulado.",
      suggestedTask: {
        title: `Tratar ocorrência: ${latestProblem.stage_label}`,
        description: `Verificar e resolver o problema registrado no Diário (${latestProblem.entry_date}): ${latestProblem.problems_found.trim()}.`,
        category: "decisao",
        priority: "alta",
        stage_id: latestProblem.stage_id ?? activeStage?.stageId ?? null,
      },
    });
  }

  // 2. Desperdício médio ou alto registrado no Diário
  const highWasteEntries = diaryEntries.filter(
    (e) => e.perceived_waste === "alto" || e.perceived_waste === "medio"
  );
  if (highWasteEntries.length > 0) {
    const latestWaste = highWasteEntries[0];
    items.push({
      id: `waste-${latestWaste.id}`,
      focus: "materiais",
      severity: latestWaste.perceived_waste === "alto" ? "alta" : "media",
      title: "Padronizar preparo e estoque para conter perdas no canteiro",
      contextBasis: `Você registrou nível de desperdício "${latestWaste.perceived_waste}" em ${latestWaste.entry_date} (${latestWaste.stage_label}).`,
      recommendation:
        "Use balde medidor para argamassa, cubra areia com lona presa, mantenha cimento sobre estrados e faça pedidos fracionados para 7 a 10 dias.",
      suggestedTask: {
        title: `Revisar controle de desperdício em ${latestWaste.stage_label}`,
        description:
          "Implantar medição padronizada de traço e conferir proteção de estoque (lona na areia e estrados para cimento).",
        category: "economia",
        priority: "alta",
        stage_id: latestWaste.stage_id ?? activeStage?.stageId ?? null,
      },
    });
  }

  // 3. Clima chuvoso ou vento forte observado no Diário
  const badWeatherEntries = diaryEntries.filter(
    (e) => e.weather_observed === "chuvoso" || e.weather_observed === "vento_forte"
  );
  if (badWeatherEntries.length > 0) {
    const latestWeather = badWeatherEntries[0];
    items.push({
      id: `weather-${latestWeather.id}`,
      focus: "materiais",
      severity: "media",
      title: "Proteger materiais e serviços expostos contra chuva e vento",
      contextBasis: `Registro recente no Diário (${latestWeather.entry_date}) indicou condição climática "${latestWeather.weather_observed === "chuvoso" ? "chuvoso" : "vento forte"}".`,
      recommendation:
        "Reagende pintura externa, reboco de fachada ou concretagem desprotegida quando houver chuva ativa e confira lonas e escoramentos no fim do expediente.",
      suggestedTask: {
        title: "Conferir proteção de materiais contra chuva no canteiro",
        description:
          "Garantir cobertura seca para cimento, cal, madeira e areia, além de drenagem provisória em valas.",
        category: "clima",
        priority: "alta",
        stage_id: activeStage?.stageId ?? null,
      },
    });
  }

  // 4. Saúde orçamentária e etapas acima do previsto
  const overBudgetStage = stages.find(
    (s) => s.plannedAmount > 0 && s.spentAmount > s.plannedAmount
  );
  if (overBudgetStage) {
    const excess = overBudgetStage.spentAmount - overBudgetStage.plannedAmount;
    items.push({
      id: `budget-stage-${overBudgetStage.stageId}`,
      focus: "economia",
      severity: "alta",
      title: `Etapa "${overBudgetStage.stageName}" ultrapassou o previsto`,
      contextBasis: `Foram gastos ${formatBRL(overBudgetStage.spentAmount)} contra ${formatBRL(overBudgetStage.plannedAmount)} planejados (+${formatBRL(excess)}).`,
      recommendation:
        "Compare ao menos 3 cotações nas próximas compras e avalie se será necessário reequilibrar o orçamento nas etapas seguintes ou replanejar.",
      suggestedTask: {
        title: `Revisar orçamento após desvio em ${overBudgetStage.stageName}`,
        description: `Rever compras futuras e buscar economia compensatória de ${formatBRL(excess)} nas próximas etapas.`,
        category: "economia",
        priority: "alta",
        stage_id: overBudgetStage.stageId,
      },
    });
  } else if (overview.totalBudget > 0 && overview.totalSpent / overview.totalBudget >= 0.8) {
    const usedPct = Math.round((overview.totalSpent / overview.totalBudget) * 100);
    items.push({
      id: "budget-high-utilization",
      focus: "economia",
      severity: usedPct >= 95 ? "alta" : "media",
      title: `Atenção ao saldo: ${usedPct}% do orçamento total já utilizado`,
      contextBasis: `Gasto acumulado de ${formatBRL(overview.totalSpent)} sobre orçamento total de ${formatBRL(overview.totalBudget)} (saldo de ${formatBRL(overview.remainingBudget)}) com progresso real em ${overview.realProgressPct}%.`,
      recommendation:
        "Priorize itens indispensáveis da etapa atual e evite antecipar acabamentos antes de garantir a conclusão da infraestrutura.",
      suggestedTask: {
        title: "Consolidar cotações prioritárias com o saldo restante",
        description: `Listar compras essenciais para fechar a obra dentro do saldo disponível de ${formatBRL(overview.remainingBudget)}.`,
        category: "compra",
        priority: "alta",
        stage_id: activeStage?.stageId ?? null,
      },
    });
  }

  // 5. Tarefas atrasadas ou próximas atividades da etapa atual
  if (overdueTasks.length > 0) {
    items.push({
      id: "overdue-tasks",
      focus: "proximas_atividades",
      severity: "alta",
      title: `Você tem ${overdueTasks.length} tarefa(s) com prazo vencido`,
      contextBasis: `A tarefa mais urgente vencida é "${overdueTasks[0].title}" (prazo ${overdueTasks[0].due_date}).`,
      recommendation:
        "Revise a lista de tarefas em Etapas & Progresso: conclua o que já foi feito ou ajuste prioridades para não travar a frente atual.",
      suggestedTask: {
        title: "Alinhar pendências atrasadas com a equipe da obra",
        description: `Revisar ${overdueTasks.length} tarefa(s) vencida(s) e definir ordem de execução da semana.`,
        category: "execucao",
        priority: "alta",
        stage_id: activeStage?.stageId ?? null,
      },
    });
  }

  if (activeStage) {
    const stagePending = pendingTasks.filter(
      (t) => t.stage_id === activeStage.stageId
    );
    items.push({
      id: `stage-focus-${activeStage.stageId}`,
      focus: "proximas_atividades",
      severity: "informativa",
      title: `Foco na etapa atual: ${activeStage.stageName} (${activeStage.progressPct}%)`,
      contextBasis:
        stagePending.length > 0
          ? `Existem ${stagePending.length} atividade(s) pendente(s) nesta etapa, começando por "${stagePending[0].title}".`
          : `Etapa com peso de ${activeStage.weightPct}% no progresso geral e ${formatBRL(activeStage.plannedAmount)} previstos.`,
      recommendation:
        "Antes de comprar insumos da etapa seguinte, confirme medições em campo, registre o avanço manual da etapa e fotografe o estado atual no Diário.",
      suggestedTask: {
        title: `Conferir checklist de avanço de ${activeStage.stageName}`,
        description: `Validar serviços concluídos, materiais faltantes e atualizar o percentual real da etapa ${activeStage.stageName}.`,
        category: "execucao",
        priority: "media",
        stage_id: activeStage.stageId,
      },
    });
  }

  // 6. Organização da execução (frequência do Diário / projeto arquitetônico)
  if (diaryEntries.length === 0) {
    items.push({
      id: "diary-empty-organization",
      focus: "organizacao",
      severity: "informativa",
      title: "Inicie o histórico fotográfico e financeiro no Diário da Obra",
      contextBasis:
        "Ainda não há registros no Diário desta obra. Documentar compras e serviços semanalmente evita esquecimentos e melhora o controle de saldo.",
      recommendation:
        "Faça um primeiro registro com foto da situação atual do canteiro e anote materiais ou mão de obra contratada.",
      suggestedTask: {
        title: "Registrar situação inicial da obra no Diário com foto",
        description:
          "Documentar o estado atual do terreno/obra com foto e anotar observações de início de etapa.",
        category: "execucao",
        priority: "media",
        stage_id: activeStage?.stageId ?? null,
      },
    });
  }

  if (project.architectural_plan_level === "nao") {
    items.push({
      id: "no-arch-plan",
      focus: "organizacao",
      severity: "media",
      title: "Definir medidas e croqui técnico antes de grandes compras",
      contextBasis:
        "A obra foi cadastrada sem projeto arquitetônico prévio, o que aumenta o risco de cortes errados e compras acima do necessário.",
      recommendation:
        "Formalize medidas de vãos, pontos hidráulicos e elétricos com profissional habilitado antes de levantar paredes ou fechar pisos.",
      suggestedTask: {
        title: "Validar planta básica e lista de quantitativos antes das compras",
        description:
          "Conferir metragens, aberturas e pontos de água/energia com apoio técnico para evitar retrabalhos.",
        category: "decisao",
        priority: "alta",
        stage_id: activeStage?.stageId ?? null,
      },
    });
  }

  // 7. Sustentabilidade prática alinhada ao objetivo e infraestrutura
  const goalLabel = GOAL_LABELS[project.main_goal] ?? project.main_goal;
  if (!project.has_sanitation || !project.has_water) {
    const missing = [
      !project.has_water ? "água encanada" : null,
      !project.has_sanitation ? "rede de saneamento" : null,
    ]
      .filter(Boolean)
      .join(" e ");

    items.push({
      id: "infra-sustainability",
      focus: "sustentabilidade",
      severity: "media",
      title: `Planejar solução sustentável para ausência de ${missing}`,
      contextBasis: `Sua obra foi cadastrada sem ${missing} no local e tem como objetivo principal "${goalLabel}".`,
      recommendation: !project.has_sanitation
        ? "Avalie fossa biodigestora ou sistema séptico regularizado afastado de fontes de água, além de captação de chuva para uso não potável."
        : "Preveja reservatório dimensionado e captação de água da chuva nas calhas para reduzir dependência externa.",
      suggestedTask: {
        title: `Definir solução técnica de ${missing}`,
        description: `Cotar e posicionar a solução de ${missing} antes de finalizar fundação e instalações.`,
        category: "sustentabilidade",
        priority: "alta",
        stage_id: activeStage?.stageId ?? null,
      },
    });
  } else {
    items.push({
      id: `goal-sustainability-${project.main_goal}`,
      focus: "sustentabilidade",
      severity: "informativa",
      title: `Aplicar medida sustentável alinhada a "${goalLabel}"`,
      contextBasis: `Objetivo principal da obra: ${goalLabel}. Prioridades selecionadas: ${project.priorities.join(", ") || "não informadas"}.`,
      recommendation:
        project.main_goal === "conforto_termico"
          ? "Priorize ventilação cruzada nos vãos, telhas claras ou pintura refletiva e sombreamento em fachadas com sol da tarde."
          : "Reserve espaço para separação de sobras limpas (blocos, madeira de fôrma) e especifique metais economizadores e iluminação LED.",
      suggestedTask: {
        title: `Aplicar checklist sustentável para ${goalLabel.toLowerCase()}`,
        description:
          "Conferir na aba Recomendações Contextuais as melhorias de maior retorno aplicáveis à etapa atual.",
        category: "sustentabilidade",
        priority: "media",
        stage_id: activeStage?.stageId ?? null,
      },
    });
  }

  return items;
}
