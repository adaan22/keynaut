export type StartupSettings = {
  nodeEnv: string | undefined;
  encryptionKey: string;
  sessionSecret: string;
  defaultEncryptionKey: string;
  defaultSessionSecret: string;
  devSignIn: boolean;
  cookieSecure: boolean;
  ssoProviders: number;
  allowedEmailDomains: string[];
  sharedAzureTenant: boolean;
};

/**
 * Settings that make a production install unsafe. Empty means safe to start.
 * Outside production the built-in development defaults are fine.
 */
export function findInsecureSettings(settings: StartupSettings): string[] {
  if (settings.nodeEnv !== "production") return [];
  const problems: string[] = [];
  if (settings.encryptionKey === settings.defaultEncryptionKey) {
    problems.push("ENCRYPTION_KEY is the built-in development key. Generate one with: openssl rand -hex 32");
  }
  if (settings.sessionSecret === settings.defaultSessionSecret) {
    problems.push("SESSION_SECRET is the built-in development value. Generate one with: openssl rand -hex 32");
  }
  if (settings.devSignIn) {
    problems.push("SSO_DEV_ENABLED lets anyone sign in as any email. Set SSO_DEV_ENABLED=false.");
  }
  if (settings.ssoProviders === 0) {
    problems.push("No SSO provider is configured, so nobody could sign in.");
  }
  if (!settings.cookieSecure) {
    problems.push("COOKIE_SECURE must be true so the session cookie is only sent over HTTPS.");
  }
  if (settings.allowedEmailDomains.length === 0) {
    problems.push("ALLOWED_EMAIL_DOMAINS is empty, so any account at your SSO provider could sign in.");
  }
  if (settings.sharedAzureTenant) {
    problems.push("SSO_AZURE_TENANT_ID must be your own tenant ID. Shared tenants can assert any email address.");
  }
  return problems;
}
