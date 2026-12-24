import { encryptSecret } from "../crypto/encrypt.js";
import { config } from "../config.js";
import { query } from "../db/client.js";
import { friendlyConnectionError, sourcePool, type SourceConnection } from "../db/source.js";
import { writeAudit } from "./audit.js";
import type { Actor } from "./auth.js";

export async function createProject(input: {
  name: string;
  description?: string;
  actor: Actor;
}) {
  const result = await query<{
    id: string;
    name: string;
    description: string | null;
    createdBy: string;
    createdAt: Date;
  }>(
    `INSERT INTO projects (name, description, created_by)
     VALUES ($1, $2, $3)
     RETURNING id, name, description, created_by AS "createdBy", created_at AS "createdAt"`,
    [input.name.trim(), input.description?.trim() ?? null, input.actor.email],
  );
  const project = result.rows[0];
  await writeAudit({
    projectId: project.id,
    actor: input.actor,
    action: "project.create",
    resource: `project:${project.id}`,
    metadata: { name: project.name },
  });
  return { ...project, connected: false, lastScannedAt: null, latestScan: null };
}

type ProjectRow = {
  id: string;
  name: string;
  description: string | null;
  createdBy: string;
  createdAt: Date;
  connected: boolean;
  lastScannedAt: Date | null;
};

export async function listProjects() {
  const result = await query<ProjectRow>(
    `SELECT p.id, p.name, p.description, p.created_by AS "createdBy",
            p.created_at AS "createdAt",
            EXISTS(SELECT 1 FROM connections c WHERE c.project_id = p.id) AS connected,
            (SELECT MAX(st.scanned_at) FROM scanned_tables st WHERE st.project_id = p.id) AS "lastScannedAt"
       FROM projects p
      ORDER BY p.created_at DESC`,
  );
  return attachLatestScans(result.rows);
}

export async function getProject(id: string) {
  const result = await query<ProjectRow>(
    `SELECT p.id, p.name, p.description, p.created_by AS "createdBy",
            p.created_at AS "createdAt",
            EXISTS(SELECT 1 FROM connections c WHERE c.project_id = p.id) AS connected,
            (SELECT MAX(st.scanned_at) FROM scanned_tables st WHERE st.project_id = p.id) AS "lastScannedAt"
       FROM projects p WHERE p.id = $1`,
    [id],
  );
  if (!result.rowCount) {
    throw Object.assign(new Error("Project not found"), { statusCode: 404 });
  }
  const [project] = await attachLatestScans(result.rows);
  return project;
}

async function attachLatestScans<T extends { id: string }>(rows: T[]) {
  if (rows.length === 0) return [];
  const scans = await query<{
    id: string;
    projectId: string;
    status: string;
    attempts: number;
    maxAttempts: number;
    error: string | null;
    tableCount: number | null;
    piiColumnCount: number | null;
    summary: unknown;
    startedAt: Date | null;
    finishedAt: Date | null;
    nextAttemptAt: Date | null;
    createdBy: string;
    createdAt: Date;
  }>(
    `SELECT DISTINCT ON (project_id)
            id, project_id AS "projectId", status, attempts,
            max_attempts AS "maxAttempts", error, table_count AS "tableCount",
            pii_column_count AS "piiColumnCount", summary,
            started_at AS "startedAt", finished_at AS "finishedAt",
            next_attempt_at AS "nextAttemptAt", created_by AS "createdBy",
            created_at AS "createdAt"
       FROM scan_jobs
      WHERE project_id = ANY($1::uuid[])
      ORDER BY project_id, created_at DESC`,
    [rows.map((row) => row.id)],
  );
  const byProject = new Map(scans.rows.map((scan) => [scan.projectId, isoScan(scan)]));
  return rows.map((row) => ({ ...row, latestScan: byProject.get(row.id) ?? null }));
}

function isoScan(scan: Record<string, unknown>) {
  const date = (value: unknown) => (value ? new Date(value as string).toISOString() : null);
  return {
    ...scan,
    startedAt: date(scan.startedAt),
    finishedAt: date(scan.finishedAt),
    nextAttemptAt: date(scan.nextAttemptAt),
    createdAt: date(scan.createdAt),
  };
}

export async function connectProject(
  projectId: string,
  input: {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    ssl?: boolean;
    actor: Actor;
  },
) {
  await getProject(projectId);

  const probe: SourceConnection = {
    host: input.host,
    port: input.port,
    databaseName: input.database,
    username: input.user,
    passwordEncrypted: encryptSecret(input.password, config.encryptionKey),
    ssl: Boolean(input.ssl),
  };

  const pool = sourcePool(probe);
  try {
    await pool.query("SELECT 1");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Connection failed";
    throw Object.assign(new Error(friendlyConnectionError(message)), {
      statusCode: 400,
    });
  } finally {
    await pool.end();
  }

  const saved = await query(
    `INSERT INTO connections
       (project_id, kind, host, port, database_name, username, password_encrypted, ssl)
     VALUES ($1, 'postgres', $2, $3, $4, $5, $6, $7)
     ON CONFLICT (project_id) DO UPDATE SET
       host = EXCLUDED.host,
       port = EXCLUDED.port,
       database_name = EXCLUDED.database_name,
       username = EXCLUDED.username,
       password_encrypted = EXCLUDED.password_encrypted,
       ssl = EXCLUDED.ssl
     RETURNING id, project_id AS "projectId", kind, host, port,
               database_name AS "databaseName", username, ssl, created_at AS "createdAt"`,
    [
      projectId,
      input.host,
      input.port,
      input.database,
      input.user,
      probe.passwordEncrypted,
      Boolean(input.ssl),
    ],
  );

  await writeAudit({
    projectId,
    actor: input.actor,
    action: "connection.upsert",
    resource: `project:${projectId}`,
    metadata: { host: input.host, database: input.database },
  });

  return saved.rows[0];
}
