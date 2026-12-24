import { describe, expect, it } from "vitest";
import { classifyColumn, type ClassifierRule } from "./classify.js";

const employeeId: ClassifierRule = {
  matchKind: "column_name",
  pattern: "^emp_?id$",
  classification: "account_number",
  confidence: 0.9,
};

const policyNumber: ClassifierRule = {
  matchKind: "value",
  pattern: "^POL-\\d{6}$",
  classification: "account_number",
  confidence: 0.8,
};

describe("classifyColumn custom classifiers", () => {
  it("falls back to built-in detection with no custom rules", () => {
    expect(classifyColumn("email", "text", ["a@b.com"])).toMatchObject({
      classification: "email",
      source: "builtin",
    });
  });

  it("matches a custom column-name rule", () => {
    expect(classifyColumn("emp_id", "text", [], [employeeId])).toEqual({
      classification: "account_number",
      confidence: 0.9,
      source: "custom",
    });
  });

  it("runs custom rules before built-ins", () => {
    const override: ClassifierRule = {
      matchKind: "column_name",
      pattern: "^email$",
      classification: "none",
      confidence: 1,
    };
    expect(classifyColumn("email", "text", ["a@b.com"], [override])).toMatchObject({
      classification: "none",
      source: "custom",
    });
  });

  it("matches a custom value rule only above the sample ratio", () => {
    const hit = ["POL-123456", "POL-654321", "POL-111111"];
    expect(classifyColumn("ref", "text", hit, [policyNumber])).toMatchObject({
      classification: "account_number",
      source: "custom",
    });
    const miss = ["POL-123456", "other", "x", "y"];
    expect(classifyColumn("ref", "text", miss, [policyNumber]).source).toBe("builtin");
  });

  it("skips invalid patterns instead of throwing", () => {
    const bad: ClassifierRule = { ...employeeId, pattern: "(" };
    expect(classifyColumn("emp_id", "text", [], [bad]).source).toBe("builtin");
  });
});
