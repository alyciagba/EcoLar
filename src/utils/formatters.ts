export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumberBR(value: number, decimals = 0): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export const WORK_TYPE_LABELS: Record<string, string> = {
  construcao: "Construção nova",
  reforma: "Reforma",
  ampliacao: "Ampliação",
  regularizacao: "Regularização",
};

export const GOAL_LABELS: Record<string, string> = {
  economizar: "Economizar dinheiro",
  reduzir_impacto: "Reduzir impacto ambiental",
  conforto_termico: "Melhorar conforto térmico",
  acelerar_obra: "Acelerar a obra",
  evitar_desperdicio: "Evitar desperdício de materiais",
};

export const STAGE_OPTIONS = [
  "Planejamento e Terreno",
  "Fundação e Alicerce",
  "Impermeabilização",
  "Alvenaria e Estrutura",
  "Cobertura e Telhado",
  "Instalações Hidráulicas e Elétricas",
  "Reboco e Piso",
  "Acabamento e Pintura",
];
