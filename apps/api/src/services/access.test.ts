import { describe, expect, it } from "vitest";
import { assertNotSelfApproval, isOwnerOf } from "./access.js";

describe("isOwnerOf", () => {
  const base = { actorEmail: "lead@acme.com", createdBy: "dev@acme.com", ownerEmails: [] as string[] };

  it("treats the project creator as an owner, ignoring case and spaces", () => {
    expect(isOwnerOf({ ...base, actorEmail: " Dev@Acme.com " })).toBe(true);
  });

  it("treats OWNER_EMAILS entries as owners", () => {
    expect(isOwnerOf({ ...base, ownerEmails: ["lead@acme.com"] })).toBe(true);
  });

  it("rejects everyone else", () => {
    expect(isOwnerOf(base)).toBe(false);
  });
});

describe("assertNotSelfApproval", () => {
  it("blocks approving your own request, ignoring case", () => {
    expect(() =>
      assertNotSelfApproval({ requestedBy: "Dev@acme.com", approver: "dev@ACME.com", allowSelf: false }),
    ).toThrow(/own request/);
  });

  it("allows a different approver", () => {
    expect(() =>
      assertNotSelfApproval({ requestedBy: "dev@acme.com", approver: "lead@acme.com", allowSelf: false }),
    ).not.toThrow();
  });

  it("allows self approval only when explicitly enabled", () => {
    expect(() =>
      assertNotSelfApproval({ requestedBy: "dev@acme.com", approver: "dev@acme.com", allowSelf: true }),
    ).not.toThrow();
  });

  it("carries a 403 status code", () => {
    try {
      assertNotSelfApproval({ requestedBy: "a@x.com", approver: "a@x.com", allowSelf: false });
    } catch (error) {
      expect((error as { statusCode?: number }).statusCode).toBe(403);
      return;
    }
    throw new Error("expected a throw");
  });
});
