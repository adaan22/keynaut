import type { FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { requireActor, type Actor } from "./services/auth.js";

export async function currentActor(request: FastifyRequest): Promise<Actor> {
  if (request.actor) return request.actor;
  const actor = await requireActor(request);
  request.actor = actor;
  return actor;
}

export function sendError(reply: FastifyReply, error: unknown) {
  if (error instanceof ZodError) {
    return reply.code(400).send({
      error: "Invalid request",
      details: error.flatten(),
    });
  }
  const status =
    typeof error === "object" && error && "statusCode" in error
      ? Number((error as { statusCode: number }).statusCode)
      : 500;
  const message = error instanceof Error ? error.message : "Unexpected error";
  return reply.code(status >= 400 ? status : 500).send({ error: message });
}

const PUBLIC_PATHS = new Set([
  "/health",
  "/api/health",
  "/api/auth/providers",
  "/api/auth/sso/dev",
  "/api/auth/device",
  "/api/auth/device/token",
  "/api/auth/cli/dev",
  "/api/auth/login",
]);

export function isPublicPath(url: string, method: string): boolean {
  const path = url.split("?")[0] ?? url;
  if (PUBLIC_PATHS.has(path)) return true;
  if (path.startsWith("/api/auth/sso/")) return true;
  if (path.startsWith("/api/slack/")) return true;
  if (path === "/api/auth/logout" && method === "POST") return true;
  return false;
}
