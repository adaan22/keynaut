import type { AppliedMaskRule } from "@superbase/shared";
import { maskValue } from "../pii/mask.js";

export type ResultColumnPlan = {
  /** Output column name as returned by the query. */
  name: string;
  /** Rule to apply when not unmasked. `redact` is used for columns with no known origin. */
  rule: AppliedMaskRule;
  /** Show raw value (active grant, allow_unmask, or rule `none`). */
  unmasked: boolean;
  /** Source column, null when the output column has no traceable origin. */
  origin: { schemaName: string; tableName: string; columnName: string } | null;
};

function toPlain(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "bigint") return value.toString();
  return value;
}

/**
 * Mask each row according to the per-column plan.
 * Columns missing from the plan are fully redacted (fail closed).
 */
export function maskResultRows(
  rows: Array<Record<string, unknown>>,
  plan: ResultColumnPlan[],
): Array<Record<string, unknown>> {
  const byName = new Map(plan.map((entry) => [entry.name, entry]));
  return rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [name, raw] of Object.entries(row)) {
      const entry = byName.get(name);
      if (!entry) {
        out[name] = maskValue(raw, "redact");
        continue;
      }
      out[name] = entry.unmasked || entry.rule === "none" ? toPlain(raw) : maskValue(raw, entry.rule);
    }
    return out;
  });
}
