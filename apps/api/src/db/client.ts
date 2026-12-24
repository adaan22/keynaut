import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { config } from "../config.js";
import { encryptSecret } from "../crypto/encrypt.js";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
  connectionTimeoutMillis: 8000,
  max: 10,
});

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<pg.QueryResult<T>> {
  return pool.query<T>(text, params);
}

export async function migrate(): Promise<void> {
  const schemaPath = join(dirname(fileURLToPath(import.meta.url)), "schema.sql");
  const sql = readFileSync(schemaPath, "utf8");
  await pool.query(sql);
}

export async function seedDemo(): Promise<void> {
  if (!config.seedDemo) return;

  const existing = await query<{ id: string }>(
    "SELECT id FROM projects WHERE name = $1 LIMIT 1",
    ["Acme Ledger (demo)"],
  );
  if (existing.rowCount) return;

  const project = await query<{ id: string }>(
    `INSERT INTO projects (name, description, created_by)
     VALUES ($1, $2, $3) RETURNING id`,
    [
      "Acme Ledger (demo)",
      "Seeded project connected to the local Postgres read replica.",
      "system@superbase",
    ],
  );
  const projectId = project.rows[0].id;
  const password = encryptSecret(config.demoSource.password, config.encryptionKey);

  await query(
    `INSERT INTO connections
      (project_id, kind, host, port, database_name, username, password_encrypted, ssl)
     VALUES ($1, 'postgres', $2, $3, $4, $5, $6, false)`,
    [
      projectId,
      config.demoSource.host,
      config.demoSource.port,
      config.demoSource.database,
      config.demoSource.user,
      password,
    ],
  );

  await query(
    `INSERT INTO setup_state (id, step, project_id, completed, updated_at)
     VALUES ('default', 'done', $1, true, now())
     ON CONFLICT (id) DO UPDATE SET
       step = 'done',
       project_id = EXCLUDED.project_id,
       completed = true,
       updated_at = now()`,
    [projectId],
  );
}
