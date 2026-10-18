import type { PolicyRule } from "@superbase/shared";
import { describe, expect, it } from "vitest";
import type { Actor } from "../services/auth.js";
import { matchesSubject, resolveMaskRule } from "./resolve.js";

const actor: Actor = {
  id: "u1",
  email: "ada@acme.com",
  name: "Ada Lovelace",
  subject: "sub-1",
  provider: "google",
  orgDomain: "acme.com",
  groups: ["Analysts"],
  kind: "user",
};

const service: Actor = { ...actor, id: "s1", email: "service@superbase", kind: "service", groups: [] };

function rule(overrides: Partial<PolicyRule>): PolicyRule {
  return {
    id: "r1",
    projectId: "p",
    subjectKind: "everyone",
    subjectValue: "",
    scopeKind: "classification",
    scopeValue: "email",
    effect: "mask",
    maskRule: "redact",
    priority: 0,
    createdBy: "admin@acme.com",
    createdAt: "",
    ...overrides,
  };
}

const base = {
  classification: "email" as const,
  columnOverride: null,
  actor,
  schemaName: "public",
  tableName: "customers",
  columnName: "email",
};

describe("matchesSubject", () => {
  it("matches email, domain, group, everyone, and service", () => {
    expect(matchesSubject({ subjectKind: "email", subjectValue: "ADA@acme.com" }, actor)).toBe(true);
    expect(matchesSubject({ subjectKind: "domain", subjectValue: "acme.com" }, actor)).toBe(true);
    expect(matchesSubject({ subjectKind: "group", subjectValue: "analysts" }, actor)).toBe(true);
    expect(matchesSubject({ subjectKind: "everyone", subjectValue: "" }, actor)).toBe(true);
    expect(matchesSubject({ subjectKind: "service", subjectValue: "" }, actor)).toBe(false);
    expect(matchesSubject({ subjectKind: "service", subjectValue: "" }, service)).toBe(true);
    expect(matchesSubject({ subjectKind: "group", subjectValue: "other" }, actor)).toBe(false);
  });
});

describe("resolveMaskRule", () => {
  it("falls back to the classification default with no rules", () => {
    expect(resolveMaskRule({ ...base, rules: [] })).toEqual({
      rule: "email",
      denied: false,
      grantOptional: false,
      matchedRuleId: null,
    });
  });

  it("honors the column override when no rule matches", () => {
    expect(resolveMaskRule({ ...base, columnOverride: "hash", rules: [] }).rule).toBe("hash");
  });

  it("applies a matching mask rule over the column override", () => {
    const result = resolveMaskRule({
      ...base,
      columnOverride: "hash",
      rules: [rule({ subjectKind: "group", subjectValue: "Analysts", maskRule: "token" })],
    });
    expect(result.rule).toBe("token");
    expect(result.matchedRuleId).toBe("r1");
  });

  it("ignores rules for other subjects", () => {
    const result = resolveMaskRule({
      ...base,
      rules: [rule({ subjectKind: "group", subjectValue: "Admins", maskRule: "token" })],
    });
    expect(result.rule).toBe("email");
  });

  it("prefers column scope over table and classification scope", () => {
    const result = resolveMaskRule({
      ...base,
      rules: [
        rule({ id: "cls", scopeKind: "classification", scopeValue: "email", maskRule: "hash", priority: 99 }),
        rule({ id: "tbl", scopeKind: "table", scopeValue: "public.customers", maskRule: "token", priority: 50 }),
        rule({ id: "col", scopeKind: "column", scopeValue: "public.customers.email", maskRule: "last4" }),
      ],
    });
    expect(result.matchedRuleId).toBe("col");
    expect(result.rule).toBe("last4");
  });

  it("breaks same-scope ties by priority", () => {
    const result = resolveMaskRule({
      ...base,
      rules: [
        rule({ id: "low", maskRule: "hash", priority: 1 }),
        rule({ id: "high", maskRule: "token", priority: 5 }),
      ],
    });
    expect(result.matchedRuleId).toBe("high");
  });

  it("lets deny win a full tie", () => {
    const result = resolveMaskRule({
      ...base,
      rules: [
        rule({ id: "allow", effect: "allow_unmask", maskRule: null }),
        rule({ id: "deny", effect: "deny", maskRule: null }),
      ],
    });
    expect(result).toMatchObject({ rule: "redact", denied: true, grantOptional: false, matchedRuleId: "deny" });
  });

  it("marks allow_unmask as grant-optional while keeping the base rule", () => {
    const result = resolveMaskRule({
      ...base,
      rules: [rule({ effect: "allow_unmask", maskRule: null })],
    });
    expect(result).toMatchObject({ rule: "email", grantOptional: true, denied: false });
  });

  it("matches table and column scopes case-insensitively", () => {
    const result = resolveMaskRule({
      ...base,
      rules: [rule({ scopeKind: "column", scopeValue: "PUBLIC.Customers.EMAIL", maskRule: "token" })],
    });
    expect(result.rule).toBe("token");
  });
});
