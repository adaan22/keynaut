import { describe, expect, it } from "vitest";
import { assertReadOnlySelect } from "./guard.js";

describe("assertReadOnlySelect", () => {
  it("accepts SELECT, WITH, and strips a trailing semicolon", () => {
    expect(assertReadOnlySelect("SELECT * FROM customers;")).toBe("SELECT * FROM customers");
    expect(assertReadOnlySelect("  with t as (select 1) select * from t")).toContain("with t");
    expect(assertReadOnlySelect("(select 1)")).toBe("(select 1)");
  });

  it("rejects empty input", () => {
    expect(() => assertReadOnlySelect("   ")).toThrow(/empty/i);
  });

  it("rejects multiple statements", () => {
    expect(() => assertReadOnlySelect("select 1; select 2")).toThrow(/single statement/i);
    expect(() => assertReadOnlySelect("select 1; drop table customers")).toThrow(/single statement/i);
  });

  it("rejects non-SELECT statements", () => {
    expect(() => assertReadOnlySelect("update customers set email = 'x'")).toThrow(/SELECT/);
    expect(() => assertReadOnlySelect("delete from customers")).toThrow(/SELECT/);
    expect(() => assertReadOnlySelect("drop table customers")).toThrow(/SELECT/);
  });

  it("rejects write keywords nested inside a WITH query", () => {
    expect(() =>
      assertReadOnlySelect("with d as (delete from customers returning *) select * from d"),
    ).toThrow(/DELETE/);
    expect(() => assertReadOnlySelect("select * into backup from customers")).toThrow(/INTO/);
  });

  it("rejects dangerous functions and locking clauses", () => {
    expect(() => assertReadOnlySelect("select pg_read_file('/etc/passwd')")).toThrow(/pg_read_file/);
    expect(() => assertReadOnlySelect("select pg_sleep(100)")).toThrow(/pg_sleep/);
    expect(() => assertReadOnlySelect("select * from customers for update")).toThrow(/UPDATE|locking/i);
  });

  it("does not trip on keywords inside strings or comments", () => {
    expect(assertReadOnlySelect("select 'drop; delete' as note")).toContain("select");
    expect(assertReadOnlySelect("select 1 -- drop table x")).toContain("select 1");
    expect(assertReadOnlySelect("select /* delete */ 1")).toContain("select");
  });

  it("does not let a comment hide a second statement", () => {
    expect(() => assertReadOnlySelect("select 1 /* ; */; drop table x")).toThrow(/single statement/i);
  });

  it("rejects dollar quoting and unterminated literals", () => {
    expect(() => assertReadOnlySelect("select $$ x $$")).toThrow(/Dollar/);
    expect(() => assertReadOnlySelect("select 'oops")).toThrow(/Unterminated/);
  });
});
