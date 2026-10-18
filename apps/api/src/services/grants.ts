import { query } from "../db/client.js";

/**
 * Active (unexpired, unrevoked) unmask grants for a user in a project.
 * Returns column id -> latest expiry (ISO string).
 */
export async function getActiveGrantExpiries(
  projectId: string,
  email: string,
): Promise<Map<string, string>> {
  const grants = await query<{ expiresAt: Date; columnIds: string[] }>(
    `SELECT expires_at AS "expiresAt", column_ids AS "columnIds"
       FROM access_grants
      WHERE project_id = $1 AND grantee = $2
        AND expires_at > now() AND revoked_at IS NULL`,
    [projectId, email],
  );
  const expiries = new Map<string, string>();
  for (const grant of grants.rows) {
    const expires = new Date(grant.expiresAt).toISOString();
    for (const columnId of grant.columnIds) {
      const current = expiries.get(columnId);
      if (!current || expires > current) expiries.set(columnId, expires);
    }
  }
  return expiries;
}
