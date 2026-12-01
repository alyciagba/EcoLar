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

export interface PlanningProposalsResponse {
  ok: true;
  generated_by: ProposalGeneratorMode;
  fallback_reason: string | null;
  model: string | null;
  questionnaire_snapshot: PlanningQuestionnaireInput;
  proposals: GeneratedPlanProposal[];
}

export interface PlanningEngineOptions {
  apiKey?: string | null;
  timeoutMs?: number;
  geminiTextGenerator?: (params: {
    prompt: string;
    systemInstruction: string;
    responseSchema: Schema;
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
const DEFAULT_GEMINI_TIMEOUT_MS = 7500;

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

export function buildDeterministicProposals(
  input: PlanningQuestionnaireInput
): GeneratedPlanProposal[] {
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

  const scenarios: Array<{
    option_order: 1 | 2 | 3;
    approach_key: ApproachKey;
    title: string;
    costMultiplier: number;
    weeksDelta: number;
    savingsRate: number;
    summary: string;
    goalAlignment: string;
    pros: string[];
    limitations: string[];
    extraAssumptions: string[];
  }> = [
    {
      option_order: 1,
      approach_key: "economica",
      title: "Proposta Econômica — Controle Máximo de Caixa",
      costMultiplier: 0.88,
      weeksDelta: input.main_goal === "acelerar_obra" ? -1 : 0,
      savingsRate: 0.12,
      summary: `Foco em proteger o orçamento da sua ${WORK_TYPE_LABELS[input.work_type]} de ${input.area_m2} m² em ${input.city}/${input.state_uf}, priorizando materiais padronizados, compras fracionadas por etapa e corte de desperdício no canteiro.`,
      goalAlignment:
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
    {
      option_order: 2,
      approach_key: "equilibrada",
      title: "Proposta Equilibrada — Custo-Benefício e Conforto",
      costMultiplier: 1.0,
      weeksDelta: 0,
      savingsRate: 0.09,
      summary: `Equilibra investimento inicial, conforto térmico para ${input.beneficiaries_count} morador(es) e durabilidade na sua ${WORK_TYPE_LABELS[input.work_type]} em ${input.city}/${input.state_uf}, incorporando soluções sustentáveis de retorno rápido.`,
      goalAlignment: `Traduz o objetivo de ${GOAL_LABELS[input.main_goal]} em um plano realista que evita tanto cortes excessivos quanto gastos acima da necessidade real da obra.`,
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
    {
      option_order: 3,
      approach_key: "sustentavel",
      title: "Proposta Sustentável — Alta Eficiência e Baixo Impacto",
      costMultiplier: 1.1,
      weeksDelta: 2,
      savingsRate: 0.16,
      summary: `Maximiza eficiência térmica, economia de água e redução de resíduos na sua ${WORK_TYPE_LABELS[input.work_type]} (${input.area_m2} m²), combinando cobertura refletiva, modulação de materiais e preparo para energias limpas.`,
      goalAlignment:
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
  ];

  return scenarios.map((scenario) => {
    const scenarioMid = technicalMidpoint * scenario.costMultiplier;
    const estimatedCostMin = roundTo100(scenarioMid * (1 - spreadPct));
    const estimatedCostMax = Math.max(
      estimatedCostMin,
      roundTo100(scenarioMid * (1 + spreadPct))
    );
    const estimatedDurationWeeks = Math.max(3, baseWeeks + scenario.weeksDelta);
    const estimatedSavings = roundTo100(scenarioMid * scenario.savingsRate);

    const rawWeights = stageTemplates.map((tpl) => {
      if (scenario.approach_key === "economica") return tpl.baseWeight + tpl.ecoDelta;
      if (scenario.approach_key === "sustentavel") return tpl.baseWeight + tpl.sustDelta;
      return tpl.baseWeight;
    });

    const weights = normalizeWeights(rawWeights);
    const budgetBaseForStages = input.total_budget > 0 ? input.total_budget : roundTo100(scenarioMid);
    const plannedAmounts = computeBudgetSplit(weights, budgetBaseForStages);

    const stageAllocation: StageAllocationItem[] = stageTemplates.map((tpl, index) => ({
      name: tpl.name,
      sort_order: index,
      weight_pct: weights[index],
      planned_amount: plannedAmounts[index],
      initial_tasks: tpl.tasks(input, scenario.approach_key),
    }));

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
      option_order: scenario.option_order,
      approach_key: scenario.approach_key,
      title: scenario.title,
      summary: scenario.summary,
      goal_alignment: scenario.goalAlignment,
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
  deterministic: GeneratedPlanProposal[]
): { systemInstruction: string; prompt: string } {
  const systemInstruction = [
    "Você é o assistente técnico de planejamento de obras sustentáveis do EcoLar.",
    "Sua tarefa é personalizar os textos de 3 propostas já calculadas (economica, equilibrada e sustentavel) em português do Brasil claro, prático e acessível.",
    "REGRAS OBRIGATÓRIAS:",
    "1. NUNCA altere, contradiga ou invente valores em reais, prazos em semanas, percentuais ou garantias absolutas fora dos números fornecidos.",
    "2. Se o orçamento informado estiver abaixo da faixa estimada ou faltar infraestrutura/projeto, mantenha o alerta realista em limitações.",
    "3. Retorne exatamente 3 itens no array proposals, um para cada approach_key: economica, equilibrada, sustentavel.",
    "4. Seja conciso: títulos até 70 caracteres, resumos de 2 frases, 3 a 4 vantagens, 2 a 3 limitações, 2 recomendações contextuais práticas por proposta.",
  ].join("\n");

  const compactContext = {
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
    prompt: `Personalize as 3 propostas para esta obra sem contradizer os números calculados:\n${JSON.stringify(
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

function mergeGeminiOverlay(
  deterministic: GeneratedPlanProposal[],
  rawJsonText: string
): GeneratedPlanProposal[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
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
  const deterministicProposals = buildDeterministicProposals(input);
  const timeoutMs = options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;

  const resolvedApiKey =
    options.apiKey !== undefined
      ? (options.apiKey ?? "").trim()
      : (process.env.GEMINI_API_KEY ?? "").trim();

  const hasValidKey =
    resolvedApiKey.length >= 10 &&
    resolvedApiKey !== "YOUR_GEMINI_API_KEY" &&
    !resolvedApiKey.startsWith("YOUR_");

  if (!options.geminiTextGenerator && !hasValidKey) {
    return {
      ok: true,
      generated_by: "deterministic",
      fallback_reason: "missing_api_key",
      model: null,
      questionnaire_snapshot: input,
      proposals: deterministicProposals,
    };
  }

  const { systemInstruction, prompt } = buildGeminiPrompt(input, deterministicProposals);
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
        signal: controller.signal,
      });
    } else {
      const ai = new GoogleGenAI({ apiKey: resolvedApiKey });
      const response = await ai.models.generateContent({
        model: DEFAULT_GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: GEMINI_PERSONALIZATION_SCHEMA,
          temperature: 0.3,
          thinkingConfig: { thinkingBudget: 0 },
          abortSignal: controller.signal,
        },
      });
      rawText = response.text ?? null;
    }

    if (!rawText) {
      return {
        ok: true,
        generated_by: "deterministic",
        fallback_reason: "empty_ai_response",
        model: null,
        questionnaire_snapshot: input,
        proposals: deterministicProposals,
      };
    }

    const merged = mergeGeminiOverlay(deterministicProposals, rawText);
    if (!merged) {
      return {
        ok: true,
        generated_by: "deterministic",
        fallback_reason: "invalid_ai_output",
        model: null,
        questionnaire_snapshot: input,
        proposals: deterministicProposals,
      };
    }

    return {
      ok: true,
      generated_by: "hybrid_ai",
      fallback_reason: null,
      model: DEFAULT_GEMINI_MODEL,
      questionnaire_snapshot: input,
      proposals: merged,
    };
  } catch (err) {
    const isAbort =
      timedOut ||
      controller.signal.aborted ||
      (err instanceof Error && err.name === "AbortError");

    return {
      ok: true,
      generated_by: "deterministic",
      fallback_reason: isAbort ? "timeout" : "provider_error",
      model: null,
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

  const result = await generatePlanningProposals(validated.data, options);
  return {
    status: 200,
    body: result as unknown as Record<string, unknown>,
  };
}
