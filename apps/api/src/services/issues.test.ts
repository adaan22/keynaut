import { describe, expect, it } from "vitest";
import { csvCell, statusFor } from "./issues.js";

const now = new Date("2026-01-01T12:00:00Z");
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

describe("statusFor", () => {
  it("holds a new mismatch during the grace window", () => {
    expect(statusFor({ previous: null, graceMinutes: 20, now }).status).toBe("pending");
  });
  it("confirms it once the window has passed, and says so once", () => {
    const previous = { status: "pending" as const, firstSeenAt: ago(21) };
    expect(statusFor({ previous, graceMinutes: 20, now })).toMatchObject({ status: "open", newlyOpen: true });
    const open = { status: "open" as const, firstSeenAt: ago(40) };
    expect(statusFor({ previous: open, graceMinutes: 20, now }).newlyOpen).toBe(false);
  });
  it("starts the clock again when a fixed row breaks again", () => {
    const previous = { status: "resolved" as const, firstSeenAt: ago(500) };
    expect(statusFor({ previous, graceMinutes: 20, now }).status).toBe("pending");
  });
  it("confirms at once with no grace window", () => {
    expect(statusFor({ previous: null, graceMinutes: 0, now }).status).toBe("open");
  });
});

describe("csvCell", () => {
  it("defuses spreadsheet formulas", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
  });
});
