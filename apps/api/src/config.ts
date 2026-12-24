function optional(name: string, fallback = ""): string {
  return process.env[name] ?? fallback;
}

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function flag(name: string, fallback = false): boolean {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  return ["1", "true", "yes", "on"].includes(raw.toLowerCase());
}

export const DEFAULT_ENCRYPTION_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
export const DEFAULT_SESSION_SECRET = "superbase-local-session-secret-min-32-chars";

export const config = {
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? "0.0.0.0",
  databaseUrl: required(
    "DATABASE_URL",
    "postgres://superbase:superbase@localhost:5432/superbase",
  ),
  encryptionKey: required("ENCRYPTION_KEY", DEFAULT_ENCRYPTION_KEY),
  sessionSecret: required("SESSION_SECRET", DEFAULT_SESSION_SECRET),
  nodeEnv: process.env.NODE_ENV,
  /** Comma-separated emails that can change approvers, policy and masks on every project. */
  ownerEmails: optional("OWNER_EMAILS")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean),
  /** Trial mode only: lets one person approve their own request. Off by default. */
  allowSelfApproval: flag("ALLOW_SELF_APPROVAL", false),
  cookieSecure: flag("COOKIE_SECURE", false),
  publicApiUrl: optional("PUBLIC_API_URL", "http://localhost:3001").replace(/\/$/, ""),
  publicWebUrl: optional("PUBLIC_WEB_URL", "http://localhost:3000").replace(/\/$/, ""),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:3000,http://127.0.0.1:3000",
  seedDemo: flag("SEED_DEMO", false),
  demoSource: {
    host: process.env.DEMO_SOURCE_HOST ?? "localhost",
    port: Number(process.env.DEMO_SOURCE_PORT ?? 5433),
    user: process.env.DEMO_SOURCE_USER ?? "replica",
    password: process.env.DEMO_SOURCE_PASSWORD ?? "replica",
    database: process.env.DEMO_SOURCE_DATABASE ?? "production",
  },
  logLevel: process.env.LOG_LEVEL ?? "info",
  workerIntervalMs: Number(process.env.WORKER_INTERVAL_MS ?? 2000),
  scanMaxAttempts: Number(process.env.SCAN_MAX_ATTEMPTS ?? 3),
  queryTimeoutMs: Number(process.env.QUERY_TIMEOUT_MS ?? 10_000),
  queryMaxRows: Number(process.env.QUERY_MAX_ROWS ?? 1000),
  /** Python with apps/worker/requirements.txt installed (3.11 works; 3.13 does not). */
  reconcilePython: optional("RECONCILE_PYTHON", "python3"),
  reconcileTimeoutMs: Number(process.env.RECONCILE_TIMEOUT_MS ?? 300_000),
  reconcileConcurrency: Math.max(1, Number(process.env.RECONCILE_CONCURRENCY ?? 2)),
  /** Escape hatch for a source database whose certificate cannot be verified. */
  sourceTlsInsecure: flag("SOURCE_TLS_INSECURE"),
  /** If set, only these email domains can sign in. */
  allowedEmailDomains: optional("ALLOWED_EMAIL_DOMAINS")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean),
  reconcileMaxRows: Number(process.env.RECONCILE_MAX_ROWS ?? 500_000),
  /** How far before the last run a changes-only run looks. */
  reconcileOverlapMinutes: Number(process.env.RECONCILE_OVERLAP_MINUTES ?? 60),
  reconcileBigQueryMaxBytes: Math.round(Number(process.env.RECONCILE_BQ_MAX_GB ?? 100) * 1e9),
  serviceToken: optional("SERVICE_TOKEN"),
  cliTokenTtlHours: Number(process.env.CLI_TOKEN_TTL_HOURS ?? 8),
  sso: {
    devEnabled: flag("SSO_DEV_ENABLED", true),
    google: {
      clientId: optional("SSO_GOOGLE_CLIENT_ID"),
      clientSecret: optional("SSO_GOOGLE_CLIENT_SECRET"),
      hostedDomain: optional("SSO_GOOGLE_HOSTED_DOMAIN"),
    },
    okta: {
      issuer: optional("SSO_OKTA_ISSUER"),
      clientId: optional("SSO_OKTA_CLIENT_ID"),
      clientSecret: optional("SSO_OKTA_CLIENT_SECRET"),
    },
    azure: {
      tenantId: optional("SSO_AZURE_TENANT_ID", "common"),
      clientId: optional("SSO_AZURE_CLIENT_ID"),
      clientSecret: optional("SSO_AZURE_CLIENT_SECRET"),
    },
  },
  slack: {
    webhookUrl: process.env.SLACK_WEBHOOK_URL ?? "",
    signingSecret: process.env.SLACK_SIGNING_SECRET ?? "",
    botToken: process.env.SLACK_BOT_TOKEN ?? "",
  },
};
