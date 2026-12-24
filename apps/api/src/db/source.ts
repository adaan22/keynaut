import pg from "pg";
import { config } from "../config.js";
import { decryptSecret } from "../crypto/encrypt.js";
import { query } from "./client.js";

export type SourceConnection = {
  host: string;
  port: number;
  databaseName: string;
  username: string;
  passwordEncrypted: string;
  ssl: boolean;
};

export async function loadConnection(projectId: string): Promise<SourceConnection> {
  const result = await query<SourceConnection>(
    `SELECT host, port, database_name AS "databaseName", username,
            password_encrypted AS "passwordEncrypted", ssl
       FROM connections WHERE project_id = $1`,
    [projectId],
  );
  if (!result.rowCount) {
    throw Object.assign(new Error("Project is not connected to a database"), { statusCode: 400 });
  }
  return result.rows[0];
}

export function sourcePool(connection: SourceConnection): pg.Pool {
  return new pg.Pool({
    host: connection.host,
    port: connection.port,
    database: connection.databaseName,
    user: connection.username,
    password: decryptSecret(connection.passwordEncrypted, config.encryptionKey),
    ssl: connection.ssl ? { rejectUnauthorized: !config.sourceTlsInsecure } : false,
    max: 4,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 10_000,
  });
}

export function friendlyConnectionError(message: string): string {
  if (/ECONNREFUSED|ENOTFOUND|ENETUNREACH|ETIMEDOUT|timeout/i.test(message)) {
    return `Unable to reach Postgres at that host. Check the hostname, port, and that the replica is reachable from this server. (${message})`;
  }
  if (/password|authentication|28P01/i.test(message)) {
    return `Postgres rejected the username or password. (${message})`;
  }
  if (/database .* does not exist|3D000/i.test(message)) {
    return `That database was not found on the server. (${message})`;
  }
  return `Unable to connect to Postgres: ${message}`;
}

export async function testSourceConnection(input: {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  ssl?: boolean;
}): Promise<{ ok: true }> {
  const pool = new pg.Pool({
    host: input.host,
    port: input.port,
    database: input.database,
    user: input.user,
    password: input.password,
    ssl: input.ssl ? { rejectUnauthorized: !config.sourceTlsInsecure } : false,
    max: 1,
    connectionTimeoutMillis: 5000,
  });
  try {
    await pool.query("SELECT 1");
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Connection failed";
    throw Object.assign(new Error(friendlyConnectionError(message)), { statusCode: 400 });
  } finally {
    await pool.end();
  }
}

export function quoteIdent(name: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw Object.assign(new Error(`Invalid SQL identifier: ${name}`), { statusCode: 400 });
  }
  return `"${name.replaceAll('"', '""')}"`;
}
