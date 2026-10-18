import type { ScanJob, ScanSummary } from "@superbase/shared";
import { config } from "../config.js";
import { pool, query } from "../db/client.js";
import { writeAudit } from "./audit.js";
import type { Actor } from "./auth.js";
import { revokeExpiredGrants } from "./requests.js";
import { executeScan } from "./scan.js";

type JobRow = {
  id: string;
  projectId: string;
  status: ScanJob["status"];
  attempts: number;
  maxAttempts: number;
  error: string | null;
  tableCount: number | null;
  piiColumnCount: number | null;
  summary: ScanSummary | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  nextAttemptAt: Date | null;
  createdBy: string;
  createdAt: Date;
};

const JOB_SELECT = `id, project_id AS "projectId", status, attempts,
  max_attempts AS "maxAttempts", error, table_count AS "tableCount",
  pii_column_count AS "piiColumnCount", summary,
  started_at AS "startedAt", finished_at AS "finishedAt",
  next_attempt_at AS "nextAttemptAt", created_by AS "createdBy",
  created_at AS "createdAt"`;

export function toScanJob(row: JobRow): ScanJob {
  return {
    id: row.id,
    projectId: row.projectId,
    status: row.status,
    attempts: row.attempts,
    maxAttempts: row.maxAttempts,
    error: row.error,
    tableCount: row.tableCount,
    piiColumnCount: row.piiColumnCount,
    summary: row.summary,
    startedAt: row.startedAt ? new Date(row.startedAt).toISOString() : null,
    finishedAt: row.finishedAt ? new Date(row.finishedAt).toISOString() : null,
    nextAttemptAt: row.nextAttemptAt ? new Date(row.nextAttemptAt).toISOString() : null,
    createdBy: row.createdBy,
    createdAt: new Date(row.createdAt).toISOString(),
  };
}

export async function latestScan(projectId: string): Promise<ScanJob | null> {
  const result = await query<JobRow>(
    `SELECT ${JOB_SELECT} FROM scan_jobs WHERE project_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [projectId],
  );
  return result.rowCount ? toScanJob(result.rows[0]) : null;
}

export async function latestScans(projectIds: string[]): Promise<Map<string, ScanJob>> {
  const map = new Map<string, ScanJob>();
  if (projectIds.length === 0) return map;
  const result = await query<JobRow>(
    `SELECT DISTINCT ON (project_id) ${JOB_SELECT}
       FROM scan_jobs
      WHERE project_id = ANY($1::uuid[])
      ORDER BY project_id, created_at DESC`,
    [projectIds],
  );
  for (const row of result.rows) map.set(row.projectId, toScanJob(row));
  return map;
}

export async function getScanJob(projectId: string, jobId: string): Promise<ScanJob> {
  const result = await query<JobRow>(
    `SELECT ${JOB_SELECT} FROM scan_jobs WHERE id = $1 AND project_id = $2`,
    [jobId, projectId],
  );
  if (!result.rowCount) {
    throw Object.assign(new Error("Scan job not found"), { statusCode: 404 });
  }
  return toScanJob(result.rows[0]);
}

export async function enqueueScan(projectId: string, actor: Actor): Promise<ScanJob> {
  const { getProject } = await import("./projects.js");
  const { loadConnection } = await import("../db/source.js");
  await getProject(projectId);
  await loadConnection(projectId);

  const existing = await query<JobRow>(
    `SELECT ${JOB_SELECT}
       FROM scan_jobs
      WHERE project_id = $1 AND status IN ('pending', 'running')
      ORDER BY created_at DESC
      LIMIT 1`,
    [projectId],
  );
  if (existing.rowCount) return toScanJob(existing.rows[0]);

  const inserted = await query<JobRow>(
    `INSERT INTO scan_jobs (project_id, status, created_by, max_attempts)
     VALUES ($1, 'pending', $2, $3)
     RETURNING ${JOB_SELECT}`,
    [projectId, actor.email, config.scanMaxAttempts],
  );
  await writeAudit({
    projectId,
    actor,
    action: "scan.queued",
    resource: `project:${projectId}`,
    metadata: { jobId: inserted.rows[0].id },
  });
  return toScanJob(inserted.rows[0]);
}

let scanning = false;

export async function tickWorker(log: { error: (error: unknown) => void; info: (message: string) => void }) {
  try {
    const revoked = await revokeExpiredGrants();
    if (revoked > 0) log.info(`Revoked ${revoked} expired unmask grant(s)`);
  } catch (error) {
    log.error(error);
  }

  if (scanning) return;
  scanning = true;
  try {
    await runOneScan(log);
  } catch (error) {
    log.error(error);
  } finally {
    scanning = false;
  }
}

async function runOneScan(log: { error: (error: unknown) => void; info: (message: string) => void }) {
  const client = await pool.connect();
  let job: JobRow | undefined;
  try {
    await client.query("BEGIN");
    const claimed = await client.query<JobRow>(
      `UPDATE scan_jobs
          SET status = 'running',
              attempts = attempts + 1,
              started_at = COALESCE(started_at, now()),
              error = NULL
        WHERE id = (
          SELECT id FROM scan_jobs
           WHERE status = 'pending'
             AND (next_attempt_at IS NULL OR next_attempt_at <= now())
           ORDER BY created_at
           FOR UPDATE SKIP LOCKED
           LIMIT 1
        )
        RETURNING ${JOB_SELECT}`,
    );
    await client.query("COMMIT");
    job = claimed.rows[0];
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  if (!job) return;
  log.info(`Scan ${job.id} running (attempt ${job.attempts}/${job.maxAttempts})`);

  try {
    const createdBy =
      (await query<{ id: string; email: string; name: string }>(
        "SELECT id, email, name FROM users WHERE email = $1",
        [job.createdBy],
      )).rows[0] ?? { email: job.createdBy, name: job.createdBy };
    const result = await executeScan(job.projectId, createdBy);
    await query(
      `UPDATE scan_jobs
          SET status = 'completed', table_count = $2, pii_column_count = $3,
              summary = $4::jsonb, finished_at = now(), error = NULL, next_attempt_at = NULL
        WHERE id = $1`,
      [job.id, result.tableCount, result.piiColumnCount, JSON.stringify(result.summary)],
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scan failed";
    if (job.attempts < job.maxAttempts) {
      const delaySeconds = Math.min(30, 2 ** job.attempts);
      await query(
        `UPDATE scan_jobs
            SET status = 'pending', error = $2,
                next_attempt_at = now() + ($3::text || ' seconds')::interval
          WHERE id = $1`,
        [job.id, message, String(delaySeconds)],
      );
      await writeAudit({
        projectId: job.projectId,
        actor: "system@superbase",
        action: "scan.retry",
        resource: `scan:${job.id}`,
        reason: message,
        metadata: { attempt: job.attempts, maxAttempts: job.maxAttempts, delaySeconds },
      });
      log.error(`Scan ${job.id} failed, retrying: ${message}`);
      return;
    }

    await query(
      `UPDATE scan_jobs SET status = 'failed', error = $2, finished_at = now() WHERE id = $1`,
      [job.id, message],
    );
    await writeAudit({
      projectId: job.projectId,
      actor: job.createdBy,
      action: "scan.failed",
      resource: `scan:${job.id}`,
      reason: message,
      metadata: { attempts: job.attempts },
    });
    log.error(`Scan ${job.id} failed permanently: ${message}`);
  }
}
