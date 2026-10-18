import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { config } from "../config.js";
import { currentActor, sendError } from "../http.js";
import { writeAudit } from "../services/audit.js";
import {
  approveDeviceCode,
  createDeviceAuthorization,
  issueCliToken,
  pollDeviceToken,
  upsertUser,
} from "../services/auth.js";
import { buildAuthorizationUrl, completeAuthorization, isOidcProvider, publicProviders } from "../services/oidc.js";

export async function authRoutes(app: FastifyInstance) {
  app.get("/api/auth/providers", async () => ({
    providers: publicProviders(),
    webUrl: config.publicWebUrl,
  }));

  app.get("/api/auth/me", async (request, reply) => {
    try {
      return await currentActor(request);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/auth/logout", async (request) => {
    request.session.delete();
    return { ok: true };
  });

  app.post("/api/auth/login", async (_request, reply) => {
    return reply.code(410).send({
      error: "Email/token login is no longer used for people. Sign in with SSO or use a CLI device-code token.",
    });
  });

  app.get("/api/auth/sso/:provider/start", async (request, reply) => {
    try {
      const { provider } = z.object({ provider: z.string() }).parse(request.params);
      const query = z.object({ returnTo: z.string().optional() }).parse(request.query);
      if (!isOidcProvider(provider)) {
        return reply.code(400).send({ error: "Unknown SSO provider" });
      }
      const url = await buildAuthorizationUrl(provider, request.session, query.returnTo);
      return reply.redirect(url);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/auth/sso/:provider/callback", async (request, reply) => {
    try {
      const { provider } = z.object({ provider: z.string() }).parse(request.params);
      if (!isOidcProvider(provider)) {
        return reply.code(400).send({ error: "Unknown SSO provider" });
      }
      const storedProvider = request.session.get("ssoProvider");
      if (storedProvider && storedProvider !== provider) {
        return reply.code(400).send({ error: "SSO provider mismatch" });
      }
      const currentUrl = new URL(request.url, config.publicApiUrl);
      const profile = await completeAuthorization(provider, currentUrl, {
        state: request.session.get("ssoState"),
        nonce: request.session.get("ssoNonce"),
        verifier: request.session.get("ssoVerifier"),
      });
      const user = await upsertUser({
        email: profile.email,
        name: profile.name,
        subject: profile.subject,
        provider,
        orgDomain: profile.orgDomain,
        groups: profile.groups,
      });
      const returnTo = request.session.get("ssoReturnTo") || "/";
      request.session.set("userId", user.id);
      request.session.set("ssoProvider", undefined as unknown as string);
      request.session.set("ssoState", undefined as unknown as string);
      request.session.set("ssoNonce", undefined as unknown as string);
      request.session.set("ssoVerifier", undefined as unknown as string);
      request.session.set("ssoReturnTo", undefined as unknown as string);
      await writeAudit({
        actor: user,
        action: "auth.login",
        resource: `user:${user.id}`,
        metadata: { provider, orgDomain: user.orgDomain },
      });
      const dest = returnTo.startsWith("http") ? returnTo : `${config.publicWebUrl}${returnTo}`;
      return reply.redirect(dest);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/auth/sso/dev", async (request, reply) => {
    try {
      if (!config.sso.devEnabled) {
        return reply.code(404).send({ error: "Local development SSO is disabled" });
      }
      const body = z
        .object({
          email: z.string().trim().email(),
          name: z.string().trim().min(1),
        })
        .parse(request.body);
      const email = body.email.toLowerCase();
      const user = await upsertUser({
        email,
        name: body.name,
        subject: `dev:${email}`,
        provider: "dev",
        orgDomain: email.split("@")[1] ?? null,
        groups: [],
      });
      request.session.set("userId", user.id);
      await writeAudit({
        actor: user,
        action: "auth.login",
        resource: `user:${user.id}`,
        metadata: { provider: "dev" },
      });
      return user;
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/auth/cli/dev", async (request, reply) => {
    try {
      if (!config.sso.devEnabled) {
        return reply.code(404).send({ error: "Local development SSO is disabled" });
      }
      const body = z
        .object({
          email: z.string().trim().email(),
          name: z.string().trim().min(1),
        })
        .parse(request.body);
      const email = body.email.toLowerCase();
      const user = await upsertUser({
        email,
        name: body.name,
        subject: `dev:${email}`,
        provider: "dev",
        orgDomain: email.split("@")[1] ?? null,
        groups: [],
      });
      const issued = await issueCliToken(user.id);
      await writeAudit({
        actor: user,
        action: "auth.cli.login",
        resource: `user:${user.id}`,
        metadata: { provider: "dev" },
      });
      return { accessToken: issued.token, expiresAt: issued.expiresAt, user };
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/auth/device", async (_request, reply) => {
    try {
      return await createDeviceAuthorization();
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/auth/device/:userCode", async (request, reply) => {
    try {
      const { userCode } = z.object({ userCode: z.string() }).parse(request.params);
      const { getDeviceByUserCode } = await import("../services/auth.js");
      return await getDeviceByUserCode(userCode);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/auth/device/:userCode/approve", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { userCode } = z.object({ userCode: z.string() }).parse(request.params);
      await approveDeviceCode(userCode, actor.id);
      await writeAudit({
        actor,
        action: "auth.device.approve",
        resource: `device:${userCode}`,
      });
      return { ok: true };
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/auth/device/token", async (request, reply) => {
    try {
      const body = z.object({ deviceCode: z.string().min(8) }).parse(request.body);
      const result = await pollDeviceToken(body.deviceCode);
      if (result.status === "pending") {
        return reply.code(202).send({ status: "pending" });
      }
      if (result.status === "expired") {
        return reply.code(410).send({ error: "Device code expired" });
      }
      return {
        accessToken: result.token,
        tokenType: "Bearer",
        expiresAt: result.expiresAt,
        user: result.user,
      };
    } catch (error) {
      return sendError(reply, error);
    }
  });
}
