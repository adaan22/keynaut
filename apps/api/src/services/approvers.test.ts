import { describe, expect, it } from "vitest";
import { matchesApprover } from "./approvers.js";
import type { Actor } from "./auth.js";

const actor: Actor = {
  id: "u1",
  email: "ada@acme.com",
  name: "Ada Lovelace",
  subject: "sub-1",
  provider: "google",
  orgDomain: "acme.com",
  groups: ["security-approvers"],
  kind: "user",
};

describe("matchesApprover", () => {
  it("matches email, domain, and group", () => {
    expect(
      matchesApprover(
        { id: "1", projectId: "p", kind: "email", value: "ada@acme.com", createdAt: "" },
        actor,
      ),
    ).toBe(true);
    expect(
      matchesApprover(
        { id: "2", projectId: "p", kind: "domain", value: "acme.com", createdAt: "" },
        actor,
      ),
    ).toBe(true);
    expect(
      matchesApprover(
        { id: "3", projectId: "p", kind: "group", value: "security-approvers", createdAt: "" },
        actor,
      ),
    ).toBe(true);
    expect(
      matchesApprover(
        { id: "4", projectId: "p", kind: "email", value: "other@acme.com", createdAt: "" },
        actor,
      ),
    ).toBe(false);
  });
});
