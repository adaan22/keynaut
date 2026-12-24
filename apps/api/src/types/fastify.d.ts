import type { Actor } from "../services/auth.js";

declare module "fastify" {
  interface FastifyRequest {
    actor?: Actor;
  }
}

declare module "@fastify/secure-session" {
  interface SessionData {
    userId?: string;
    ssoProvider?: string;
    ssoState?: string;
    ssoNonce?: string;
    ssoVerifier?: string;
    ssoReturnTo?: string;
  }
}

export {};
