// Reading numbers the user typed. Some phone keyboards type "," as the decimal mark.

/** "79.8" or "79,8" -> 79.8; anything else (empty, letters, "7.8.1") -> null. */
export function parseDecimal(text: string): number | null {
  const cleaned = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** "176" -> 176; decimals or anything else -> null. */
export function parseWhole(text: string): number | null {
  const cleaned = text.trim();
  return /^\d+$/.test(cleaned) ? Number(cleaned) : null;
}

/** A number as text for a field: 79.8 -> "79.8", null -> "". */
export function numberText(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}
