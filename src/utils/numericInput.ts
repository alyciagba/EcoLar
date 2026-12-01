/**
 * Utilitários para campos numéricos e monetários com estado de edição em string controlada.
 * Permite apagar 100% do campo ("") durante a digitação e aceita vírgula ou ponto em decimais.
 */

export function sanitizeDecimalInput(raw: string): string {
  // Permite apenas dígitos, ponto e vírgula, no máximo um separador decimal
  const cleaned = raw.replace(/[^\d.,]/g, "");
  const firstSepIdx = cleaned.search(/[.,]/);
  if (firstSepIdx === -1) return cleaned;
  const intPart = cleaned.slice(0, firstSepIdx);
  const sep = cleaned[firstSepIdx];
  const decPart = cleaned.slice(firstSepIdx + 1).replace(/[.,]/g, "");
  return `${intPart}${sep}${decPart}`;
}

export function sanitizeIntegerInput(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function parseDecimalInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseIntegerInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatInitialNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "";
  return String(value).replace(".", ",");
}
