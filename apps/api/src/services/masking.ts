import type { Classification, MaskRule } from "@superbase/shared";
import { query } from "../db/client.js";
import { loadConnection, quoteIdent, sourcePool } from "../db/source.js";
import { maskValue } from "../pii/mask.js";
import { resolveMaskRule } from "../policy/resolve.js";
import { writeAudit } from "./audit.js";
import type { Actor } from "./auth.js";
import { listRules } from "./policy.js";
import { getProject } from "./projects.js";

type ColumnRow = {
  id: string;
  name: string;
  classification: Classification;
  maskRule: MaskRule;
};

export async function getMaskedTable(projectId: string, tableId: string, actor: Actor) {
  await getProject(projectId);
  const tableResult = await query<{
    id: string;
    schemaName: string;
    tableName: string;
  }>(
    `SELECT id, schema_name AS "schemaName", table_name AS "tableName"
       FROM scanned_tables WHERE id = $1 AND project_id = $2`,
    [tableId, projectId],
  );
  if (!tableResult.rowCount) {
    throw Object.assign(new Error("Table not found. Run a scan first."), { statusCode: 404 });
  }
  const table = tableResult.rows[0];

  const columnsResult = await query<ColumnRow>(
    `SELECT id, column_name AS name, classification, COALESCE(mask_rule, 'inherit') AS "maskRule"
       FROM scanned_columns WHERE table_id = $1 ORDER BY column_name`,
    [tableId],
  );
  const columns = columnsResult.rows;

  const grants = await query<{ expiresAt: Date; columnIds: string[] }>(
    `SELECT expires_at AS "expiresAt", column_ids AS "columnIds"
       FROM access_grants
      WHERE project_id = $1 AND table_id = $2 AND grantee = $3
        AND expires_at > now() AND revoked_at IS NULL`,
    [projectId, tableId, actor.email],
  );

  const unmaskedUntil = new Map<string, string>();
  for (const grant of grants.rows) {
    const expires = new Date(grant.expiresAt).toISOString();
    for (const columnId of grant.columnIds) {
      const current = unmaskedUntil.get(columnId);
      if (!current || expires > current) unmaskedUntil.set(columnId, expires);
    }
  }

  const policyRules = await listRules(projectId);

  const described = columns.map((column) => {
    const { rule: appliedRule, denied, grantOptional } = resolveMaskRule({
      classification: column.classification,
      columnOverride: column.maskRule,
      rules: policyRules,
      actor,
      schemaName: table.schemaName,
      tableName: table.tableName,
      columnName: column.name,
    });
    const until = denied ? null : (unmaskedUntil.get(column.id) ?? null);
    const unmasked = appliedRule !== "none" && !denied && (grantOptional || Boolean(until));
    return {
      ...column,
      appliedRule,
      unmasked,
      masked: appliedRule !== "none" && !unmasked,
      unmaskedUntil: until,
    };
  });

  const connection = await loadConnection(projectId);
  const pool = sourcePool(connection);
  try {
    const qualified = `${quoteIdent(table.schemaName)}.${quoteIdent(table.tableName)}`;
    const data = await pool.query(`SELECT * FROM ${qualified} LIMIT 100`);
    const rows = data.rows.map((row) => {
      const masked: Record<string, unknown> = {};
      for (const column of described) {
        const raw = row[column.name];
        masked[column.name] = column.unmasked || column.appliedRule === "none"
          ? raw instanceof Date
            ? raw.toISOString().slice(0, 10)
            : raw
          : maskValue(raw, column.appliedRule);
      }
      return masked;
    });

    const revealed = described.filter((column) => column.unmasked).map((column) => column.name);
    const expires = described
      .map((column) => column.unmaskedUntil)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null;

    await writeAudit({
      projectId,
      actor,
      action: revealed.length ? "data.read.partial_unmask" : "data.read.masked",
      resource: `table:${table.schemaName}.${table.tableName}`,
      reason: revealed.length ? "Active JIT grant" : "Default masked view",
      metadata: {
        tableId,
        table: table.tableName,
        tableName: `${table.schemaName}.${table.tableName}`,
        unmaskedColumns: revealed,
        rowCount: rows.length,
      },
    });

    return {
      tableId: table.id,
      schemaName: table.schemaName,
      tableName: table.tableName,
      columns: described,
      rows,
      grantExpiresAt: expires,
    };
  } finally {
    await pool.end();
  }
}
