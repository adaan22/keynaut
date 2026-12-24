import { query } from "../db/client.js";
import type { Actor } from "./auth.js";

export type AuditActor = Pick<Actor, "email"> & Partial<Pick<Actor, "id" | "name">>;

function actorFields(actor: string | AuditActor) {
  if (typeof actor === "string") {
    return { actor, actorEmail: actor, actorName: null as string | null, userId: null as string | null };
  }
  return {
    actor: actor.email,
    actorEmail: actor.email,
    actorName: actor.name ?? null,
    userId: actor.id ?? null,
  };
}

export async function writeAudit(input: {
  projectId?: string | null;
  actor: string | AuditActor;
  action: string;
  resource: string;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const identity = actorFields(input.actor);
  await query(
    `INSERT INTO audit_events
       (project_id, actor, actor_name, actor_email, user_id, action, resource, reason, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
    [
      input.projectId ?? null,
      identity.actor,
      identity.actorName,
      identity.actorEmail,
      identity.userId,
      input.action,
      input.resource,
      input.reason ?? null,
      JSON.stringify(input.metadata ?? {}),
    ],
  );
}

export type AuditFilters = {
  actor?: string;
  table?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
};

const AUDIT_SELECT = `id, project_id AS "projectId", actor,
  actor_name AS "actorName", actor_email AS "actorEmail", user_id AS "userId",
  action, resource, reason, metadata, created_at AS "createdAt"`;

export async function listAudit(projectId: string, filters: AuditFilters = {}) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const offset = (page - 1) * pageSize;
  const params: unknown[] = [projectId];
  const where = ["project_id = $1"];

  if (filters.actor) {
    params.push(`%${filters.actor}%`);
    const slot = `$${params.length}`;
    where.push(`(actor ILIKE ${slot} OR actor_name ILIKE ${slot} OR actor_email ILIKE ${slot})`);
  }
  if (filters.table) {
    params.push(`%${filters.table}%`);
    const slot = `$${params.length}`;
    where.push(
      `(resource ILIKE ${slot} OR metadata->>'table' ILIKE ${slot} OR metadata->>'tableName' ILIKE ${slot})`,
    );
  }
  if (filters.from) {
    params.push(filters.from);
    where.push(`created_at >= $${params.length}::timestamptz`);
  }
  if (filters.to) {
    params.push(filters.to);
    where.push(`created_at <= $${params.length}::timestamptz`);
  }

  const whereSql = where.join(" AND ");
  const total = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM audit_events WHERE ${whereSql}`,
    params,
  );
  const result = await query(
    `SELECT ${AUDIT_SELECT}
       FROM audit_events
      WHERE ${whereSql}
      ORDER BY created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pageSize, offset],
  );

  return {
    items: result.rows,
    page,
    pageSize,
    total: Number(total.rows[0]?.count ?? 0),
  };
}

export async function listAuditAll(projectId: string, limit = 2000) {
  const page = await listAudit(projectId, { page: 1, pageSize: Math.min(limit, 100) });
  if (page.total <= page.items.length) return page.items;
  const rest = await query(
    `SELECT ${AUDIT_SELECT}
       FROM audit_events
      WHERE project_id = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [projectId, limit],
  );
  return rest.rows;
}
