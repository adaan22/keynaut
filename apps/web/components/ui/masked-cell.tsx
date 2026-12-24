export type CellState = "masked" | "unmasked" | "clear";

/**
 * One data value. Masked values read as a black redaction bar, values opened
 * by a grant or policy read as highlighter, everything else is plain.
 */
export function MaskedCell({ value, state }: { value: unknown; state: CellState }) {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground">—</span>;
  }
  const text = String(value);
  if (state === "masked") return <span className="redact app-mono">{text}</span>;
  if (state === "unmasked") return <span className="hl app-mono">{text}</span>;
  return <span className="app-mono">{text}</span>;
}
