import { describe, expect, it } from "vitest";
import { checkDefinition } from "./comparison-input.js";
import { cleanConfig } from "./connectors.js";

const base = { sourceRef: { table: "public.orders" }, targetRef: { table: "wh.orders" }, keys: ["id"], fields: [] };

describe("checkDefinition", () => {
  it("accepts a table pair", () => {
    expect(checkDefinition(base)).toEqual(base);
  });
  it("rejects SQL that writes", () => {
    const sql = { query: "DELETE FROM orders" };
    expect(() => checkDefinition({ ...base, sourceRef: sql, targetRef: sql })).toThrow(/SELECT/);
  });
  it("needs custom SQL on both sides", () => {
    expect(() => checkDefinition({ ...base, sourceRef: { query: "SELECT 1" } })).toThrow(/both sides/);
  });
  it("rejects a column name that could carry SQL or CLI syntax", () => {
    expect(() => checkDefinition({ ...base, keys: ["id,name"] })).toThrow(/Invalid column/);
  });
});

describe("cleanConfig", () => {
  it("drops settings the connector does not declare", () => {
    const config = cleanConfig("Postgres", {
      host: "h", port: "5432", user: "u", password: "p", database: "d", secret_manager_type: "gcp",
    });
    expect(config.ssl_mode).toBe("verify-full");
    expect(Object.keys(config)).toEqual(["host", "port", "user", "password", "database", "ssl_mode", "ca_certificate"]);
  });
});
