import type { Approver, ApproverKind } from "@superbase/shared";
import { query } from "../db/client.js";
import type { Actor } from "./auth.js";

export function matchesApprover(approver: Approver, actor: Actor): boolean {
  if (approver.kind === "email") {
    return actor.email.toLowerCase() === approver.value.trim().toLowerCase();
  }
  if (approver.kind === "domain") {
    const domain = (actor.orgDomain ?? actor.email.split("@")[1] ?? "").toLowerCase();
    return domain === approver.value.trim().toLowerCase();
  }
  return actor.groups.some((group) => group.toLowerCase() === approver.value.trim().toLowerCase());
}

export async function listApprovers(projectId: string): Promise<Approver[]> {
  const result = await query<Approver>(
    `SELECT id, project_id AS "projectId", kind, value, created_at AS "createdAt"
       FROM approvers WHERE project_id = $1 ORDER BY kind, value`,
    [projectId],
  );
  return result.rows;
}

export async function replaceApprovers(
  projectId: string,
  items: Array<{ kind: ApproverKind; value: string }>,
): Promise<Approver[]> {
  await query("DELETE FROM approvers WHERE project_id = $1", [projectId]);
  for (const item of items) {
    const value = item.value.trim();
    if (!value) continue;
    await query(
      `INSERT INTO approvers (project_id, kind, value)
       VALUES ($1, $2, $3)
       ON CONFLICT (project_id, kind, value) DO NOTHING`,
      [projectId, item.kind, value],
    );
  }
  return listApprovers(projectId);
}

export async function assertCanApprove(projectId: string, actor: Actor): Promise<void> {
  if (actor.kind === "service") {
    throw Object.assign(new Error("Service accounts cannot approve unmask requests"), {
      statusCode: 403,
    });
  }
  const approvers = await listApprovers(projectId);
  if (approvers.length === 0) {
    throw Object.assign(
      new Error("No approvers are configured for this project. An owner must add at least one."),
      { statusCode: 403 },
    );
  }
  if (!approvers.some((item) => matchesApprover(item, actor))) {
    throw Object.assign(new Error("You are not an approver for this project"), { statusCode: 403 });
  }
}
