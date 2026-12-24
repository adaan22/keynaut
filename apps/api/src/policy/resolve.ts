import {
  effectiveMaskRule,
  type AppliedMaskRule,
  type Classification,
  type PolicyRule,
  type PolicyScopeKind,
} from "@superbase/shared";
import type { Actor } from "../services/auth.js";

export type PolicySubject = Pick<PolicyRule, "subjectKind" | "subjectValue">;

export type ResolvedMask = {
  rule: AppliedMaskRule;
  /** Full redact, never unmaskable by grant. */
  denied: boolean;
  /** Subject may see clear values without a JIT grant. */
  grantOptional: boolean;
  /** Rule that decided the outcome, null when the column default applied. */
  matchedRuleId: string | null;
};

export type ResolveInput = {
  classification: Classification;
  columnOverride: string | null | undefined;
  rules: PolicyRule[];
  actor: Actor;
  schemaName: string;
  tableName: string;
  columnName: string;
};

const SCOPE_SPECIFICITY: Record<PolicyScopeKind, number> = {
  classification: 1,
  table: 2,
  column: 3,
};

export function matchesSubject(subject: PolicySubject, actor: Actor): boolean {
  const value = subject.subjectValue.trim().toLowerCase();
  switch (subject.subjectKind) {
    case "everyone":
      return true;
    case "service":
      return actor.kind === "service";
    case "email":
      return actor.email.toLowerCase() === value;
    case "domain": {
      const domain = (actor.orgDomain ?? actor.email.split("@")[1] ?? "").toLowerCase();
      return domain === value;
    }
    case "group":
      return actor.groups.some((group) => group.toLowerCase() === value);
    default:
      return false;
  }
}

function matchesScope(rule: PolicyRule, input: ResolveInput): boolean {
  const scope = rule.scopeValue.trim().toLowerCase();
  const table = `${input.schemaName}.${input.tableName}`.toLowerCase();
  switch (rule.scopeKind) {
    case "classification":
      return scope === input.classification;
    case "table":
      return scope === table;
    case "column":
      return scope === `${table}.${input.columnName}`.toLowerCase();
    default:
      return false;
  }
}

function compareRules(a: PolicyRule, b: PolicyRule): number {
  const specificity = SCOPE_SPECIFICITY[b.scopeKind] - SCOPE_SPECIFICITY[a.scopeKind];
  if (specificity !== 0) return specificity;
  if (b.priority !== a.priority) return b.priority - a.priority;
  // Same scope and priority: the safer effect wins.
  const rank = (rule: PolicyRule) => (rule.effect === "deny" ? 0 : rule.effect === "mask" ? 1 : 2);
  return rank(a) - rank(b);
}

/**
 * Pick the single winning rule for a column and actor.
 * Specificity (column > table > classification), then priority, then safest effect.
 */
export function resolveMaskRule(input: ResolveInput): ResolvedMask {
  const base = effectiveMaskRule(input.classification, input.columnOverride);
  const winner = input.rules
    .filter((rule) => matchesSubject(rule, input.actor) && matchesScope(rule, input))
    .sort(compareRules)[0];

  if (!winner) {
    return { rule: base, denied: false, grantOptional: false, matchedRuleId: null };
  }
  if (winner.effect === "deny") {
    return { rule: "redact", denied: true, grantOptional: false, matchedRuleId: winner.id };
  }
  if (winner.effect === "allow_unmask") {
    return { rule: base, denied: false, grantOptional: true, matchedRuleId: winner.id };
  }
  return {
    rule: winner.maskRule ?? base,
    denied: false,
    grantOptional: false,
    matchedRuleId: winner.id,
  };
}
