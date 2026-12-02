/**
 * Utilitários para campos numéricos e monetários (pt-BR) com estado de edição em string controlada.
 * - Permite apagar 100% do campo ("") durante a digitação.
 * - Nunca prende um "0" à esquerda ao digitar novos números (ex.: "020000" -> "20000").
 * - Converte para número apenas no onBlur ou no submit, mantendo o cursor fluido.
 */

function stripRedundantLeadingZeros(intPart: string): string {
  if (!intPart) return "";
  // Mantém pontos de milhar se houver, mas remove zeros redundantes antes de outro dígito
  const stripped = intPart.replace(/^0+(?=\d)/, "");
  return stripped || "0";
}

export function isZeroLikeInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^0+(?:[.,]0*)?$/.test(trimmed);
}

/**
 * Sanitiza a digitação em campos monetários (R$) sem reformatar agressivamente a cada tecla.
 * Aceita dígitos, ponto de milhar ou decimal e vírgula decimal (até 2 casas após a vírgula).
 */
export function sanitizeCurrencyInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.,]/g, "");
  if (!cleaned) return "";

  const commaIdx = cleaned.indexOf(",");
  if (commaIdx !== -1) {
    const rawInt = cleaned.slice(0, commaIdx);
    const intPart = rawInt ? stripRedundantLeadingZeros(rawInt) : "0";
    const decPart = cleaned
      .slice(commaIdx + 1)
      .replace(/[.,]/g, "")
      .slice(0, 2);
    return `${intPart},${decPart}`;
  }

  // Sem vírgula: permite dígitos e pontos (milhar pt-BR como 20.000 ou decimal 1250.50)
  // Evita pontos duplicados consecutivos ou ponto no início
  const normalizedDots = cleaned.replace(/\.{2,}/g, ".").replace(/^\./, "0.");
  const firstDotIdx = normalizedDots.indexOf(".");
  if (firstDotIdx === -1) {
    return stripRedundantLeadingZeros(normalizedDots);
  }

  const beforeDot = normalizedDots.slice(0, firstDotIdx);
  const afterDot = normalizedDots.slice(firstDotIdx);
  return `${stripRedundantLeadingZeros(beforeDot)}${afterDot}`;
}

/**
 * Converte string monetária em número com segurança para padrões pt-BR e decimal com ponto:
 * - "20.000,50" -> 20000.5
 * - "20.000" -> 20000 (ponto de milhar brasileiro)
 * - "1.250.000" -> 1250000
 * - "1250.50" -> 1250.5
 * - "0.500" -> 0.5
 * - "" -> null
 */
export function parseCurrencyInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let normalized: string;
  if (trimmed.includes(",")) {
    normalized = trimmed.replace(/\./g, "").replace(",", ".");
  } else if (trimmed.includes(".")) {
    const parts = trimmed.split(".");
    if (parts.length > 2) {
      normalized = trimmed.replace(/\./g, "");
    } else {
      const [intPart, decPart] = parts;
      if (
        decPart.length === 3 &&
        intPart.length > 0 &&
        !/^0+$/.test(intPart)
      ) {
        normalized = `${intPart}${decPart}`;
      } else {
        normalized = trimmed;
      }
    }
  } else {
    normalized = trimmed;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return Math.round(parsed * 100) / 100;
}

/**
 * Formata valor numérico para exibição em campo monetário pt-BR (ex.: 20000 -> "20.000,00").
 */
export function formatCurrencyInput(
  value: number | null | undefined,
  options?: { emptyOnZero?: boolean }
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "";
  }
  if (options?.emptyOnZero && value === 0) {
    return "";
  }
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Sanitiza campos numéricos decimais simples (m², quantidade) mantendo edição livre.
 */
export function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.,]/g, "");
  if (!cleaned) return "";

  const firstSepIdx = cleaned.search(/[.,]/);
  if (firstSepIdx === -1) {
    return stripRedundantLeadingZeros(cleaned);
  }

  const rawInt = cleaned.slice(0, firstSepIdx);
  const intPart = rawInt ? stripRedundantLeadingZeros(rawInt) : "0";
  const sep = cleaned[firstSepIdx];
  const decPart = cleaned.slice(firstSepIdx + 1).replace(/[.,]/g, "");
  return `${intPart}${sep}${decPart}`;
}

export function sanitizeIntegerInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return stripRedundantLeadingZeros(digits);
}

export function parseDecimalInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let normalized: string;
  if (trimmed.includes(",") && trimmed.includes(".")) {
    normalized = trimmed.replace(/\./g, "").replace(",", ".");
  } else {
    normalized = trimmed.replace(",", ".");
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseIntegerInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatDecimalInput(
  value: number | null | undefined,
  options?: { maxFractionDigits?: number; emptyOnZero?: boolean }
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "";
  }
  if (options?.emptyOnZero && value === 0) {
    return "";
  }
  const maxFrac = options?.maxFractionDigits ?? 2;
  const rounded = Number(value.toFixed(maxFrac));
  return String(rounded).replace(".", ",");
}

export function formatInitialNumber(value: number | null | undefined): string {
  return formatDecimalInput(value);
}
