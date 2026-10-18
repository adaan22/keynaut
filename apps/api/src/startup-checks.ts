export type StartupSettings = {
  nodeEnv: string | undefined;
  encryptionKey: string;
  sessionSecret: string;
  defaultEncryptionKey: string;
  defaultSessionSecret: string;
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
  return problems;
}
