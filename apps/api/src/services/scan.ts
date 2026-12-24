import type { Classification, MaskRule, ScanSummary } from "@superbase/shared";
import { classifyColumn } from "../pii/classify.js";
import { query } from "../db/client.js";
import { loadConnection, quoteIdent, sourcePool } from "../db/source.js";
import { writeAudit } from "./audit.js";
import type { AuditActor } from "./audit.js";
import { listClassifiers } from "./policy.js";
import { getProject } from "./projects.js";

type SourceTable = { schemaName: string; tableName: string };
type SourceColumn = { columnName: string; dataType: string };

function asMaskRule(value: string | null): MaskRule {
  return (value as MaskRule | null) ?? "inherit";
}

export async function executeScan(projectId: string, actor: AuditActor) {
  await getProject(projectId);
  const customClassifiers = await listClassifiers(projectId);
  const connection = await loadConnection(projectId);
  const pool = sourcePool(connection);

  try {
    const tablesResult = await pool.query<SourceTable>(
      `SELECT table_schema AS "schemaName", table_name AS "tableName"
         FROM information_schema.tables
        WHERE table_type = 'BASE TABLE'
          AND table_schema NOT IN ('pg_catalog', 'information_schema')
        ORDER BY table_schema, table_name`,
    );

    const scanned = [];

    for (const table of tablesResult.rows) {
      const columnsResult = await pool.query<SourceColumn>(
        `SELECT column_name AS "columnName", data_type AS "dataType"
           FROM information_schema.columns
          WHERE table_schema = $1 AND table_name = $2
          ORDER BY ordinal_position`,
        [table.schemaName, table.tableName],
      );

      let rowCount: number | null = null;
      let samples: Record<string, unknown>[] = [];
      try {
        const qualified = `${quoteIdent(table.schemaName)}.${quoteIdent(table.tableName)}`;
        const countResult = await pool.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count FROM ${qualified}`,
        );
        rowCount = Number(countResult.rows[0]?.count ?? 0);
        const sampleResult = await pool.query(`SELECT * FROM ${qualified} LIMIT 50`);
        samples = sampleResult.rows;
      } catch {
        rowCount = null;
        samples = [];
      }

      const tableRow = await query<{ id: string }>(
        `INSERT INTO scanned_tables (project_id, schema_name, table_name, row_count, scanned_at)
         VALUES ($1, $2, $3, $4, now())
         ON CONFLICT (project_id, schema_name, table_name)
         DO UPDATE SET row_count = EXCLUDED.row_count, scanned_at = now()
         RETURNING id`,
        [projectId, table.schemaName, table.tableName, rowCount],
      );
      const tableId = tableRow.rows[0].id;

      const columns = [];
      for (const column of columnsResult.rows) {
        const values = samples
          .map((row) => row[column.columnName])
          .filter((value) => value !== null && value !== undefined)
          .map((value) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value)));
        const { classification, confidence, source } = classifyColumn(
          column.columnName,
          column.dataType,
          values,
          customClassifiers,
        );
        const saved = await query(
          `INSERT INTO scanned_columns
             (table_id, project_id, column_name, data_type, classification, confidence, classified_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (table_id, column_name)
           DO UPDATE SET data_type = EXCLUDED.data_type,
                         classification = EXCLUDED.classification,
                         confidence = EXCLUDED.confidence,
                         classified_by = EXCLUDED.classified_by
           RETURNING id, table_id AS "tableId", column_name AS "columnName",
                     data_type AS "dataType", classification, confidence,
                     COALESCE(mask_rule, 'inherit') AS "maskRule"`,
          [tableId, projectId, column.columnName, column.dataType, classification, confidence, source],
        );
        columns.push(saved.rows[0]);
      }

      scanned.push({
        id: tableId,
        projectId,
        schemaName: table.schemaName,
        tableName: table.tableName,
        rowCount,
        scannedAt: new Date().toISOString(),
        columns,
      });
    }

    const byClassification: ScanSummary["byClassification"] = {};
    let piiColumnCount = 0;
    for (const table of scanned) {
      for (const column of table.columns) {
        const classification = column.classification as Classification;
        if (classification === "none") continue;
        piiColumnCount += 1;
        byClassification[classification] = (byClassification[classification] ?? 0) + 1;
      }
    }
    const summary: ScanSummary = {
      tablesScanned: scanned.length,
      piiColumns: piiColumnCount,
      byClassification,
    };

    await writeAudit({
      projectId,
      actor,
      action: "scan.complete",
      resource: `project:${projectId}`,
      metadata: { tableCount: scanned.length, piiColumnCount, summary },
    });

    return { tableCount: scanned.length, piiColumnCount, summary, tables: scanned };
  } finally {
    await pool.end();
  }
}

export async function listTables(projectId: string, filters?: { q?: string; classification?: string }) {
  await getProject(projectId);
  const tables = await query<{
    id: string;
    projectId: string;
    schemaName: string;
    tableName: string;
    rowCount: number | null;
    scannedAt: Date;
  }>(
    `SELECT id, project_id AS "projectId", schema_name AS "schemaName",
            table_name AS "tableName", row_count AS "rowCount",
            scanned_at AS "scannedAt"
       FROM scanned_tables
      WHERE project_id = $1
      ORDER BY schema_name, table_name`,
    [projectId],
  );
  const columns = await query<{
    id: string;
    tableId: string;
    columnName: string;
    dataType: string;
    classification: Classification;
    confidence: number;
    maskRule: string | null;
  }>(
    `SELECT id, table_id AS "tableId", column_name AS "columnName",
            data_type AS "dataType", classification, confidence,
            COALESCE(mask_rule, 'inherit') AS "maskRule"
       FROM scanned_columns
      WHERE project_id = $1
      ORDER BY column_name`,
    [projectId],
  );

  const q = filters?.q?.trim().toLowerCase() ?? "";
  const classification = filters?.classification?.trim().toLowerCase() ?? "";

  return tables.rows
    .map((table) => {
      const tableColumns = columns.rows
        .filter((column) => column.tableId === table.id)
        .map((column) => ({ ...column, maskRule: asMaskRule(column.maskRule) }))
        .filter((column) => {
          if (classification && classification !== "all" && column.classification !== classification) {
            return false;
          }
          if (!q) return true;
          const haystack = `${table.schemaName}.${table.tableName}.${column.columnName}`.toLowerCase();
          const tableName = `${table.schemaName}.${table.tableName}`.toLowerCase();
          return haystack.includes(q) || tableName.includes(q);
        });
      return { ...table, columns: tableColumns };
    })
    .filter((table) => table.columns.length > 0 || (!q && !classification));
}

export async function updateColumnMask(
  projectId: string,
  columnId: string,
  maskRule: MaskRule,
  actor: AuditActor,
) {
  await getProject(projectId);
  const result = await query(
    `UPDATE scanned_columns
        SET mask_rule = $3
      WHERE id = $1 AND project_id = $2
      RETURNING id, table_id AS "tableId", column_name AS "columnName",
                data_type AS "dataType", classification, confidence,
                COALESCE(mask_rule, 'inherit') AS "maskRule"`,
    [columnId, projectId, maskRule === "inherit" ? null : maskRule],
  );
  if (!result.rowCount) {
    throw Object.assign(new Error("Column not found"), { statusCode: 404 });
  }
  await writeAudit({
    projectId,
    actor,
    action: "mask.rule.update",
    resource: `column:${result.rows[0].columnName}`,
    metadata: { columnId, maskRule },
  });
  return { ...result.rows[0], maskRule: asMaskRule(result.rows[0].maskRule) };
}
