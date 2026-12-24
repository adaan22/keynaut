import { describe, expect, it } from "vitest";
import { maskHash, maskToken, maskValue } from "./mask.js";

describe("masking", () => {
  it("partially masks emails, names, phones, addresses, DOB, and last4", () => {
    expect(maskValue("ada.lovelace@acme.com", "email")).toBe("a***@acme.com");
    expect(maskValue("Ada Lovelace", "name")).toBe("A*** L***");
    expect(maskValue("403-555-0199", "phone")).toBe("***-***-0199");
    expect(maskValue("123 Main Street Calgary", "address")).toBe("*** Calgary");
    expect(maskValue("1991-04-12", "dob")).toBe("****-**-1991");
    expect(maskValue("123456789", "last4")).toBe("****6789");
  });

  it("hashes and tokenizes deterministically", () => {
    expect(maskHash("secret")).toBe(maskHash("secret"));
    expect(maskToken("secret")).toBe(maskToken("secret"));
    expect(maskValue("secret", "hash")).toBe(maskHash("secret"));
    expect(String(maskValue("secret", "token"))).toMatch(/^tok_[0-9a-f]{12}$/);
    expect(maskHash("secret")).not.toBe(maskHash("other"));
  });
});
