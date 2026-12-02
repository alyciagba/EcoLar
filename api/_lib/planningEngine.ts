import { GoogleGenAI, Type, type Schema } from "@google/genai";

export type WorkType = "construcao" | "reforma" | "ampliacao" | "regularizacao";
export type MainGoal =
  | "economizar"
  | "reduzir_impacto"
  | "conforto_termico"
  | "acelerar_obra"
  | "evitar_desperdicio";
export type ArchitecturalPlanLevel = "sim_completo" | "basico" | "nao";
export type ApproachKey = "economica" | "equilibrada" | "sustentavel";
export type ProposalGeneratorMode = "hybrid_ai" | "deterministic";
export type TaskCategory =
  | "execucao"
  | "compra"
  | "economia"
  | "sustentabilidade"
  | "clima"
  | "decisao";
export type TaskPriority = "alta" | "media" | "baixa";

export interface PlanningQuestionnaireInput {
  name: string;
  work_type: WorkType;
  address?: string;
  city: string;
  state_uf: string;
  climate_region?: string;
  terrain_type: string;
  area_m2: number;
  total_budget: number;
  start_date: string;
  expected_end_date?: string | null;
  beneficiaries_count: number;
  architectural_plan_level: ArchitecturalPlanLevel;
  has_water: boolean;
  has_electricity: boolean;
  has_sanitation: boolean;
  main_goal: MainGoal;
  priorities: string[];
  defined_materials?: string;
}

export interface StageInitialTask {
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
}

export interface StageAllocationItem {
  name: string;
  sort_order: number;
  weight_pct: number;
  planned_amount: number;
  initial_tasks: StageInitialTask[];
}

export interface GeneratedPlanProposal {
  option_order: 1 | 2 | 3;
  approach_key: ApproachKey;
  title: string;
  summary: string;
  goal_alignment: string;
  pros: string[];
  limitations: string[];
  estimated_cost_min: number;
  estimated_cost_max: number;
  estimated_duration_weeks: number;
  estimated_savings: number;
  stage_allocation: StageAllocationItem[];
  assumptions: string[];
  generated_by: ProposalGeneratorMode;
}

export interface PreviousProposalSummary {
  approach_key: ApproachKey;
  title: string;
  summary: string;
}

export interface PlanningGenerationVariation {
  attempt: number;
  regeneration_seed: string;
  previous_proposals: PreviousProposalSummary[];
}

export interface PlanningProposalsResponse {
  ok: true;
  generated_by: ProposalGeneratorMode;
  fallback_reason: string | null;
  model: string | null;
  attempt: number;
  regeneration_seed: string;
  questionnaire_snapshot: PlanningQuestionnaireInput;
  proposals: GeneratedPlanProposal[];
}

export interface PlanningEngineOptions {
  apiKey?: string | null;
  model?: string | null;
  timeoutMs?: number;
  variation?: Partial<PlanningGenerationVariation>;
  geminiTextGenerator?: (params: {
    prompt: string;
    systemInstruction: string;
    responseSchema: Schema;
    temperature: number;
    signal: AbortSignal;
  }) => Promise<string | null>;
}

const VALID_WORK_TYPES: readonly WorkType[] = [
  "construcao",
  "reforma",
  "ampliacao",
  "regularizacao",
];

const VALID_MAIN_GOALS: readonly MainGoal[] = [
  "economizar",
  "reduzir_impacto",
  "conforto_termico",
  "acelerar_obra",
  "evitar_desperdicio",
];

const VALID_ARCH_LEVELS: readonly ArchitecturalPlanLevel[] = [
  "sim_completo",
  "basico",
  "nao",
];

const UF_TO_REGION: Record<string, { region: string; costFactor: number }> = {
  AC: { region: "Norte (equatorial úmido)", costFactor: 0.96 },
  AP: { region: "Norte (equatorial úmido)", costFactor: 0.96 },
  AM: { region: "Norte (equatorial úmido)", costFactor: 0.97 },
  PA: { region: "Norte (equatorial úmido)", costFactor: 0.95 },
  RO: { region: "Norte (tropical úmido)", costFactor: 0.95 },
  RR: { region: "Norte (tropical úmido)", costFactor: 0.96 },
  TO: { region: "Norte (tropical)", costFactor: 0.95 },
  AL: { region: "Nordeste (tropical litorâneo)", costFactor: 0.93 },
  BA: { region: "Nordeste (tropical/semiárido)", costFactor: 0.94 },
  CE: { region: "Nordeste (semiárido/litorâneo)", costFactor: 0.93 },
  MA: { region: "Nordeste (tropical)", costFactor: 0.93 },
  PB: { region: "Nordeste (tropical/semiárido)", costFactor: 0.93 },
  PE: { region: "Nordeste (tropical/semiárido)", costFactor: 0.94 },
  PI: { region: "Nordeste (semiárido)", costFactor: 0.92 },
  RN: { region: "Nordeste (tropical/semiárido)", costFactor: 0.93 },
  SE: { region: "Nordeste (tropical litorâneo)", costFactor: 0.93 },
  DF: { region: "Centro-Oeste (tropical seco)", costFactor: 1.04 },
  GO: { region: "Centro-Oeste (tropical seco)", costFactor: 0.99 },
  MT: { region: "Centro-Oeste (tropical quente)", costFactor: 1.01 },
  MS: { region: "Centro-Oeste (tropical)", costFactor: 1.0 },
  ES: { region: "Sudeste (tropical litorâneo)", costFactor: 1.02 },
  MG: { region: "Sudeste (tropical de altitude)", costFactor: 1.0 },
  RJ: { region: "Sudeste (tropical litorâneo)", costFactor: 1.08 },
  SP: { region: "Sudeste (subtropical/tropical)", costFactor: 1.07 },
  PR: { region: "Sul (subtropical)", costFactor: 1.03 },
  RS: { region: "Sul (subtropical frio)", costFactor: 1.04 },
  SC: { region: "Sul (subtropical úmido)", costFactor: 1.05 },
};

const WORK_TYPE_LABELS: Record<WorkType, string> = {
  construcao: "construção nova",
  reforma: "reforma",
  ampliacao: "ampliação",
  regularizacao: "regularização e adequação",
};

const GOAL_LABELS: Record<MainGoal, string> = {
  economizar: "economizar dinheiro",
  reduzir_impacto: "reduzir impacto ambiental",
  conforto_termico: "melhorar o conforto térmico",
  acelerar_obra: "acelerar a entrega da obra",
  evitar_desperdicio: "evitar desperdício de materiais",
};

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const DEFAULT_GEMINI_TIMEOUT_MS = 15000;

function extractVariationFromBody(raw: unknown): PlanningGenerationVariation {
  const defaultSeed = `gen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  if (!raw || typeof raw !== "object") {
    return { attempt: 1, regeneration_seed: defaultSeed, previous_proposals: [] };
  }

  const body = raw as Record<string, unknown>;
  const rawAttempt = Number(body.attempt);
  const attempt =
    Number.isFinite(rawAttempt) && rawAttempt >= 1
      ? Math.min(99, Math.floor(rawAttempt))
      : 1;

  const rawSeed =
    typeof body.regeneration_seed === "string" && body.regeneration_seed.trim().length > 0
      ? body.regeneration_seed.trim().slice(0, 80)
      : defaultSeed;

  const rawPrev = Array.isArray(body.previous_proposals) ? body.previous_proposals : [];
  const previous_proposals: PreviousProposalSummary[] = [];
  for (const item of rawPrev.slice(0, 9)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const key = obj.approach_key;
    if (key !== "economica" && key !== "equilibrada" && key !== "sustentavel") continue;
    const title = typeof obj.title === "string" ? obj.title.trim().slice(0, 120) : "";
    const summary = typeof obj.summary === "string" ? obj.summary.trim().slice(0, 260) : "";
    if (title || summary) {
      previous_proposals.push({ approach_key: key, title, summary });
    }
  }

  return {
    attempt,
    regeneration_seed: rawSeed,
    previous_proposals,
  };
}

function roundTo100(value: number): number {
  return Math.max(0, Math.round(value / 100) * 100);
}

function roundCurrency(value: number): number {
  return Math.max(0, Math.round(value * 100) / 100);
}

export function deriveClimateRegion(stateUf: string, provided?: string): string {
  const trimmed = (provided ?? "").trim();
  if (trimmed.length > 0) return trimmed;
  return UF_TO_REGION[stateUf.toUpperCase()]?.region ?? "Tropical brasileiro";
}

export function validatePlanningInput(
  raw: unknown
): { ok: true; data: PlanningQuestionnaireInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Dados do questionário de planejamento ausentes." };
  }

  const body = raw as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 2) {
    return { ok: false, error: "Informe o nome da obra (mínimo 2 caracteres)." };
  }

  const workType = body.work_type as WorkType;
  if (!VALID_WORK_TYPES.includes(workType)) {
    return { ok: false, error: "Tipo de obra inválido." };
  }

  const city = typeof body.city === "string" ? body.city.trim() : "";
  if (city.length < 2) {
    return { ok: false, error: "Informe a cidade da obra." };
  }

  const stateUf =
    typeof body.state_uf === "string" ? body.state_uf.trim().toUpperCase() : "";
  if (!/^[A-Z]{2}$/.test(stateUf)) {
    return { ok: false, error: "Informe uma UF válida com 2 letras (ex.: SP)." };
  }

  const areaM2 = Number(body.area_m2);
  if (!Number.isFinite(areaM2) || areaM2 <= 0 || areaM2 > 50000) {
    return { ok: false, error: "A área estimada (m²) deve ser maior que zero." };
  }

  const totalBudget = Number(body.total_budget);
  if (!Number.isFinite(totalBudget) || totalBudget < 0 || totalBudget > 500_000_000) {
    return { ok: false, error: "O orçamento total deve ser um valor válido maior ou igual a zero." };
  }

  const beneficiariesCount = Math.round(Number(body.beneficiaries_count ?? 1));
  if (!Number.isFinite(beneficiariesCount) || beneficiariesCount < 1 || beneficiariesCount > 500) {
    return { ok: false, error: "A quantidade de beneficiários deve ser pelo menos 1." };
  }

  const mainGoal = body.main_goal as MainGoal;
  if (!VALID_MAIN_GOALS.includes(mainGoal)) {
    return { ok: false, error: "Objetivo principal inválido." };
  }

  const archLevel = body.architectural_plan_level as ArchitecturalPlanLevel;
  if (!VALID_ARCH_LEVELS.includes(archLevel)) {
    return { ok: false, error: "Nível de projeto arquitetônico inválido." };
  }

  const startDate =
    typeof body.start_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.start_date.trim())
      ? body.start_date.trim()
      : new Date().toISOString().slice(0, 10);

  const rawEndDate =
    typeof body.expected_end_date === "string" ? body.expected_end_date.trim() : "";
  const expectedEndDate = rawEndDate.length > 0 ? rawEndDate : null;
  if (expectedEndDate !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expectedEndDate)) {
      return { ok: false, error: "Data prevista de término inválida (use AAAA-MM-DD)." };
    }
    if (expectedEndDate < startDate) {
      return {
        ok: false,
        error: "A data prevista de término não pode ser anterior à data de início.",
      };
    }
  }

  const priorities = Array.isArray(body.priorities)
    ? body.priorities
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .map((item) => item.trim())
    : [];

  const terrainType =
    typeof body.terrain_type === "string" && body.terrain_type.trim().length > 0
      ? body.terrain_type.trim()
      : "Plano";

  const address = typeof body.address === "string" ? body.address.trim() : "";
  const definedMaterials =
    typeof body.defined_materials === "string" ? body.defined_materials.trim() : "";

  return {
    ok: true,
    data: {
      name,
      work_type: workType,
      address,
      city,
      state_uf: stateUf,
      climate_region: deriveClimateRegion(
        stateUf,
        typeof body.climate_region === "string" ? body.climate_region : undefined
      ),
      terrain_type: terrainType,
      area_m2: Math.round(areaM2 * 100) / 100,
      total_budget: roundCurrency(totalBudget),
      start_date: startDate,
      expected_end_date: expectedEndDate,
      beneficiaries_count: beneficiariesCount,
      architectural_plan_level: archLevel,
      has_water: Boolean(body.has_water),
      has_electricity: Boolean(body.has_electricity),
      has_sanitation: Boolean(body.has_sanitation),
      main_goal: mainGoal,
      priorities: priorities.length > 0 ? Array.from(new Set(priorities)) : ["menor_custo"],
      defined_materials: definedMaterials,
    },
  };
}

interface StageTemplate {
  name: string;
  baseWeight: number;
  ecoDelta: number;
  sustDelta: number;
  tasks: (input: PlanningQuestionnaireInput, approach: ApproachKey) => StageInitialTask[];
}

function getStageTemplates(workType: WorkType): StageTemplate[] {
  if (workType === "reforma") {
    return [
      {
        name: "Planejamento e Terreno",
        baseWeight: 10,
        ecoDelta: 2,
        sustDelta: 1,
        tasks: (input) => [
          {
            title: "Levantamento de medidas e demolição controlada",
            description: `Mapear paredes, pontos elétricos e hidráulicos da reforma (${input.area_m2} m²) separando entulho reaproveitável.`,
            category: "execucao",
            priority: "alta",
          },
          {
            title: "Cotações comparativas de materiais principais",
            description:
              "Solicitar ao menos 3 orçamentos com frete e prazo antes de iniciar compras volumosas.",
            category: "compra",
            priority: "alta",
          },
        ],
      },
      {
        name: "Impermeabilização",
        baseWeight: 12,
        ecoDelta: -1,
        sustDelta: 2,
        tasks: () => [
          {
            title: "Inspecionar e tratar focos de umidade e infiltração",
            description:
              "Corrigir vazamentos e aplicar impermeabilização em áreas molhadas antes de novos revestimentos.",
            category: "execucao",
            priority: "alta",
          },
        ],
      },
      {
        name: "Alvenaria e Estrutura",
        baseWeight: 18,
        ecoDelta: -1,
        sustDelta: -1,
        tasks: () => [
          {
            title: "Executar adequações de paredes e aberturas",
            description:
              "Priorizar vãos que favoreçam ventilação cruzada e iluminação natural durante a reforma.",
            category: "sustentabilidade",
            priority: "media",
          },
        ],
      },
      {
        name: "Instalações Hidráulicas e Elétricas",
        baseWeight: 22,
        ecoDelta: -1,
        sustDelta: 3,
        tasks: (_input, approach) => [
          {
            title:
              approach === "sustentavel"
                ? "Atualizar circuitos com LED, arejadores e preparo solar"
                : "Revisar quadro elétrico e pontos hidráulicos essenciais",
            description:
              approach === "sustentavel"
                ? "Especificar metais economizadores de água, iluminação LED e eletroduto reserva para energia solar."
                : "Substituir fiações antigas e verificar registros para evitar perdas invisíveis de água.",
            category: approach === "sustentavel" ? "sustentabilidade" : "execucao",
            priority: "alta",
          },
        ],
      },
      {
        name: "Reboco e Piso",
        baseWeight: 18,
        ecoDelta: 1,
        sustDelta: -2,
        tasks: () => [
          {
            title: "Regularizar pisos e revestimentos com paginação otimizada",
            description:
              "Definir paginação de peças antes do corte para reduzir sobras e desperdício de argamassa.",
            category: "economia",
            priority: "media",
          },
        ],
      },
      {
        name: "Acabamento e Pintura",
        baseWeight: 20,
        ecoDelta: 0,
        sustDelta: -3,
        tasks: (_input, approach) => [
          {
            title:
              approach === "sustentavel"
                ? "Aplicar tintas de baixo VOC e cores claras refletivas"
                : "Executar pintura final e conferência de acabamentos",
            description:
              "Finalizar esquadrias, louças e pintura com conferência item a item antes da limpeza final.",
            category: approach === "sustentavel" ? "sustentabilidade" : "execucao",
            priority: "media",
          },
        ],
      },
    ];
  }

  if (workType === "regularizacao") {
    return [
      {
        name: "Planejamento e Terreno",
        baseWeight: 30,
        ecoDelta: 4,
        sustDelta: 2,
        tasks: (input) => [
          {
            title: "Levantar planta as-built e documentação municipal",
            description: `Conferir recuos, taxas de permeabilidade e exigências da prefeitura em ${input.city}/${input.state_uf}.`,
            category: "decisao",
            priority: "alta",
          },
          {
            title: "Contratar ART/RRT de regularização técnica",
            description:
              "Formalizar responsabilidade técnica junto ao CREA/CAU antes de protocolar adequações.",
            category: "decisao",
            priority: "alta",
          },
        ],
      },
      {
        name: "Impermeabilização",
        baseWeight: 18,
        ecoDelta: -1,
        sustDelta: 2,
        tasks: () => [
          {
            title: "Adequar drenagem pluvial e área permeável",
            description:
              "Garantir escoamento correto de águas de chuva sem despejo irregular e preservar solo permeável.",
            category: "sustentabilidade",
            priority: "alta",
          },
        ],
      },
      {
        name: "Instalações Hidráulicas e Elétricas",
        baseWeight: 28,
        ecoDelta: -2,
        sustDelta: 3,
        tasks: (input) => [
          {
            title: input.has_sanitation
              ? "Conferir ligações de água, esgoto e padrão elétrico"
              : "Implantar solução sanitária regular (fossa séptica/biodigestor)",
            description: input.has_sanitation
              ? "Validar caixa de gordura, inspeção de esgoto e aterramento conforme normas vigentes."
              : "Dimensionar tratamento de esgoto adequado ao terreno para atender exigências ambientais e sanitárias.",
            category: "sustentabilidade",
            priority: "alta",
          },
        ],
      },
      {
        name: "Acabamento e Pintura",
        baseWeight: 24,
        ecoDelta: -1,
        sustDelta: -7,
        tasks: () => [
          {
            title: "Executar adequações de ventilação, iluminação e acessibilidade",
            description:
              "Regularizar vãos mínimos, guarda-corpos e acabamentos exigidos para vistoria de habite-se.",
            category: "execucao",
            priority: "media",
          },
        ],
      },
    ];
  }

  // construcao e ampliacao (8 etapas completas canônicas)
  return [
    {
      name: "Planejamento e Terreno",
      baseWeight: 8,
      ecoDelta: 2,
      sustDelta: 1,
      tasks: (input) => [
        {
          title:
            input.architectural_plan_level === "sim_completo"
              ? "Conferir compatibilização de projetos e marcação de obra"
              : "Fechar planta executiva e aprovações antes de comprar materiais",
          description:
            input.architectural_plan_level === "sim_completo"
              ? "Validar projetos arquitetônico, estrutural e hidrossanitário antes do gabarito para evitar retrabalho."
              : "Definir medidas finais, orientação solar e lista de materiais para reduzir imprevistos no canteiro.",
          category: "decisao",
          priority: "alta",
        },
        {
          title: "Preparar canteiro organizado e área seca de estoque",
          description:
            "Separar espaço protegido contra chuva para cimento, madeira e segregação de resíduos.",
          category: "economia",
          priority: "alta",
        },
      ],
    },
    {
      name: "Fundação e Alicerce",
      baseWeight: 14,
      ecoDelta: 0,
      sustDelta: -1,
      tasks: (input) => [
        {
          title: "Executar sondagem/avaliação do solo e locação da fundação",
          description: `Adequar o tipo de fundação ao terreno (${input.terrain_type}) para evitar superdimensionamento ou recalques.`,
          category: "execucao",
          priority: "alta",
        },
      ],
    },
    {
      name: "Impermeabilização",
      baseWeight: 7,
      ecoDelta: 0,
      sustDelta: 2,
      tasks: () => [
        {
          title: "Impermeabilizar vigas baldrame e base das paredes",
          description:
            "Aplicar barreira contra umidade ascendente — custo baixo agora que evita patologias caras depois.",
          category: "economia",
          priority: "alta",
        },
      ],
    },
    {
      name: "Alvenaria e Estrutura",
      baseWeight: 22,
      ecoDelta: -1,
      sustDelta: 0,
      tasks: (_input, approach) => [
        {
          title:
            approach === "sustentavel"
              ? "Executar alvenaria modular com orientação para ventilação cruzada"
              : "Levantar alvenaria controlando traço de argamassa e cortes",
          description:
            approach === "sustentavel"
              ? "Usar modulação de blocos para minimizar quebras e posicionar janelas para reduzir calor interno."
              : "Controlar estoque e reaproveitar meios-blocos para manter desperdício abaixo de 5%.",
          category: approach === "sustentavel" ? "sustentabilidade" : "execucao",
          priority: "alta",
        },
      ],
    },
    {
      name: "Cobertura e Telhado",
      baseWeight: 12,
      ecoDelta: -1,
      sustDelta: 2,
      tasks: (_input, approach) => [
        {
          title:
            approach === "sustentavel"
              ? "Instalar telhado térmico/claro e calhas para captação de chuva"
              : "Montar estrutura do telhado com beirais de proteção",
          description:
            approach === "sustentavel"
              ? "Combinar telha refletiva ou subcobertura térmica com descida preparada para cisterna."
              : "Proteger fachadas contra sol forte e chuva direta, aumentando a vida útil da pintura.",
          category: "sustentabilidade",
          priority: "media",
        },
      ],
    },
    {
      name: "Instalações Hidráulicas e Elétricas",
      baseWeight: 14,
      ecoDelta: -1,
      sustDelta: 3,
      tasks: (input, approach) => [
        {
          title:
            approach === "sustentavel"
              ? "Executar instalações com LED, metais econômicos e espera solar"
              : "Executar tubulações e quadros com teste de estanqueidade",
          description: !input.has_sanitation
            ? "Incluir biodigestor ou sistema séptico adequado e testar todas as tubulações antes de fechar paredes."
            : "Testar pressão hidráulica e dividir circuitos elétricos antes do reboco para evitar quebras futuras.",
          category: approach === "sustentavel" ? "sustentabilidade" : "execucao",
          priority: "alta",
        },
      ],
    },
    {
      name: "Reboco e Piso",
      baseWeight: 11,
      ecoDelta: 1,
      sustDelta: -3,
      tasks: () => [
        {
          title: "Aplicar chapisco, reboco controlado e contrapiso nivelado",
          description:
            "Evitar espessuras excessivas de massa verificando prumo prévio da alvenaria.",
          category: "economia",
          priority: "media",
        },
      ],
    },
    {
      name: "Acabamento e Pintura",
      baseWeight: 12,
      ecoDelta: 0,
      sustDelta: -4,
      tasks: (_input, approach) => [
        {
          title:
            approach === "economica"
              ? "Instalar acabamentos padronizados de fácil manutenção"
              : "Finalizar esquadrias, louças e pintura com tintas de baixo odor",
          description:
            "Conferir vedação de esquadrias, funcionamento de registros e acabamento final dos ambientes.",
          category: "execucao",
          priority: "media",
        },
      ],
    },
  ];
}

function normalizeWeights(rawWeights: number[]): number[] {
  const positive = rawWeights.map((w) => Math.max(1, w));
  const total = positive.reduce((acc, w) => acc + w, 0);
  const scaled = positive.map((w) => Math.max(1, Math.round((w / total) * 100)));
  let diff = 100 - scaled.reduce((acc, w) => acc + w, 0);

  let guard = 0;
  while (diff !== 0 && guard < 200) {
    guard += 1;
    // Adjust largest stages first when subtracting, smallest/largest safely
    const idx =
      diff > 0
        ? scaled.indexOf(Math.max(...scaled))
        : scaled.findIndex((v) => v === Math.max(...scaled) && v > 1);
    const targetIdx = idx >= 0 ? idx : 0;
    if (diff > 0) {
      scaled[targetIdx] += 1;
      diff -= 1;
    } else if (scaled[targetIdx] > 1) {
      scaled[targetIdx] -= 1;
      diff += 1;
    } else {
      break;
    }
  }
  return scaled;
}

function computeBudgetSplit(weights: number[], budgetBase: number): number[] {
  if (budgetBase <= 0) return weights.map(() => 0);
  const amounts = weights.map((w) => roundCurrency((budgetBase * w) / 100));
  const sum = roundCurrency(amounts.reduce((acc, v) => acc + v, 0));
  const diff = roundCurrency(budgetBase - sum);
  if (amounts.length > 0 && Math.abs(diff) > 0) {
    amounts[amounts.length - 1] = roundCurrency(
      Math.max(0, amounts[amounts.length - 1] + diff)
    );
  }
  return amounts;
}

function calculateTargetWeeksFromDates(
  startDate: string,
  expectedEndDate: string | null | undefined
): number | null {
  if (!expectedEndDate) return null;
  const start = new Date(`${startDate}T00:00:00Z`).getTime();
  const end = new Date(`${expectedEndDate}T00:00:00Z`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return Math.max(1, Math.round((end - start) / (7 * 24 * 60 * 60 * 1000)));
}

interface DeterministicVariantProfile {
  strategyLabel: string;
  scenarios: Record<
    ApproachKey,
    {
      title: string;
      costMultiplier: number;
      weeksDelta: number;
      savingsRate: number;
      stageWeightBoosts: Record<string, number>;
      summary: (input: PlanningQuestionnaireInput) => string;
      goalAlignment: (input: PlanningQuestionnaireInput) => string;
      pros: string[];
      limitations: string[];
      extraAssumptions: string[];
      bonusTask?: {
        stageName: string;
        task: StageInitialTask;
      };
    }
  >;
}

const DETERMINISTIC_VARIANTS: DeterministicVariantProfile[] = [
  {
    strategyLabel: "Estratégia clássica por perfil de investimento",
    scenarios: {
      economica: {
        title: "Proposta Econômica — Controle Máximo de Caixa",
        costMultiplier: 0.88,
        weeksDelta: 0,
        savingsRate: 0.12,
        stageWeightBoosts: {},
        summary: (input) =>
          `Foco em proteger o orçamento da sua ${WORK_TYPE_LABELS[input.work_type]} de ${input.area_m2} m² em ${input.city}/${input.state_uf}, priorizando materiais padronizados, compras fracionadas por etapa e corte de desperdício no canteiro.`,
        goalAlignment: (input) =>
          input.main_goal === "economizar" || input.main_goal === "evitar_desperdicio"
            ? `Alinhamento direto ao seu objetivo principal (${GOAL_LABELS[input.main_goal]}), concentrando recursos na estrutura e na proteção contra umidade.`
            : `Atende ao objetivo de ${GOAL_LABELS[input.main_goal]} de forma enxuta, priorizando medidas de baixo custo e deixando melhorias avançadas preparadas para fase futura.`,
        pros: [
          "Menor desembolso inicial entre as três rotas, reduzindo risco de falta de caixa.",
          "Padronização de revestimentos e esquadrias facilita cotação e reduz sobras.",
          "Mantém impermeabilização e fundação protegidas para evitar retrabalho caro.",
          "Permite escalonar compras por etapa conforme disponibilidade financeira.",
        ],
        limitations: [
          "Acabamentos mais simples e menor incorporação imediata de sistemas ecológicos.",
          "Menor ganho imediato em conforto térmico passivo caso não haja sombreamento adicional.",
        ],
        extraAssumptions: [
          "Faixa econômica considera materiais convencionais de boa durabilidade e cotação mínima em 3 fornecedores locais.",
          "Economia potencial estimada vem da redução de perdas de canteiro e padronização de compras, não de redução de segurança estrutural.",
        ],
      },
      equilibrada: {
        title: "Proposta Equilibrada — Custo-Benefício e Conforto",
        costMultiplier: 1.0,
        weeksDelta: 0,
        savingsRate: 0.09,
        stageWeightBoosts: {},
        summary: (input) =>
          `Equilibra investimento inicial, conforto térmico para ${input.beneficiaries_count} morador(es) e durabilidade na sua ${WORK_TYPE_LABELS[input.work_type]} em ${input.city}/${input.state_uf}, incorporando soluções sustentáveis de retorno rápido.`,
        goalAlignment: (input) =>
          `Traduz o objetivo de ${GOAL_LABELS[input.main_goal]} em um plano realista que evita tanto cortes excessivos quanto gastos acima da necessidade real da obra.`,
        pros: [
          "Melhor relação entre custo inicial, vida útil dos materiais e conforto no uso diário.",
          "Inclui medidas sustentáveis de alto retorno (ventilação cruzada, LED e metais economizadores).",
          "Distribuição de etapas mais resiliente a variações de preço durante a execução.",
          "Boa previsibilidade de cronograma sem exigir fornecedores altamente especializados.",
        ],
        limitations: [
          "Exige reserva financeira um pouco maior do que a rota econômica.",
          "Soluções de maior porte (como geração solar completa ou cisterna grande) ficam preparadas para etapa posterior.",
        ],
        extraAssumptions: [
          "Faixa equilibrada assume especificação intermediária com foco em baixa manutenção e eficiência hídrica/energética básica.",
          "Economia potencial combina redução de desperdício na obra e economia recorrente estimada de água e energia no primeiro ano.",
        ],
      },
      sustentavel: {
        title: "Proposta Sustentável — Alta Eficiência e Baixo Impacto",
        costMultiplier: 1.1,
        weeksDelta: 2,
        savingsRate: 0.16,
        stageWeightBoosts: {},
        summary: (input) =>
          `Maximiza eficiência térmica, economia de água e redução de resíduos na sua ${WORK_TYPE_LABELS[input.work_type]} (${input.area_m2} m²), combinando cobertura refletiva, modulação de materiais e preparo para energias limpas.`,
        goalAlignment: (input) =>
          input.main_goal === "reduzir_impacto" || input.main_goal === "conforto_termico"
            ? `Alinhamento máximo ao seu objetivo principal (${GOAL_LABELS[input.main_goal]}), reduzindo calor interno, consumo de recursos e geração de entulho.`
            : `Atende ao objetivo de ${GOAL_LABELS[input.main_goal]} com visão de médio e longo prazo, trocando um acréscimo inicial controlado por menor custo de operação e manutenção.`,
        pros: [
          "Maior desempenho em conforto térmico adaptado ao clima regional e menor uso de ventilação/ar-condicionado.",
          "Incorpora preparo para captação de chuva, iluminação eficiente e materiais de menor impacto ambiental.",
          "Redução expressiva de entulho via modulação de alvenaria e planejamento rigoroso de cortes.",
          "Maior valorização patrimonial e menor custo recorrente de água e energia para a família.",
        ],
        limitations: [
          "Investimento inicial cerca de 10% superior à referência equilibrada.",
          "Pode exigir 1 a 2 semanas extras para cotação e entrega de materiais específicos.",
        ],
        extraAssumptions: [
          "Faixa sustentável inclui telhado com melhor desempenho térmico, metais economizadores, tintas de baixo VOC e infraestrutura pronta para água de chuva/solar.",
          "Economia potencial considera menor desperdício de obra somado à estimativa de redução nas contas de água e energia ao longo de 24 meses.",
        ],
      },
    },
  },
  {
    strategyLabel: "Faseamento inteligente, alvenaria racionalizada e gestão hídrica",
    scenarios: {
      economica: {
        title: "Econômica Faseada — Núcleo Essencial e Compra em Lote",
        costMultiplier: 0.86,
        weeksDelta: -1,
        savingsRate: 0.14,
        stageWeightBoosts: {
          "Planejamento e Terreno": 2,
          "Acabamento e Pintura": -2,
        },
        summary: (input) =>
          `Organiza a ${WORK_TYPE_LABELS[input.work_type]} de ${input.area_m2} m² em entregas funcionais por prioridade, negociando pacotes fechados de insumos básicos em ${input.city}/${input.state_uf} e postergando acabamentos não essenciais.`,
        goalAlignment: (input) =>
          `Foca no objetivo de ${GOAL_LABELS[input.main_goal]} garantindo habitabilidade segura mais cedo e evitando gastos com materiais comprados fora de hora.`,
        pros: [
          "Compras programadas em lote reduzem custos de frete e ampliam poder de negociação à vista.",
          "Concentra verba no esqueleto estrutural, cobertura e áreas molhadas prioritárias.",
          "Reduz risco de paralisação de obra por falta de caixa no meio da execução.",
          "Deixa pontos prontos para melhorias estéticas sem necessidade de quebrar paredes depois.",
        ],
        limitations: [
          "Exige disciplina no cronograma de compras para não perder validade de cimento e argamassas.",
          "Parte dos acabamentos decorativos fica planejada para uma segunda fase opcional.",
        ],
        extraAssumptions: [
          "Estratégia faseada pressupõe entrega funcional prioritária de áreas molhadas e fechamento externo antes de detalhes estéticos.",
          "Economia estimada considera desconto médio de compra programada e redução de fretes fracionados.",
        ],
        bonusTask: {
          stageName: "Planejamento e Terreno",
          task: {
            title: "Montar cronograma de compras em lote por etapa",
            description:
              "Agrupar insumos secos e negociar entrega programada com o depósito para reduzir fretes e travar preço.",
            category: "compra",
            priority: "alta",
          },
        },
      },
      equilibrada: {
        title: "Equilibrada Racionalizada — Baixa Manutenção e Precisão",
        costMultiplier: 0.98,
        weeksDelta: -1,
        savingsRate: 0.11,
        stageWeightBoosts: {
          "Alvenaria e Estrutura": 2,
          "Impermeabilização": 1,
          "Reboco e Piso": -3,
        },
        summary: (input) =>
          `Adota alvenaria modulada e argamassa dosada para a ${WORK_TYPE_LABELS[input.work_type]} em ${input.city}/${input.state_uf}, reduzindo espessura de reboco, agilizando a entrega e diminuindo manutenção futura para ${input.beneficiaries_count} morador(es).`,
        goalAlignment: (input) =>
          `Conecta ${GOAL_LABELS[input.main_goal]} à racionalização construtiva: menos desperdício de massa, paredes mais alinhadas e manutenção previsível.`,
        pros: [
          "Blocos modulados reduzem cortes, entulho e consumo de argamassa de revestimento.",
          "Reforça impermeabilização em pontos críticos, evitando infiltrações e repinturas frequentes.",
          "Cronograma mais enxuto pela menor necessidade de retrabalho entre alvenaria e reboco.",
          "Mantém conforto diário equilibrado dentro de um orçamento controlado.",
        ],
        limitations: [
          "Requer mão de obra orientada a respeitar paginação e prumo desde a primeira fiada.",
          "Pequena elevação no custo unitário do bloco compensada na redução de reboco e perdas.",
        ],
        extraAssumptions: [
          "Pressupõe conferência de prumo e paginação antes do assentamento para reduzir consumo de argamassa de reboco.",
          "Economia potencial vem da redução de perdas de massa/blocos e menor manutenção corretiva nos primeiros anos.",
        ],
        bonusTask: {
          stageName: "Alvenaria e Estrutura",
          task: {
            title: "Validar paginação de blocos e pontos elétricos embutidos",
            description:
              "Definir passagens de conduítes e caixas antes do levantamento para evitar rasgos desnecessários na alvenaria.",
            category: "economia",
            priority: "alta",
          },
        },
      },
      sustentavel: {
        title: "Sustentável Bioclimática — Conforto Passivo e Água",
        costMultiplier: 1.08,
        weeksDelta: 1,
        savingsRate: 0.17,
        stageWeightBoosts: {
          "Cobertura e Telhado": 2,
          "Instalações Hidráulicas e Elétricas": 2,
          "Acabamento e Pintura": -4,
        },
        summary: (input) =>
          `Prioriza arquitetura passiva adaptada ao clima de ${input.city}/${input.state_uf} (${input.area_m2} m²), com beirais protetores, cobertura termoacústica, captação de água de chuva e reaproveitamento de resíduos minerais.`,
        goalAlignment: (input) =>
          `Potencializa ${GOAL_LABELS[input.main_goal]} reduzindo a carga térmica sem depender de equipamentos caros e diminuindo o consumo de água potável.`,
        pros: [
          "Beirais dimensionados e ventilação cruzada mantêm ambientes frescos de forma natural.",
          "Sistema de calhas e cisterna compacta reaproveita água da chuva para limpeza e jardim.",
          "Isolamento térmico no telhado reduz picos de calor e protege a estrutura da cobertura.",
          "Menor pegada ambiental com especificação de materiais duráveis e baixa troca.",
        ],
        limitations: [
          "Necessita atenção especial na definição de aberturas e caimento de calhas no projeto.",
          "Investimento inicial cerca de 8% acima da referência equilibrada para telha e sistema pluvial.",
        ],
        extraAssumptions: [
          "Estratégia bioclimática prioriza soluções passivas (sombreamento, ventilação e refletância solar) antes de sistemas mecânicos.",
          "Economia estimada inclui redução de consumo de água potável e menor uso de ventilação artificial em 24 meses.",
        ],
        bonusTask: {
          stageName: "Cobertura e Telhado",
          task: {
            title: "Dimensionar calhas, filtro de folhas e ponto para cisterna",
            description:
              "Integrar a descida de águas pluviais com reservatório compacto para uso não potável no imóvel.",
            category: "sustentabilidade",
            priority: "media",
          },
        },
      },
    },
  },
  {
    strategyLabel: "Insumos regionais, vedação termoacústica e canteiro limpo",
    scenarios: {
      economica: {
        title: "Econômica Regional — Insumos Locais e Perda Mínima",
        costMultiplier: 0.89,
        weeksDelta: -1,
        savingsRate: 0.13,
        stageWeightBoosts: {
          "Fundação e Alicerce": 1,
          "Reboco e Piso": 1,
          "Cobertura e Telhado": -2,
        },
        summary: (input) =>
          `Prioriza fornecedores e materiais abundantes em ${input.state_uf} para cortar fretes e prazos na ${WORK_TYPE_LABELS[input.work_type]} de ${input.area_m2} m², combinando paginação sem desperdício e reaproveitamento de fôrmas.`,
        goalAlignment: (input) =>
          `Atende ao objetivo de ${GOAL_LABELS[input.main_goal]} eliminando custos ocultos com frete, atraso de entrega e quebras por falta de planejamento de cortes.`,
        pros: [
          "Materiais regionais garantem reposição rápida, menor frete e menor emissão no transporte.",
          "Reaproveitamento de madeira de fôrmas e controle de traço reduzem sobras de obra.",
          "Custo competitivo mantendo padrão estrutural confiável e execução ágil.",
          "Fácil manutenção futura porque peças e revestimentos são encontrados localmente.",
        ],
        limitations: [
          "Paleta estética mais condicionada aos produtos de linha disponíveis na região.",
          "Menor variedade de acabamentos especiais sem elevar o orçamento previsto.",
        ],
        extraAssumptions: [
          "Pressupõe priorização de depósitos e cerâmicas regionais em um raio curto para reduzir frete e atrasos.",
          "Economia estimada considera corte de fretes extras e redução de perdas em cortes de piso e alvenaria.",
        ],
      },
      equilibrada: {
        title: "Equilibrada Termoacústica — Vedação e Conforto Interno",
        costMultiplier: 1.02,
        weeksDelta: 0,
        savingsRate: 0.1,
        stageWeightBoosts: {
          "Cobertura e Telhado": 1,
          "Acabamento e Pintura": 1,
          "Fundação e Alicerce": -2,
        },
        summary: (input) =>
          `Combina esquadrias bem vedadas, revestimentos claros de alta refletância e proteção contra umidade na ${WORK_TYPE_LABELS[input.work_type]} em ${input.city}/${input.state_uf}, elevando o conforto de ${input.beneficiaries_count} morador(es).`,
        goalAlignment: (input) =>
          `Equilibra ${GOAL_LABELS[input.main_goal]} com conforto acústico e térmico real no dia a dia, evitando reformas corretivas no curto prazo.`,
        pros: [
          "Esquadrias com boa vedação reduzem ruído externo, entrada de poeira e perda térmica.",
          "Cores externas claras e proteção de fachada prolongam a vida útil da pintura.",
          "Instalações elétricas e hidráulicas dimensionadas com folga para aparelhos eficientes.",
          "Excelente equilíbrio entre valorização do imóvel e custo de execução.",
        ],
        limitations: [
          "Custo cerca de 2% acima da linha equilibrada básica pelo reforço em esquadrias e vedação.",
          "Esquadrias sob medida podem exigir pedido antecipado de 2 a 3 semanas.",
        ],
        extraAssumptions: [
          "Considera esquadrias padronizadas de boa vedação e tintas acrílicas claras em fachadas expostas ao sol.",
          "Economia potencial combina menor desgaste de fachada com redução gradual no gasto com climatização.",
        ],
      },
      sustentavel: {
        title: "Sustentável Energia & Resíduo Zero — Preparo Solar",
        costMultiplier: 1.12,
        weeksDelta: 2,
        savingsRate: 0.18,
        stageWeightBoosts: {
          "Instalações Hidráulicas e Elétricas": 3,
          "Planejamento e Terreno": 1,
          "Reboco e Piso": -4,
        },
        summary: (input) =>
          `Foca em canteiro com segregação de resíduos, infraestrutura pronta para energia fotovoltaica/aquecimento solar e tintas minerais de baixo VOC na sua ${WORK_TYPE_LABELS[input.work_type]} (${input.area_m2} m²).`,
        goalAlignment: (input) =>
          `Eleva ${GOAL_LABELS[input.main_goal]} ao máximo no ciclo de vida da casa, preparando o imóvel para autonomia energética e ar interno mais saudável.`,
        pros: [
          "Infraestrutura elétrica e de telhado pronta para energia solar evita reformas futuras.",
          "Tintas e seladores de baixo VOC garantem ambiente interno mais saudável desde a entrega.",
          "Gestão rigorosa de segregação de entulho reduz custos de caçamba e impacto ambiental.",
          "Maior potencial de economia acumulada nas contas de luz e água em médio prazo.",
        ],
        limitations: [
          "Exige investimento inicial cerca de 12% superior à referência equilibrada.",
          "Demanda compatibilização prévia de telhado e quadro elétrico com padrão da concessionária.",
        ],
        extraAssumptions: [
          "Inclui eletrodutos dedicados, reforço pontual de cobertura para módulos solares e metais de baixa vazão.",
          "Economia estimada soma redução de caçambas de entulho e menor consumo mensal de energia e água em 24 meses.",
        ],
      },
    },
  },
  {
    strategyLabel: "Longevidade estrutural, manutenção mínima e resiliência climática",
    scenarios: {
      economica: {
        title: "Econômica Essencial — Base Sólida e Expansão Futura",
        costMultiplier: 0.87,
        weeksDelta: 0,
        savingsRate: 0.13,
        stageWeightBoosts: {
          "Impermeabilização": 2,
          "Instalações Hidráulicas e Elétricas": 1,
          "Acabamento e Pintura": -3,
        },
        summary: (input) =>
          `Protege o que é mais caro consertar depois — fundação, impermeabilização e tubulações — na ${WORK_TYPE_LABELS[input.work_type]} de ${input.area_m2} m², adotando acabamentos simples e fáceis de atualizar no futuro.`,
        goalAlignment: (input) =>
          `Responde a ${GOAL_LABELS[input.main_goal]} priorizando segurança técnica definitiva nas etapas ocultas e economia inteligente nos itens superficiais.`,
        pros: [
          "Zero concessão em impermeabilização e instalações embutidas, evitando quebra-quebra futuro.",
          "Acabamentos econômicos podem ser atualizados aos poucos sem mexer na estrutura.",
          "Menor exposição a custos emergenciais por vazamento ou infiltração.",
          "Preserva caixa para imprevistos típicos de obra.",
        ],
        limitations: [
          "Visual inicial mais minimalista até eventual atualização futura de revestimentos.",
          "Sistemas sustentáveis complementares ficam preparados apenas em espera técnica.",
        ],
        extraAssumptions: [
          "Aloca maior fatia relativa em impermeabilização e instalações embutidas em troca de acabamentos de entrada.",
          "Economia estimada considera prevenção de patologias precoces e padronização de materiais básicos.",
        ],
      },
      equilibrada: {
        title: "Equilibrada Durável — Manutenção Mínima e Luz Natural",
        costMultiplier: 0.99,
        weeksDelta: 0,
        savingsRate: 0.1,
        stageWeightBoosts: {
          "Impermeabilização": 2,
          "Alvenaria e Estrutura": 1,
          "Reboco e Piso": -3,
        },
        summary: (input) =>
          `Projeta a ${WORK_TYPE_LABELS[input.work_type]} em ${input.city}/${input.state_uf} para exigir pouca manutenção ao longo dos anos, ampliando entrada de luz natural e usando revestimentos resistentes ao desgaste diário.`,
        goalAlignment: (input) =>
          `Aplica ${GOAL_LABELS[input.main_goal]} com foco em durabilidade prática: menos reparos, ambientes bem iluminados e conta de luz controlada.`,
        pros: [
          "Revestimentos cerâmicos resistentes e rejuntes adequados simplificam limpeza e conservação.",
          "Aproveitamento de iluminação natural reduz uso de lâmpadas durante o dia.",
          "Impermeabilização reforçada em áreas molhadas protege contra umidade e mofo.",
          "Orçamento estável com ótima previsibilidade de mão de obra e insumos.",
        ],
        limitations: [
          "Requer definição cuidadosa da posição de janelas para evitar insolação excessiva à tarde.",
          "Não inclui equipamentos solares completos no orçamento inicial.",
        ],
        extraAssumptions: [
          "Considera revestimentos de boa resistência mecânica (PEI adequado) e iluminação 100% LED.",
          "Economia potencial combina menor custo de manutenção preventiva e redução de iluminação diurna.",
        ],
      },
      sustentavel: {
        title: "Sustentável Resiliente — Proteção Climática e Economia",
        costMultiplier: 1.09,
        weeksDelta: 1,
        savingsRate: 0.17,
        stageWeightBoosts: {
          "Impermeabilização": 2,
          "Cobertura e Telhado": 2,
          "Acabamento e Pintura": -4,
        },
        summary: (input) =>
          `Prepara a ${WORK_TYPE_LABELS[input.work_type]} de ${input.area_m2} m² em ${input.city}/${input.state_uf} para chuvas fortes e ondas de calor, integrando drenagem permeável, cobertura térmica e uso eficiente de água e energia.`,
        goalAlignment: (input) =>
          `Integra ${GOAL_LABELS[input.main_goal]} à resiliência climática do imóvel, reduzindo vulnerabilidade a chuvas intensas e custos mensais da família.`,
        pros: [
          "Drenagem pluvial reforçada e áreas permeáveis evitam alagamentos e umidade na base.",
          "Cobertura com proteção térmica e ventilação reduz impacto de ondas de calor.",
          "Metais economizadores e preparo solar diminuem despesas fixas da casa.",
          "Materiais de alta durabilidade reduzem geração de resíduos ao longo da vida útil.",
        ],
        limitations: [
          "Exige atenção extra ao escoamento pluvial e caimento de pisos externos.",
          "Investimento inicial cerca de 9% acima da referência equilibrada.",
        ],
        extraAssumptions: [
          "Considera drenagem perimetral adequada, subcobertura/telha térmica e dispositivos economizadores de água.",
          "Economia estimada contempla menor risco de reparos por chuva/calor e contas mensais reduzidas em 24 meses.",
        ],
      },
    },
  },
];

export function buildDeterministicProposals(
  input: PlanningQuestionnaireInput,
  variation?: Partial<PlanningGenerationVariation>
): GeneratedPlanProposal[] {
  const attempt = Math.max(1, Math.floor(variation?.attempt ?? 1));
  const variantIndex = (attempt - 1) % DETERMINISTIC_VARIANTS.length;
  const variantProfile = DETERMINISTIC_VARIANTS[variantIndex];

  const baseCostPerSqm: Record<WorkType, number> = {
    construcao: 2150,
    ampliacao: 1750,
    reforma: 1150,
    regularizacao: 480,
  };

  const regionInfo = UF_TO_REGION[input.state_uf] ?? {
    region: deriveClimateRegion(input.state_uf, input.climate_region),
    costFactor: 1.0,
  };

  const terrainLower = input.terrain_type.toLowerCase();
  const terrainFactor = terrainLower.includes("irregular")
    ? 1.12
    : terrainLower.includes("aclive") || terrainLower.includes("declive")
    ? 1.08
    : 1.0;

  let infraFactor = 1.0;
  const missingInfra: string[] = [];
  if (!input.has_water) {
    infraFactor += 0.035;
    missingInfra.push("água");
  }
  if (!input.has_electricity) {
    infraFactor += 0.03;
    missingInfra.push("energia elétrica");
  }
  if (!input.has_sanitation) {
    infraFactor += 0.055;
    missingInfra.push("saneamento");
  }

  const archFactor =
    input.architectural_plan_level === "sim_completo"
      ? 1.0
      : input.architectural_plan_level === "basico"
      ? 1.04
      : 1.09;

  const spreadPct =
    input.architectural_plan_level === "sim_completo"
      ? 0.07
      : input.architectural_plan_level === "basico"
      ? 0.1
      : 0.14;

  const technicalMidpoint =
    input.area_m2 *
    baseCostPerSqm[input.work_type] *
    regionInfo.costFactor *
    terrainFactor *
    infraFactor *
    archFactor;

  const baseWeeksByType: Record<WorkType, number> = {
    construcao: Math.max(12, Math.round(8 + input.area_m2 * 0.18)),
    ampliacao: Math.max(8, Math.round(6 + input.area_m2 * 0.15)),
    reforma: Math.max(4, Math.round(4 + input.area_m2 * 0.1)),
    regularizacao: Math.max(4, Math.round(4 + input.area_m2 * 0.06)),
  };

  let baseWeeks = baseWeeksByType[input.work_type];
  if (terrainFactor > 1.0) baseWeeks += 2;
  if (missingInfra.length > 0) baseWeeks += missingInfra.length;
  if (input.architectural_plan_level === "nao") baseWeeks += 2;

  const desiredWeeks = calculateTargetWeeksFromDates(
    input.start_date,
    input.expected_end_date
  );

  const stageTemplates = getStageTemplates(input.work_type);

  const orderedApproaches: Array<{ option_order: 1 | 2 | 3; approach_key: ApproachKey }> = [
    { option_order: 1, approach_key: "economica" },
    { option_order: 2, approach_key: "equilibrada" },
    { option_order: 3, approach_key: "sustentavel" },
  ];

  return orderedApproaches.map(({ option_order, approach_key }) => {
    const scenario = variantProfile.scenarios[approach_key];
    const scenarioMid = technicalMidpoint * scenario.costMultiplier;
    const estimatedCostMin = roundTo100(scenarioMid * (1 - spreadPct));
    const estimatedCostMax = Math.max(
      estimatedCostMin,
      roundTo100(scenarioMid * (1 + spreadPct))
    );
    const goalWeeksAdjust =
      approach_key === "economica" && input.main_goal === "acelerar_obra" ? -1 : 0;
    const estimatedDurationWeeks = Math.max(
      3,
      baseWeeks + scenario.weeksDelta + goalWeeksAdjust
    );
    const estimatedSavings = roundTo100(scenarioMid * scenario.savingsRate);

    const rawWeights = stageTemplates.map((tpl) => {
      const base =
        approach_key === "economica"
          ? tpl.baseWeight + tpl.ecoDelta
          : approach_key === "sustentavel"
          ? tpl.baseWeight + tpl.sustDelta
          : tpl.baseWeight;
      const boost = scenario.stageWeightBoosts[tpl.name] ?? 0;
      return Math.max(3, base + boost);
    });

    const weights = normalizeWeights(rawWeights);
    const budgetBaseForStages = input.total_budget > 0 ? input.total_budget : roundTo100(scenarioMid);
    const plannedAmounts = computeBudgetSplit(weights, budgetBaseForStages);

    const stageAllocation: StageAllocationItem[] = stageTemplates.map((tpl, index) => {
      const baseTasks = tpl.tasks(input, approach_key);
      const bonus =
        scenario.bonusTask && scenario.bonusTask.stageName === tpl.name
          ? [scenario.bonusTask.task]
          : [];
      return {
        name: tpl.name,
        sort_order: index,
        weight_pct: weights[index],
        planned_amount: plannedAmounts[index],
        initial_tasks: [...baseTasks, ...bonus],
      };
    });

    const limitations = [...scenario.limitations];
    const assumptions: string[] = [
      `Estimativa preliminar baseada em ${input.area_m2} m² de ${WORK_TYPE_LABELS[input.work_type]} em ${input.city}/${input.state_uf} (${regionInfo.region}) e terreno ${input.terrain_type.toLowerCase()}.`,
      ...scenario.extraAssumptions,
      "Valores e prazos são estimativas técnicas iniciais e devem ser confirmados com cotações locais e visita técnica.",
    ];

    if (missingInfra.length > 0) {
      assumptions.push(
        `A estimativa incorpora reserva adicional por ausência inicial de: ${missingInfra.join(", ")}.`
      );
    }

    if (input.architectural_plan_level === "nao") {
      limitations.push(
        "Sem projeto arquitetônico prévio, a margem de variação de custos é maior (±14%) até fechar a planta executiva."
      );
    }

    if (input.total_budget > 0 && input.total_budget < estimatedCostMin) {
      limitations.push(
        `O orçamento informado (R$ ${input.total_budget.toLocaleString("pt-BR")}) está abaixo da faixa técnica estimada; será necessário fasear escopo ou priorizar etapas essenciais.`
      );
    }

    if (desiredWeeks !== null && desiredWeeks < estimatedDurationWeeks) {
      limitations.push(
        `O prazo desejado (${desiredWeeks} semanas) é mais curto que a referência técnica (${estimatedDurationWeeks} semanas); pode exigir equipe maior ou faseamento.`
      );
    }

    if (input.defined_materials && input.defined_materials.length > 0) {
      assumptions.push(
        `Materiais já informados considerados como ponto de partida: ${input.defined_materials}.`
      );
    }

    return {
      option_order,
      approach_key,
      title: scenario.title,
      summary: scenario.summary(input),
      goal_alignment: scenario.goalAlignment(input),
      pros: scenario.pros,
      limitations,
      estimated_cost_min: estimatedCostMin,
      estimated_cost_max: estimatedCostMax,
      estimated_duration_weeks: estimatedDurationWeeks,
      estimated_savings: estimatedSavings,
      stage_allocation: stageAllocation,
      assumptions,
      generated_by: "deterministic",
    };
  });
}

const GEMINI_PERSONALIZATION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    proposals: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          approach_key: {
            type: Type.STRING,
            enum: ["economica", "equilibrada", "sustentavel"],
          },
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          goal_alignment: { type: Type.STRING },
          pros: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          limitations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          contextual_recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          "approach_key",
          "title",
          "summary",
          "goal_alignment",
          "pros",
          "limitations",
          "contextual_recommendations",
        ],
      },
    },
  },
  required: ["proposals"],
};

interface GeminiProposalOverlay {
  approach_key: ApproachKey;
  title: string;
  summary: string;
  goal_alignment: string;
  pros: string[];
  limitations: string[];
  contextual_recommendations: string[];
}

function buildGeminiPrompt(
  input: PlanningQuestionnaireInput,
  deterministic: GeneratedPlanProposal[],
  variation: PlanningGenerationVariation
): { systemInstruction: string; prompt: string } {
  const variantIndex = (variation.attempt - 1) % DETERMINISTIC_VARIANTS.length;
  const strategyLabel = DETERMINISTIC_VARIANTS[variantIndex].strategyLabel;
  const isRegeneration =
    variation.attempt > 1 || variation.previous_proposals.length > 0;

  const systemInstruction = [
    "Você é o assistente técnico de planejamento de obras sustentáveis do EcoLar.",
    "Sua tarefa é personalizar os textos de 3 propostas já calculadas (economica, equilibrada e sustentavel) em português do Brasil claro, prático e acessível.",
    "REGRAS OBRIGATÓRIAS:",
    "1. NUNCA altere, contradiga ou invente valores em reais, prazos em semanas, percentuais ou garantias absolutas fora dos números fornecidos.",
    "2. Se o orçamento informado estiver abaixo da faixa estimada ou faltar infraestrutura/projeto, mantenha o alerta realista em limitações.",
    "3. Retorne exatamente 3 itens no array proposals, um para cada approach_key: economica, equilibrada, sustentavel.",
    "4. Seja conciso: títulos até 70 caracteres, resumos de 2 frases, 3 a 4 vantagens, 2 a 3 limitações, 2 recomendações contextuais práticas por proposta.",
    ...(isRegeneration
      ? [
          "5. REGENERAÇÃO SOLICITADA: O usuário clicou em 'Gerar novamente' buscando novas ideias. Você DEVE propor 3 alternativas GENUINAMENTE DIFERENTES das propostas anteriores em título, estratégia construtiva, escolhas de materiais, método de execução/faseamento e recomendações práticas, mantendo o mesmo orçamento e coerência com os números fornecidos.",
        ]
      : []),
  ].join("\n");

  const compactContext = {
    rodada_geracao: {
      attempt: variation.attempt,
      regeneration_seed: variation.regeneration_seed,
      foco_estrategico_desta_rodada: strategyLabel,
    },
    ...(variation.previous_proposals.length > 0
      ? {
          propostas_anteriores_nao_repetir: variation.previous_proposals,
        }
      : {}),
    obra: {
      nome: input.name,
      tipo: WORK_TYPE_LABELS[input.work_type],
      cidade: `${input.city}/${input.state_uf}`,
      clima: input.climate_region,
      terreno: input.terrain_type,
      area_m2: input.area_m2,
      orcamento_informado: input.total_budget,
      beneficiarios: input.beneficiaries_count,
      projeto_arquitetonico: input.architectural_plan_level,
      infra: {
        agua: input.has_water,
        energia: input.has_electricity,
        saneamento: input.has_sanitation,
      },
      objetivo_principal: GOAL_LABELS[input.main_goal],
      prioridades: input.priorities,
      materiais_definidos: input.defined_materials || "nenhum informado",
    },
    cenarios_calculados: deterministic.map((p) => ({
      approach_key: p.approach_key,
      titulo_referencia_rodada: p.title,
      faixa_custo_min: p.estimated_cost_min,
      faixa_custo_max: p.estimated_cost_max,
      duracao_semanas: p.estimated_duration_weeks,
      economia_potencial: p.estimated_savings,
      etapas: p.stage_allocation.map((s) => `${s.name} (${s.weight_pct}%)`),
      limitacoes_base: p.limitations,
    })),
  };

  return {
    systemInstruction,
    prompt: isRegeneration
      ? `Gere 3 NOVAS alternativas (rodada #${variation.attempt}, foco: ${strategyLabel}) genuinamente diferentes das propostas anteriores em abordagem, materiais e faseamento, sem contradizer os números calculados:\n${JSON.stringify(
          compactContext
        )}`
      : `Personalize as 3 propostas para esta obra sem contradizer os números calculados:\n${JSON.stringify(
          compactContext
        )}`,
  };
}

function cleanStringList(value: unknown, fallback: string[], maxItems = 5): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .filter((item): item is string => typeof item === "string" && item.trim().length > 4)
    .map((item) => item.trim())
    .slice(0, maxItems);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }
  return trimmed;
}

function mergeGeminiOverlay(
  deterministic: GeneratedPlanProposal[],
  rawJsonText: string
): GeneratedPlanProposal[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonCodeFences(rawJsonText));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { proposals?: unknown }).proposals)) {
    return null;
  }

  const rawList = (parsed as { proposals: unknown[] }).proposals;
  const byKey = new Map<ApproachKey, GeminiProposalOverlay>();

  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const key = obj.approach_key;
    if (key !== "economica" && key !== "equilibrada" && key !== "sustentavel") continue;
    if (
      typeof obj.title !== "string" ||
      obj.title.trim().length < 4 ||
      typeof obj.summary !== "string" ||
      obj.summary.trim().length < 15 ||
      typeof obj.goal_alignment !== "string" ||
      obj.goal_alignment.trim().length < 10
    ) {
      continue;
    }

    byKey.set(key, {
      approach_key: key,
      title: obj.title.trim(),
      summary: obj.summary.trim(),
      goal_alignment: obj.goal_alignment.trim(),
      pros: Array.isArray(obj.pros) ? (obj.pros as string[]) : [],
      limitations: Array.isArray(obj.limitations) ? (obj.limitations as string[]) : [],
      contextual_recommendations: Array.isArray(obj.contextual_recommendations)
        ? (obj.contextual_recommendations as string[])
        : [],
    });
  }

  if (byKey.size !== 3) {
    return null;
  }

  return deterministic.map((base) => {
    const overlay = byKey.get(base.approach_key)!;
    const recommendations = cleanStringList(overlay.contextual_recommendations, [], 3);
    const mergedAssumptions = [
      ...base.assumptions,
      ...recommendations.map((rec) => `Recomendação contextual: ${rec}`),
    ];

    return {
      ...base,
      title: overlay.title,
      summary: overlay.summary,
      goal_alignment: overlay.goal_alignment,
      pros: cleanStringList(overlay.pros, base.pros, 5),
      limitations: cleanStringList(overlay.limitations, base.limitations, 4),
      assumptions: mergedAssumptions,
      generated_by: "hybrid_ai",
    };
  });
}

export async function generatePlanningProposals(
  input: PlanningQuestionnaireInput,
  options: PlanningEngineOptions = {}
): Promise<PlanningProposalsResponse> {
  const variation: PlanningGenerationVariation = {
    attempt: Math.max(1, Math.floor(options.variation?.attempt ?? 1)),
    regeneration_seed:
      options.variation?.regeneration_seed?.trim() ||
      `gen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    previous_proposals: options.variation?.previous_proposals ?? [],
  };

  const deterministicProposals = buildDeterministicProposals(input, variation);
  const envTimeout = Number(process.env.GEMINI_TIMEOUT_MS);
  const timeoutMs =
    options.timeoutMs ??
    (Number.isFinite(envTimeout) && envTimeout >= 2000 ? envTimeout : DEFAULT_GEMINI_TIMEOUT_MS);
  const resolvedModel =
    (options.model ?? process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL).trim() ||
    DEFAULT_GEMINI_MODEL;

  const resolvedApiKey =
    options.apiKey !== undefined
      ? (options.apiKey ?? "").trim()
      : (process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "").trim();

  const hasValidKey =
    resolvedApiKey.length >= 10 &&
    resolvedApiKey !== "YOUR_GEMINI_API_KEY" &&
    !resolvedApiKey.startsWith("YOUR_");

  if (!options.geminiTextGenerator && !hasValidKey) {
    console.warn(
      `[EcoLar planningEngine] Fallback determinístico (missing_api_key) na rodada #${variation.attempt}.`
    );
    return {
      ok: true,
      generated_by: "deterministic",
      fallback_reason: "missing_api_key",
      model: null,
      attempt: variation.attempt,
      regeneration_seed: variation.regeneration_seed,
      questionnaire_snapshot: input,
      proposals: deterministicProposals,
    };
  }

  const { systemInstruction, prompt } = buildGeminiPrompt(
    input,
    deterministicProposals,
    variation
  );
  const temperature = variation.attempt > 1 ? 0.85 : 0.4;
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    let rawText: string | null = null;

    if (options.geminiTextGenerator) {
      rawText = await options.geminiTextGenerator({
        prompt,
        systemInstruction,
        responseSchema: GEMINI_PERSONALIZATION_SCHEMA,
        temperature,
        signal: controller.signal,
      });
    } else {
      const ai = new GoogleGenAI({ apiKey: resolvedApiKey });
      const response = await ai.models.generateContent({
        model: resolvedModel,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: GEMINI_PERSONALIZATION_SCHEMA,
          temperature,
          thinkingConfig: { thinkingBudget: 0 },
          abortSignal: controller.signal,
        },
      });
      rawText = response.text ?? null;
    }

    if (!rawText) {
      console.warn(
        `[EcoLar planningEngine] Fallback determinístico (empty_ai_response) modelo=${resolvedModel} rodada=#${variation.attempt}.`
      );
      return {
        ok: true,
        generated_by: "deterministic",
        fallback_reason: "empty_ai_response",
        model: null,
        attempt: variation.attempt,
        regeneration_seed: variation.regeneration_seed,
        questionnaire_snapshot: input,
        proposals: deterministicProposals,
      };
    }

    const merged = mergeGeminiOverlay(deterministicProposals, rawText);
    if (!merged) {
      console.warn(
        `[EcoLar planningEngine] Fallback determinístico (invalid_ai_output) modelo=${resolvedModel} rodada=#${variation.attempt}.`
      );
      return {
        ok: true,
        generated_by: "deterministic",
        fallback_reason: "invalid_ai_output",
        model: null,
        attempt: variation.attempt,
        regeneration_seed: variation.regeneration_seed,
        questionnaire_snapshot: input,
        proposals: deterministicProposals,
      };
    }

    return {
      ok: true,
      generated_by: "hybrid_ai",
      fallback_reason: null,
      model: resolvedModel,
      attempt: variation.attempt,
      regeneration_seed: variation.regeneration_seed,
      questionnaire_snapshot: input,
      proposals: merged,
    };
  } catch (err) {
    const isAbort =
      timedOut ||
      controller.signal.aborted ||
      (err instanceof Error && err.name === "AbortError");
    const reason = isAbort ? "timeout" : "provider_error";
    const errMsg = err instanceof Error ? err.message : String(err);

    console.warn(
      `[EcoLar planningEngine] Fallback determinístico (${reason}) modelo=${resolvedModel} rodada=#${variation.attempt}: ${errMsg}`
    );

    return {
      ok: true,
      generated_by: "deterministic",
      fallback_reason: reason,
      model: null,
      attempt: variation.attempt,
      regeneration_seed: variation.regeneration_seed,
      questionnaire_snapshot: input,
      proposals: deterministicProposals,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function handlePlanningProposalsRequest(
  authorizationHeader: string | string[] | undefined,
  body: unknown,
  verifyJwt: (header: string | string[] | undefined) => Promise<{
    ok: boolean;
    status?: number;
    error?: string;
    code?: string;
  }>,
  options: PlanningEngineOptions = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const auth = await verifyJwt(authorizationHeader);
  if (!auth.ok) {
    return {
      status: auth.status ?? 401,
      body: {
        ok: false,
        error: auth.error ?? "Sessão inválida ou expirada.",
        code: auth.code ?? "UNAUTHORIZED",
      },
    };
  }

  const validated = validatePlanningInput(body);
  if (!validated.ok) {
    return {
      status: 400,
      body: {
        ok: false,
        error: validated.error,
        code: "INVALID_PLANNING_INPUT",
      },
    };
  }

  const extractedVariation = extractVariationFromBody(body);
  const mergedVariation: PlanningGenerationVariation = {
    attempt: options.variation?.attempt ?? extractedVariation.attempt,
    regeneration_seed:
      options.variation?.regeneration_seed ?? extractedVariation.regeneration_seed,
    previous_proposals:
      options.variation?.previous_proposals ?? extractedVariation.previous_proposals,
  };

  const result = await generatePlanningProposals(validated.data, {
    ...options,
    variation: mergedVariation,
  });
  return {
    status: 200,
    body: result as unknown as Record<string, unknown>,
  };
}
