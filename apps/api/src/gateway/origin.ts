import type pg from "pg";

export type ColumnOrigin = { schemaName: string; tableName: string; columnName: string };

type FieldRef = { tableID: number; columnID: number };

/**
 * Map result fields to their source `schema.table.column` using pg catalog OIDs.
 * Fields from expressions, aggregates, or functions have tableID 0 and map to null.
 */
export async function resolveColumnOrigins(
  client: pg.PoolClient,
  fields: FieldRef[],
): Promise<Array<ColumnOrigin | null>> {
  const refs = fields.filter((field) => field.tableID > 0 && field.columnID > 0);
  if (refs.length === 0) return fields.map(() => null);

  const tableIds = [...new Set(refs.map((field) => field.tableID))];
  const result = await client.query<{
    tableId: number;
    columnId: number;
    schemaName: string;
    tableName: string;
    columnName: string;
  }>(
    `SELECT c.oid::int AS "tableId", a.attnum::int AS "columnId",
            n.nspname AS "schemaName", c.relname AS "tableName", a.attname AS "columnName"
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       JOIN pg_attribute a ON a.attrelid = c.oid
      WHERE c.oid = ANY($1::oid[]) AND a.attnum > 0 AND NOT a.attisdropped`,
    [tableIds],
  );

  const lookup = new Map<string, ColumnOrigin>();
  for (const row of result.rows) {
    lookup.set(`${row.tableId}:${row.columnId}`, {
      schemaName: row.schemaName,
      tableName: row.tableName,
      columnName: row.columnName,
    });
  }
  return fields.map((field) => lookup.get(`${field.tableID}:${field.columnID}`) ?? null);
}
