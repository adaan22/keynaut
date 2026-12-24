import { createHash } from "node:crypto";
import Fastify from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import formbody from "@fastify/formbody";
import secureSession from "@fastify/secure-session";
import { config, DEFAULT_ENCRYPTION_KEY, DEFAULT_SESSION_SECRET } from "./config.js";
import { migrate, pool, seedDemo } from "./db/client.js";
import { isPublicPath, sendError } from "./http.js";
import { authRoutes } from "./routes/auth.js";
import { policyRoutes } from "./routes/policy.js";
import { projectRoutes } from "./routes/projects.js";
import { queryRoutes } from "./routes/query.js";
import { reconcileRoutes } from "./routes/reconcile.js";
import { requestRoutes } from "./routes/requests.js";
import { setupRoutes } from "./routes/setup.js";
import { slackRoutes } from "./routes/slack.js";
import { requireActor } from "./services/auth.js";
import { tickWorker } from "./services/jobs.js";
import { tickSchedule } from "./services/reconcile.js";
import { findInsecureSettings } from "./startup-checks.js";

const app = Fastify({
  logger: {
    level: config.logLevel,
  },
});

app.addContentTypeParser(
  "application/json",
  { parseAs: "string" },
  (request, body, done) => {
    if (!body) {
      done(null, {});
      return;
    }
    try {
      done(null, JSON.parse(body as string));
    } catch (error) {
      done(error as Error, undefined);
    }
  },
);

await app.register(cors, {
  origin: config.corsOrigin.split(",").map((value) => value.trim()),
  credentials: true,
});
await app.register(cookie);
await app.register(rateLimit, { max: 600, timeWindow: "1 minute" });
await app.register(formbody);
await app.register(secureSession, {
  cookieName: "superbase.sid",
  key: createHash("sha256").update(config.sessionSecret).digest(),
  cookie: {
    path: "/",
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60,
  },
});

app.addHook("preHandler", async (request, reply) => {
  const path = request.url.split("?")[0] ?? request.url;
  if (isPublicPath(path, request.method)) return;
  if (!path.startsWith("/api/")) return;
  try {
    request.actor = await requireActor(request);
  } catch (error) {
    return sendError(reply, error);
  }
});

app.get("/health", async (_request, reply) => {
  try {
    await pool.query("SELECT 1");
    return { ok: true, service: "superbase-api" };
  } catch (error) {
    app.log.error(error);
    return reply.code(503).send({ ok: false, service: "superbase-api" });
  }
});
app.get("/api/health", async (_request, reply) => {
  try {
    await pool.query("SELECT 1");
    return { ok: true, service: "superbase-api" };
  } catch (error) {
    app.log.error(error);
    return reply.code(503).send({ ok: false, service: "superbase-api" });
  }
});

await app.register(authRoutes);
await app.register(setupRoutes);
await app.register(projectRoutes);
await app.register(policyRoutes);
await app.register(queryRoutes);
await app.register(reconcileRoutes);
await app.register(requestRoutes);
await app.register(slackRoutes);

const insecureSettings = findInsecureSettings({
  nodeEnv: config.nodeEnv,
  encryptionKey: config.encryptionKey,
  sessionSecret: config.sessionSecret,
  defaultEncryptionKey: DEFAULT_ENCRYPTION_KEY,
  defaultSessionSecret: DEFAULT_SESSION_SECRET,
  devSignIn: config.sso.devEnabled,
  cookieSecure: config.cookieSecure,
  ssoProviders: [config.sso.google, config.sso.okta, config.sso.azure].filter((p) => p.clientId).length,
  allowedEmailDomains: config.allowedEmailDomains,
  sharedAzureTenant:
    Boolean(config.sso.azure.clientId) && ["common", "organizations", "consumers"].includes(config.sso.azure.tenantId),
});
if (insecureSettings.length > 0) {
  for (const problem of insecureSettings) app.log.error(problem);
  process.exit(1);
}
try {
  await migrate();
  await seedDemo();
  await app.listen({ port: config.port, host: config.host });
  app.log.info(
    {
      service: "superbase-api",
      port: config.port,
      sso: {
        google: Boolean(config.sso.google.clientId),
        okta: Boolean(config.sso.okta.clientId),
        azure: Boolean(config.sso.azure.clientId),
        dev: config.sso.devEnabled,
      },
    },
    `SuperBase API listening on ${config.host}:${config.port}`,
  );
  const worker = setInterval(() => {
    void tickWorker({
      info: (message) => app.log.info(message),
      error: (error) => app.log.error(error),
    });
  }, config.workerIntervalMs);
  worker.unref?.();
  const scheduler = setInterval(() => {
    void tickSchedule({ error: (error) => app.log.error(error) });
  }, 5_000);
  scheduler.unref?.();
} catch (error) {
  app.log.error(error);
  await pool.end();
  process.exit(1);
}

const shutdown = async () => {
  await app.close();
  await pool.end();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
