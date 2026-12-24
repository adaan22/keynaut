import * as oidc from "openid-client";
import type { SsoProvider } from "@superbase/shared";
import { config } from "../config.js";

export type OidcProvider = Exclude<SsoProvider, "dev">;

export function enabledProviders(): SsoProvider[] {
  const providers: SsoProvider[] = [];
  if (config.sso.google.clientId && config.sso.google.clientSecret) providers.push("google");
  if (config.sso.okta.issuer && config.sso.okta.clientId && config.sso.okta.clientSecret) {
    providers.push("okta");
  }
  if (config.sso.azure.clientId && config.sso.azure.clientSecret) providers.push("azure");
  if (config.sso.devEnabled) providers.push("dev");
  return providers;
}

export function providerLabel(id: SsoProvider): string {
  switch (id) {
    case "google":
      return "Google Workspace";
    case "okta":
      return "Okta";
    case "azure":
      return "Microsoft Entra ID";
    case "dev":
      return "Local development SSO";
  }
}

export function publicProviders() {
  return (["google", "okta", "azure", "dev"] as const).map((id) => ({
    id,
    label: providerLabel(id),
    enabled: enabledProviders().includes(id),
  }));
}

function assertOidc(provider: OidcProvider): void {
  if (!enabledProviders().includes(provider)) {
    throw Object.assign(new Error(`${providerLabel(provider)} is not configured`), { statusCode: 400 });
  }
}

async function discovery(provider: OidcProvider) {
  assertOidc(provider);
  if (provider === "google") {
    return oidc.discovery(
      new URL("https://accounts.google.com"),
      config.sso.google.clientId,
      config.sso.google.clientSecret,
    );
  }
  if (provider === "okta") {
    return oidc.discovery(
      new URL(config.sso.okta.issuer),
      config.sso.okta.clientId,
      config.sso.okta.clientSecret,
    );
  }
  const tenant = config.sso.azure.tenantId || "common";
  return oidc.discovery(
    new URL(`https://login.microsoftonline.com/${tenant}/v2.0`),
    config.sso.azure.clientId,
    config.sso.azure.clientSecret,
  );
}

export function callbackUrl(provider: OidcProvider): string {
  return `${config.publicApiUrl}/api/auth/sso/${provider}/callback`;
}

export async function buildAuthorizationUrl(
  provider: OidcProvider,
  session: {
    set: (key: "ssoProvider" | "ssoState" | "ssoNonce" | "ssoVerifier" | "ssoReturnTo", value: string) => void;
  },
  returnTo?: string,
): Promise<string> {
  const discovered = await discovery(provider);
  const verifier = oidc.randomPKCECodeVerifier();
  const challenge = await oidc.calculatePKCECodeChallenge(verifier);
  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  session.set("ssoProvider", provider);
  session.set("ssoState", state);
  session.set("ssoNonce", nonce);
  session.set("ssoVerifier", verifier);
  session.set("ssoReturnTo", returnTo || "/");

  const params: Record<string, string> = {
    redirect_uri: callbackUrl(provider),
    scope: "openid email profile",
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
    nonce,
  };
  if (provider === "google" && config.sso.google.hostedDomain) {
    params.hd = config.sso.google.hostedDomain;
  }
  return oidc.buildAuthorizationUrl(discovered, params).href;
}

export async function completeAuthorization(
  provider: OidcProvider,
  currentUrl: URL,
  stored: { state?: string; nonce?: string; verifier?: string },
) {
  if (!stored.state || !stored.nonce || !stored.verifier) {
    throw Object.assign(new Error("SSO session expired. Start login again."), { statusCode: 400 });
  }
  const discovered = await discovery(provider);
  const tokens = await oidc.authorizationCodeGrant(discovered, currentUrl, {
    pkceCodeVerifier: stored.verifier,
    expectedState: stored.state,
    expectedNonce: stored.nonce,
  });
  const claims = tokens.claims();
  let email = typeof claims?.email === "string" ? claims.email : "";
  let name = typeof claims?.name === "string" ? claims.name : "";
  let subject = typeof claims?.sub === "string" ? claims.sub : "";
  const groups: string[] = [];
  const claimGroups = claims?.groups;
  if (Array.isArray(claimGroups)) {
    for (const group of claimGroups) {
      if (typeof group === "string") groups.push(group);
    }
  }
  if (tokens.access_token && subject) {
    try {
      const info = await oidc.fetchUserInfo(discovered, tokens.access_token, subject);
      if (!email && typeof info.email === "string") email = info.email;
      if (!name && typeof info.name === "string") name = info.name;
      if (Array.isArray(info.groups)) {
        for (const group of info.groups) {
          if (typeof group === "string") groups.push(group);
        }
      }
    } catch {
      // userinfo is optional when ID token already has claims
    }
  }
  if (!email || !subject) {
    throw Object.assign(new Error("SSO provider did not return an email and subject"), { statusCode: 400 });
  }
  if (claims?.email_verified === false) {
    throw Object.assign(new Error("Your SSO provider has not verified that email address"), { statusCode: 403 });
  }
  const hd = typeof claims?.hd === "string" ? claims.hd : undefined;
  const tid = typeof claims?.tid === "string" ? claims.tid : undefined;
  return {
    email,
    name: name || email.split("@")[0] || "User",
    subject,
    groups: [...new Set(groups)],
    orgDomain: hd ?? email.split("@")[1] ?? tid ?? null,
  };
}

export function isOidcProvider(value: string): value is OidcProvider {
  return value === "google" || value === "okta" || value === "azure";
}
