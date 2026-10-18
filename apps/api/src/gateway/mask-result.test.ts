import { describe, expect, it } from "vitest";
import { maskResultRows, type ResultColumnPlan } from "./mask-result.js";

const origin = { schemaName: "public", tableName: "customers", columnName: "email" };

describe("maskResultRows", () => {
  const row = { email: "ada.lovelace@acme.com", plan_total: 42, created: new Date("2024-03-05T10:00:00Z") };

  it("masks origin-mapped columns by rule", () => {
    const plan: ResultColumnPlan[] = [{ name: "email", rule: "email", unmasked: false, origin }];
    expect(maskResultRows([row], plan)[0].email).toBe("a***@acme.com");
  });

  it("shows raw values when unmasked", () => {
    const plan: ResultColumnPlan[] = [{ name: "email", rule: "email", unmasked: true, origin }];
    expect(maskResultRows([row], plan)[0].email).toBe("ada.lovelace@acme.com");
  });

  it("shows raw values when the rule is none and formats dates", () => {
    const plan: ResultColumnPlan[] = [
      { name: "plan_total", rule: "none", unmasked: false, origin: null },
      { name: "created", rule: "none", unmasked: false, origin: null },
    ];
    const [out] = maskResultRows([row], plan);
    expect(out.plan_total).toBe(42);
    expect(out.created).toBe("2024-03-05");
  });

  it("redacts columns missing from the plan (fail closed)", () => {
    const [out] = maskResultRows([row], []);
    expect(out.email).toBe("***");
    expect(out.plan_total).toBe("***");
  });

  it("redacts unknown-origin columns planned as redact even if numeric", () => {
    const plan: ResultColumnPlan[] = [{ name: "plan_total", rule: "redact", unmasked: false, origin: null }];
    expect(maskResultRows([row], plan)[0].plan_total).toBe("***");
  });

  it("keeps nulls as null", () => {
    const plan: ResultColumnPlan[] = [{ name: "email", rule: "email", unmasked: false, origin }];
    expect(maskResultRows([{ email: null }], plan)[0].email).toBeNull();
  });
});
