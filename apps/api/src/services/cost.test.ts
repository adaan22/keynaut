import { describe, expect, it } from "vitest";
import { checkSchedule, planRun } from "./cost.js";

const schedule = { intervalMinutes: 5, graceMinutes: 0, changeColumn: null, fullEveryHours: 24 };

describe("checkSchedule", () => {
  it("leaves ordinary databases alone", () => {
    expect(() => checkSchedule(schedule, ["Postgres", "MySQL"])).not.toThrow();
  });
  it("limits warehouses to daily without a change column, hourly with one", () => {
    const types = ["Postgres", "BigQuery"];
    expect(() => checkSchedule(schedule, types)).toThrow(/last updated/);
    expect(() => checkSchedule({ ...schedule, intervalMinutes: 1440 }, types)).not.toThrow();
    expect(() => checkSchedule({ ...schedule, changeColumn: "updated_at" }, types)).toThrow(/hourly/);
    expect(() => checkSchedule({ ...schedule, changeColumn: "updated_at", intervalMinutes: 60 }, types)).not.toThrow();
    expect(() => checkSchedule({ ...schedule, intervalMinutes: null, fullEveryHours: 1 }, types)).toThrow(/once a day/);
  });
});

describe("planRun", () => {
  const now = new Date("2026-01-02T12:00:00Z");
  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
  const input = {
    changeColumn: "updated_at",
    fullEveryHours: 24,
    graceMinutes: 0,
    lastFullAt: hoursAgo(3),
    lastSuccessAt: hoursAgo(1),
    forceFull: false,
    overlapMinutes: 60,
    now,
  };
  it("reads only changes between full checks, with an overlap", () => {
    expect(planRun(input)).toEqual({ mode: "changes", since: hoursAgo(2).toISOString() });
  });
  it("reads everything when due, asked, or it has no change column", () => {
    expect(planRun({ ...input, lastFullAt: hoursAgo(25) }).mode).toBe("full");
    expect(planRun({ ...input, lastFullAt: null }).mode).toBe("full");
    expect(planRun({ ...input, forceFull: true }).mode).toBe("full");
    expect(planRun({ ...input, changeColumn: null }).mode).toBe("full");
  });
  it("does not retry a failed full check on every run", () => {
    expect(planRun({ ...input, lastSuccessAt: null }).mode).toBe("changes");
  });
});
