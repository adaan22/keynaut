import { createHash, randomBytes } from "node:crypto";
import type { FastifyRequest } from "fastify";
import type { SsoProvider, User } from "@superbase/shared";
import { config } from "../config.js";
import { query } from "../db/client.js";

export type Actor = User;

type UserRow = {
  id: string;
  email: string;
  name: string;
  subject: string;
  provider: User["provider"];
  orgDomain: string | null;
  groups: string[] | null;
};

const SERVICE_ACTOR: Actor = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "service@superbase",
  name: "Service account",
  subject: "service",
  provider: "service",
  orgDomain: null,
  groups: [],
  kind: "service",
};

export function toActor(row: UserRow): Actor {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    subject: row.subject,
    provider: row.provider,
    orgDomain: row.orgDomain,
    groups: row.groups ?? [],
    kind: row.provider === "service" ? "service" : "user",
  };
}

export async function upsertUser(input: {
  email: string;
  name: string;
  subject: string;
  provider: SsoProvider;
  orgDomain?: string | null;
  groups?: string[];
}): Promise<Actor> {
  const email = input.email.trim().toLowerCase();
  const domain = email.split("@")[1] ?? "";
  if (config.allowedEmailDomains.length > 0 && !config.allowedEmailDomains.includes(domain)) {
    throw Object.assign(new Error("Your email domain is not allowed to sign in here"), { statusCode: 403 });
  }
  const name = input.name.trim() || email.split("@")[0] || "User";
  const orgDomain = (input.orgDomain ?? email.split("@")[1] ?? "").toLowerCase() || null;
  const groups = input.groups ?? [];
  const result = await query<UserRow>(
    `INSERT INTO users (email, name, subject, provider, org_domain, groups, last_login_at)
     VALUES ($1, $2, $3, $4, $5, $6::text[], now())
     ON CONFLICT (email) DO UPDATE SET
       name = EXCLUDED.name,
       subject = EXCLUDED.subject,
       provider = EXCLUDED.provider,
       org_domain = EXCLUDED.org_domain,
       groups = EXCLUDED.groups,
       last_login_at = now()
     RETURNING id, email, name, subject, provider,
               org_domain AS "orgDomain", groups`,
    [email, name, input.subject, input.provider, orgDomain, groups],
  );
  return toActor(result.rows[0]);
}

export async function getUserById(id: string): Promise<Actor | null> {
  const result = await query<UserRow>(
    `SELECT id, email, name, subject, provider,
            org_domain AS "orgDomain", groups
       FROM users WHERE id = $1`,
    [id],
  );
  return result.rowCount ? toActor(result.rows[0]) : null;
}

export async function listUsers(): Promise<Actor[]> {
  const result = await query<UserRow>(
    `SELECT id, email, name, subject, provider,
            org_domain AS "orgDomain", groups
       FROM users
      WHERE provider <> 'service'
      ORDER BY name, email`,
  );
  return result.rows.map(toActor);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function issueCliToken(userId: string): Promise<{ token: string; expiresAt: string }> {
  const token = `sbc_${randomBytes(32).toString("hex")}`;
  const expiresAt = new Date(Date.now() + config.cliTokenTtlHours * 60 * 60 * 1000);
  await query(
    `INSERT INTO cli_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [userId, hashToken(token), expiresAt.toISOString()],
  );
  return { token, expiresAt: expiresAt.toISOString() };
}

export async function actorFromCliToken(token: string): Promise<Actor | null> {
  const result = await query<UserRow>(
    `SELECT u.id, u.email, u.name, u.subject, u.provider,
            u.org_domain AS "orgDomain", u.groups
       FROM cli_tokens t
       JOIN users u ON u.id = t.user_id
      WHERE t.token_hash = $1 AND t.expires_at > now()`,
    [hashToken(token)],
  );
  return result.rowCount ? toActor(result.rows[0]) : null;
}

function bearerToken(authorization?: string): string | undefined {
  return authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
}

export async function resolveActor(request: FastifyRequest): Promise<Actor | null> {
  const token = bearerToken(request.headers.authorization);
  if (token && config.serviceToken && token === config.serviceToken) {
    return SERVICE_ACTOR;
  }
  if (token?.startsWith("sbc_")) {
    return actorFromCliToken(token);
  }

  const userId = request.session.get("userId");
  if (userId) {
    return getUserById(userId);
  }
  return null;
}

export async function requireActor(request: FastifyRequest): Promise<Actor> {
  let actor = await resolveActor(request);
  const domains = config.allowedEmailDomains;
  if (actor && actor.kind !== "service" && domains.length > 0 && !domains.includes(actor.email.split("@")[1] ?? "")) {
    actor = null;
  }
  if (!actor) {
    throw Object.assign(new Error("Sign in with SSO to continue"), { statusCode: 401 });
  }
  return actor;
}

export async function createDeviceAuthorization(): Promise<{
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete: string;
  expiresIn: number;
  interval: number;
}> {
  const deviceCode = randomBytes(32).toString("hex");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let userCode = "";
  for (let i = 0; i < 8; i += 1) {
    userCode += alphabet[randomBytes(1)[0] % alphabet.length];
    if (i === 3) userCode += "-";
  }
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await query(
    `INSERT INTO device_codes (device_code, user_code, status, expires_at)
     VALUES ($1, $2, 'pending', $3)`,
    [deviceCode, userCode, expiresAt.toISOString()],
  );
  const verificationUri = `${config.publicWebUrl}/device`;
  return {
    deviceCode,
    userCode,
    verificationUri,
    verificationUriComplete: `${verificationUri}?code=${encodeURIComponent(userCode)}`,
    expiresIn: 15 * 60,
    interval: 3,
  };
}

export async function getDeviceByUserCode(userCode: string) {
  const normalized = userCode.trim().toUpperCase();
  const result = await query<{
    id: string;
    userCode: string;
    status: string;
    expiresAt: Date;
  }>(
    `SELECT id, user_code AS "userCode", status, expires_at AS "expiresAt"
       FROM device_codes
      WHERE user_code = $1`,
    [normalized],
  );
  if (!result.rowCount) {
    throw Object.assign(new Error("Unknown device code"), { statusCode: 404 });
  }
  const row = result.rows[0];
  if (new Date(row.expiresAt).getTime() < Date.now() || row.status === "expired") {
    throw Object.assign(new Error("That device code has expired"), { statusCode: 410 });
  }
  return row;
}

export async function approveDeviceCode(userCode: string, userId: string) {
  const device = await getDeviceByUserCode(userCode);
  if (device.status !== "pending") {
    throw Object.assign(new Error(`Device code is already ${device.status}`), { statusCode: 409 });
  }
  await query(
    `UPDATE device_codes SET status = 'approved', user_id = $2 WHERE id = $1`,
    [device.id, userId],
  );
  return { ok: true };
}

export async function pollDeviceToken(deviceCode: string): Promise<
  | { status: "pending" }
  | { status: "expired" }
  | { status: "approved"; token: string; expiresAt: string; user: Actor }
> {
  const result = await query<{
    status: string;
    userId: string | null;
    expiresAt: Date;
  }>(
    `SELECT status, user_id AS "userId", expires_at AS "expiresAt"
       FROM device_codes WHERE device_code = $1`,
    [deviceCode],
  );
  if (!result.rowCount) {
    throw Object.assign(new Error("Unknown device code"), { statusCode: 404 });
  }
  const row = result.rows[0];
  if (new Date(row.expiresAt).getTime() < Date.now()) {
    await query(`UPDATE device_codes SET status = 'expired' WHERE device_code = $1 AND status = 'pending'`, [
      deviceCode,
    ]);
    return { status: "expired" };
  }
  if (row.status === "pending") return { status: "pending" };
  if (row.status !== "approved" || !row.userId) {
    throw Object.assign(new Error("Device authorization was denied"), { statusCode: 403 });
  }
  const user = await getUserById(row.userId);
  if (!user) {
    throw Object.assign(new Error("User no longer exists"), { statusCode: 404 });
  }
  const issued = await issueCliToken(user.id);
  await query(`DELETE FROM device_codes WHERE device_code = $1`, [deviceCode]);
  return { status: "approved", token: issued.token, expiresAt: issued.expiresAt, user };
}

export async function revokeCliTokens(userId: string): Promise<void> {
  await query(`DELETE FROM cli_tokens WHERE user_id = $1`, [userId]);
}
