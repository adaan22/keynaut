import { assertUnmaskDuration } from "@superbase/shared";
import { query } from "../db/client.js";
import { notifySlack } from "../slack/notify.js";
import { assertNotSelfApproval } from "./access.js";
import { assertCanApprove } from "./approvers.js";
import { writeAudit } from "./audit.js";
import type { Actor } from "./auth.js";
import { getProject } from "./projects.js";

const REQUEST_SELECT = `r.id, r.project_id AS "projectId", r.table_id AS "tableId",
            t.table_name AS "tableName", r.column_ids AS "columnIds",
            COALESCE(
              (SELECT ARRAY_AGG(c.column_name ORDER BY c.column_name)
                 FROM scanned_columns c WHERE c.id = ANY(r.column_ids)),
              ARRAY[]::text[]
            ) AS columns,
            r.duration_minutes AS "durationMinutes", r.reason, r.status,
            r.requested_by AS "requestedBy",
            req.name AS "requestedByName",
            r.approved_by AS "approvedBy",
            appr.name AS "approvedByName",
            r.approved_at AS "approvedAt", r.expires_at AS "expiresAt",
            r.created_at AS "createdAt"`;

async function hydrateRequest(id: string) {
  const result = await query(
    `SELECT ${REQUEST_SELECT}
       FROM unmask_requests r
       JOIN scanned_tables t ON t.id = r.table_id
       LEFT JOIN users req ON req.email = r.requested_by
       LEFT JOIN users appr ON appr.email = r.approved_by
      WHERE r.id = $1`,
    [id],
  );
  if (!result.rowCount) {
    throw Object.assign(new Error("Request not found"), { statusCode: 404 });
  }
  return result.rows[0];
}

export async function createRequest(input: {
  projectId: string;
  tableId: string;
  columnIds: string[];
  durationMinutes: number;
  reason: string;
  actor: Actor;
}) {
  await getProject(input.projectId);
  const table = await query(
    "SELECT id, table_name FROM scanned_tables WHERE id = $1 AND project_id = $2",
    [input.tableId, input.projectId],
  );
  if (!table.rowCount) {
    throw Object.assign(new Error("Table not found"), { statusCode: 404 });
  }

  const columns = await query<{ id: string }>(
    `SELECT id FROM scanned_columns
      WHERE project_id = $1 AND table_id = $2 AND id = ANY($3::uuid[])`,
    [input.projectId, input.tableId, input.columnIds],
  );
  if (columns.rowCount !== input.columnIds.length) {
    throw Object.assign(new Error("One or more columns were not found on this table"), {
      statusCode: 400,
    });
  }

  try {
    assertUnmaskDuration(input.durationMinutes);
  } catch (error) {
    throw Object.assign(error instanceof Error ? error : new Error("Invalid duration"), {
      statusCode: 400,
    });
  }

  const inserted = await query<{ id: string }>(
    `INSERT INTO unmask_requests
       (project_id, table_id, column_ids, duration_minutes, reason, status, requested_by, requested_by_user_id)
     VALUES ($1, $2, $3::uuid[], $4, $5, 'pending', $6, $7)
     RETURNING id`,
    [
      input.projectId,
      input.tableId,
      input.columnIds,
      input.durationMinutes,
      input.reason,
      input.actor.email,
      input.actor.id,
    ],
  );

  await writeAudit({
    projectId: input.projectId,
    actor: input.actor,
    action: "unmask.request",
    resource: `table:${table.rows[0].table_name}`,
    reason: input.reason,
    metadata: {
      requestId: inserted.rows[0].id,
      columnIds: input.columnIds,
      requestedBy: input.actor.email,
      requestedByName: input.actor.name,
      why: input.reason,
    },
  });

  await notifySlack(
    `:lock: Unmask request from ${input.actor.name} <${input.actor.email}> on ${table.rows[0].table_name} — ${input.reason}`,
  );

  return hydrateRequest(inserted.rows[0].id);
}

export async function decideRequest(
  requestId: string,
  decision: "approve" | "deny",
  actor: Actor,
) {
  const current = await hydrateRequest(requestId);
  if (current.status !== "pending") {
    throw Object.assign(new Error(`Request is already ${current.status}`), { statusCode: 409 });
  }
  await assertCanApprove(current.projectId, actor);
  if (decision === "approve") {
    assertNotSelfApproval({ requestedBy: current.requestedBy, approver: actor.email });
  }

  if (decision === "deny") {
    await query(
      `UPDATE unmask_requests
          SET status = 'denied', approved_by = $2, approved_by_user_id = $3, approved_at = now()
        WHERE id = $1`,
      [requestId, actor.email, actor.id],
    );
    await writeAudit({
      projectId: current.projectId,
      actor,
      action: "unmask.deny",
      resource: `table:${current.tableName}`,
      reason: current.reason,
      metadata: {
        requestId,
        approvedBy: actor.email,
        approvedByName: actor.name,
        deniedBy: actor.email,
        requestedBy: current.requestedBy,
        why: current.reason,
        table: current.tableName,
        columns: current.columns,
      },
    });
    return hydrateRequest(requestId);
  }

  const expiresAt = new Date(Date.now() + current.durationMinutes * 60_000);
  await query(
    `UPDATE unmask_requests
        SET status = 'approved', approved_by = $2, approved_by_user_id = $3,
            approved_at = now(), expires_at = $4
      WHERE id = $1`,
    [requestId, actor.email, actor.id, expiresAt.toISOString()],
  );
  await query(
    `INSERT INTO access_grants
       (request_id, project_id, table_id, column_ids, grantee, expires_at)
     VALUES ($1, $2, $3, $4::uuid[], $5, $6)`,
    [
      requestId,
      current.projectId,
      current.tableId,
      current.columnIds,
      current.requestedBy,
      expiresAt.toISOString(),
    ],
  );
  await writeAudit({
    projectId: current.projectId,
    actor,
    action: "unmask.approve",
    resource: `table:${current.tableName}`,
    reason: current.reason,
    metadata: {
      requestId,
      approvedBy: actor.email,
      approvedByName: actor.name,
      requestedBy: current.requestedBy,
      why: current.reason,
      table: current.tableName,
      columns: current.columns,
      grantee: current.requestedBy,
      expiresAt: expiresAt.toISOString(),
    },
  });
  await notifySlack(
    `:white_check_mark: ${actor.name} <${actor.email}> approved unmask for ${current.requestedBy} until ${expiresAt.toISOString()}`,
  );
  return hydrateRequest(requestId);
}

export async function revokeExpiredGrants(): Promise<number> {
  const expired = await query<{
    id: string;
    projectId: string;
    tableName: string;
    reason: string;
    requestedBy: string;
    approvedBy: string | null;
  }>(
    `UPDATE unmask_requests r
        SET status = 'expired'
       FROM scanned_tables t
      WHERE r.table_id = t.id
        AND r.status = 'approved'
        AND r.expires_at IS NOT NULL
        AND r.expires_at <= now()
      RETURNING r.id, r.project_id AS "projectId", t.table_name AS "tableName",
                r.reason, r.requested_by AS "requestedBy", r.approved_by AS "approvedBy"`,
  );

  if (!expired.rowCount) return 0;

  const ids = expired.rows.map((row) => row.id);
  await query(
    `UPDATE access_grants
        SET revoked_at = now()
      WHERE request_id = ANY($1::uuid[]) AND revoked_at IS NULL`,
    [ids],
  );

  for (const row of expired.rows) {
    await writeAudit({
      projectId: row.projectId,
      actor: "system@superbase",
      action: "unmask.revoke",
      resource: `table:${row.tableName}`,
      reason: row.reason,
      metadata: {
        requestId: row.id,
        approvedBy: row.approvedBy,
        requestedBy: row.requestedBy,
        why: row.reason,
        table: row.tableName,
        revokedBecause: "duration elapsed",
      },
    });
  }

  return expired.rowCount;
}

export async function getRequest(id: string) {
  await revokeExpiredGrants();
  return hydrateRequest(id);
}

export async function listRequests(projectId: string) {
  await getProject(projectId);
  await revokeExpiredGrants();
  const result = await query(
    `SELECT ${REQUEST_SELECT}
       FROM unmask_requests r
       JOIN scanned_tables t ON t.id = r.table_id
       LEFT JOIN users req ON req.email = r.requested_by
       LEFT JOIN users appr ON appr.email = r.approved_by
      WHERE r.project_id = $1
      ORDER BY r.created_at DESC`,
    [projectId],
  );
  return result.rows;
}
