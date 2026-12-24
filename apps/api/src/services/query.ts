import { createHash } from "node:crypto";
import type pg from "pg";
import type {
  AppliedMaskRule,
  Classification,
  MaskRule,
  QueryResult,
  QueryResultColumn,
} from "@superbase/shared";
import { config } from "../config.js";
import { query } from "../db/client.js";
import { loadConnection, sourcePool } from "../db/source.js";
import { assertReadOnlySelect } from "../gateway/guard.js";
import { maskResultRows, type ResultColumnPlan } from "../gateway/mask-result.js";
import { resolveColumnOrigins, type ColumnOrigin } from "../gateway/origin.js";
import { resolveMaskRule } from "../policy/resolve.js";
import { writeAudit } from "./audit.js";
import type { Actor } from "./auth.js";
import { getActiveGrantExpiries } from "./grants.js";
import { listRules } from "./policy.js";
import { getProject } from "./projects.js";

const AUDIT_SQL_MAX_CHARS = 2000;
const PG_QUERY_CANCELED = "57014";

type CatalogColumn = {
  id: string;
  schemaName: string;
  tableName: string;
  columnName: string;
  classification: Classification;
  maskRule: MaskRule;
};

function originKey(origin: ColumnOrigin): string {
  return `${origin.schemaName}.${origin.tableName}.${origin.columnName}`.toLowerCase();
}

function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return count === 1 ? name : `${name}_${count}`;
  });
}

export function mapQueryError(error: unknown): Error {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : "Query failed";
  if (code === PG_QUERY_CANCELED) {
    return Object.assign(new Error(`Query exceeded the ${config.queryTimeoutMs}ms time limit`), {
      statusCode: 408,
    });
  }
  // Data and constraint errors quote row values, which would bypass masking.
  if (typeof code === "string" && /^(22|23|P0)/.test(code)) {
    return Object.assign(new Error(`The database rejected the query while reading a value (code ${code})`), {
      statusCode: 400,
    });
  }
  if (typeof code === "string" && code.startsWith("42")) {
    return Object.assign(new Error(message), { statusCode: 400 });
  }
  return error instanceof Error ? error : new Error(message);
}

async function loadCatalog(projectId: string): Promise<Map<string, CatalogColumn>> {
  const result = await query<CatalogColumn>(
    `SELECT c.id, t.schema_name AS "schemaName", t.table_name AS "tableName",
            c.column_name AS "columnName", c.classification,
            COALESCE(c.mask_rule, 'inherit') AS "maskRule"
       FROM scanned_columns c
       JOIN scanned_tables t ON t.id = c.table_id
      WHERE c.project_id = $1`,
    [projectId],
  );
  return new Map(
    result.rows.map((row) => [
      `${row.schemaName}.${row.tableName}.${row.columnName}`.toLowerCase(),
      row,
    ]),
  );
}

/**
 * Run a read-only SELECT on the source replica and return masked rows.
 * Masking follows column origin; anything untraceable or unscanned is fully redacted.
 */
export async function runMaskedQuery(
  projectId: string,
  rawSql: string,
  actor: Actor,
): Promise<QueryResult> {
  await getProject(projectId);
  const sql = assertReadOnlySelect(rawSql);

  const [catalog, rules, grants, connection] = await Promise.all([
    loadCatalog(projectId),
    listRules(projectId),
    getActiveGrantExpiries(projectId, actor.email),
    loadConnection(projectId),
  ]);

  const maxRows = config.queryMaxRows;
  const started = Date.now();
  const pool = sourcePool(connection);
  let client: pg.PoolClient | null = null;

  try {
    client = await pool.connect();
    let fetched: { fields: Array<{ name: string; tableID: number; columnID: number }>; rows: unknown[][] };
    let origins: Array<ColumnOrigin | null>;
    try {
      await client.query("BEGIN READ ONLY");
      await client.query(`SET LOCAL statement_timeout = ${Math.trunc(config.queryTimeoutMs)}`);
      await client.query(`DECLARE superbase_gateway NO SCROLL CURSOR FOR ${sql}`);
      const result = await client.query({
        text: `FETCH ${maxRows + 1} FROM superbase_gateway`,
        rowMode: "array",
      });
      fetched = { fields: result.fields, rows: result.rows as unknown[][] };
      origins = await resolveColumnOrigins(client, result.fields);
    } catch (error) {
      throw mapQueryError(error);
    } finally {
      await client.query("ROLLBACK").catch(() => undefined);
    }

    const truncated = fetched.rows.length > maxRows;
    const rawRows = truncated ? fetched.rows.slice(0, maxRows) : fetched.rows;
    const names = uniqueNames(fetched.fields.map((field) => field.name));

    const plan: ResultColumnPlan[] = [];
    const columns: QueryResultColumn[] = [];
    const revealed: string[] = [];
    const tables = new Set<string>();

    fetched.fields.forEach((_field, index) => {
      const origin = origins[index];
      const name = names[index];
      const entry = origin ? catalog.get(originKey(origin)) : undefined;

      if (!origin || !entry) {
        plan.push({ name, rule: "redact", unmasked: false, origin });
        columns.push({
          name,
          origin: origin ? originKey(origin) : null,
          appliedRule: "redact",
          masked: true,
          unmasked: false,
          redacted: true,
        });
        return;
      }

      tables.add(`${origin.schemaName}.${origin.tableName}`);
      const resolved = resolveMaskRule({
        classification: entry.classification,
        columnOverride: entry.maskRule,
        rules,
        actor,
        schemaName: entry.schemaName,
        tableName: entry.tableName,
        columnName: entry.columnName,
      });
      const hasGrant = !resolved.denied && grants.has(entry.id);
      const rule: AppliedMaskRule = resolved.rule;
      const unmasked = rule !== "none" && !resolved.denied && (resolved.grantOptional || hasGrant);
      if (unmasked) revealed.push(originKey(origin));

      plan.push({ name, rule, unmasked, origin });
      columns.push({
        name,
        origin: originKey(origin),
        appliedRule: rule,
        masked: rule !== "none" && !unmasked,
        unmasked,
        redacted: resolved.denied,
      });
    });

    const keyed = rawRows.map((values) =>
      Object.fromEntries(names.map((name, index) => [name, values[index]])),
    );
    const rows = maskResultRows(keyed, plan);
    const durationMs = Date.now() - started;

    await writeAudit({
      projectId,
      actor,
      action: revealed.length ? "data.query.partial_unmask" : "data.query.masked",
      resource: `query:${[...tables].join(",") || "no-table"}`,
      reason: revealed.length ? "Active JIT grant or policy allow" : "Default masked query",
      metadata: {
        table: [...tables][0] ?? null,
        tables: [...tables],
        sqlHash: createHash("sha256").update(sql).digest("hex"),
        sql: sql.slice(0, AUDIT_SQL_MAX_CHARS),
        unmaskedColumns: revealed,
        rowCount: rows.length,
        truncated,
        durationMs,
      },
    });

    return { columns, rows, rowCount: rows.length, truncated, durationMs };
  } finally {
    client?.release();
    await pool.end();
  }
}
