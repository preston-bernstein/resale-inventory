/** Parses a raw numeric field and assigns it under `key` only when non-blank and parseable — silently omitted otherwise. */
export function assignOptionalNumber(
  body: Record<string, unknown>,
  key: string,
  rawValue: string,
  parser: (s: string) => number,
): void {
  if (rawValue.trim() === '') return;
  const parsed = parser(rawValue);
  if (!isNaN(parsed)) body[key] = parsed;
}

/** Assigns the trimmed text under `key` only when non-blank. */
export function assignOptionalText(body: Record<string, unknown>, key: string, rawValue: string): void {
  if (rawValue.trim()) body[key] = rawValue.trim();
}

export function parseInteger(raw: string): number {
  return parseInt(raw, 10);
}
