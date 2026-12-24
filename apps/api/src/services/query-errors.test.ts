import { describe, expect, it } from "vitest";
import { mapQueryError } from "./query.js";

describe("mapQueryError", () => {
  it("does not repeat a value the database quoted", () => {
    const error = Object.assign(new Error('invalid input syntax for type integer: "123-45-6789"'), { code: "22P02" });
    expect(mapQueryError(error).message).not.toContain("123-45-6789");
  });
  it("still explains a mistake in the SQL", () => {
    const error = Object.assign(new Error('column "nope" does not exist'), { code: "42703" });
    expect(mapQueryError(error).message).toContain("nope");
  });
});
