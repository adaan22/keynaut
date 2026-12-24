import { describe, expect, it } from "vitest";
import { findInsecureSettings } from "./startup-checks.js";

describe("findInsecureSettings", () => {
  const settings = {
    nodeEnv: "production",
    encryptionKey: "a".repeat(64),
    sessionSecret: "real-session-secret-real-session-secret",
    defaultEncryptionKey: "0".repeat(64),
    defaultSessionSecret: "dev-session-secret",
    devSignIn: false,
    cookieSecure: true,
    ssoProviders: 1,
    allowedEmailDomains: ["example.com"],
    sharedAzureTenant: false,
  };

  it("accepts real secrets in production", () => {
    expect(findInsecureSettings(settings)).toEqual([]);
  });

  it("flags both development defaults in production", () => {
    const problems = findInsecureSettings({
      ...settings,
      encryptionKey: settings.defaultEncryptionKey,
      sessionSecret: settings.defaultSessionSecret,
    });
    expect(problems).toHaveLength(2);
  });

  it("refuses to run open sign-in in production", () => {
    const problems = findInsecureSettings({
      ...settings,
      devSignIn: true,
      cookieSecure: false,
      ssoProviders: 0,
      allowedEmailDomains: [],
      sharedAzureTenant: true,
    });
    expect(problems).toHaveLength(5);
  });

  it("allows the development defaults outside production", () => {
    expect(
      findInsecureSettings({ ...settings, nodeEnv: "development", encryptionKey: settings.defaultEncryptionKey }),
    ).toEqual([]);
  });
});
