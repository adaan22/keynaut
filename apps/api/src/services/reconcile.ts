import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Comparison, ComparisonDefinition, ComparisonResult, DataSource } from "@superbase/shared";
import { config } from "../config.js";
import { decryptSecret, encryptSecret } from "../crypto/encrypt.js";
import { query } from "../db/client.js";
import { writeAudit } from "./audit.js";
import type { Actor } from "./auth.js";
import { cleanConfig } from "./connectors.js";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "../../../worker/reconcile.py");

/** Run the Python worker. The request goes over stdin so passwords stay out of the process list. */
function runWorker<T>(request: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    const child = spawn(config.reconcilePython, [SCRIPT], {
      stdio: ["pipe", "pipe", "pipe"],
      timeout: config.reconcileTimeoutMs,
      // The worker needs no API secrets.
      env: { PATH: process.env.PATH, HOME: process.env.HOME },
    });
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (err = (err + chunk).slice(-2000)));
    child.stdin.on("error", () => undefined);
    child.on("error", (error) =>
      reject(new Error(`Could not start the comparison worker: ${error.message}`)),
    );
    child.on("close", (code, signal) => {
      if (signal) {
        return reject(Object.assign(new Error("The comparison took too long"), { statusCode: 408 }));
      }
      let body: (T & { error?: string }) | null = null;
      try {
        body = JSON.parse(out);
      } catch {
        return reject(new Error(`Comparison worker failed (exit ${code}): ${err.slice(-400)}`));
      }
      if (body?.error) return reject(Object.assign(new Error(body.error), { statusCode: 400 }));
      resolve(body as T);
    });
    child.stdin.end(JSON.stringify(request));
  });
}

const SOURCE_SELECT = `id, name, type, created_at AS "createdAt"`;
const COMPARISON_SELECT = `id, name, source_id AS "sourceId", target_id AS "targetId",
  definition, created_at AS "createdAt"`;

type ComparisonRow = Omit<Comparison, keyof ComparisonDefinition> & { definition: ComparisonDefinition };

const toComparison = ({ definition, ...row }: ComparisonRow): Comparison => ({ ...row, ...definition });

/** Connections and comparisons are private to the person who made them. */
export async function listSources(actor: Actor): Promise<DataSource[]> {
  const result = await query<DataSource>(
    `SELECT ${SOURCE_SELECT} FROM data_sources WHERE created_by = $1 ORDER BY created_at`,
    [actor.email],
  );
  return result.rows;
}

async function loadSource(id: string, actor: Actor) {
  const result = await query<{ type: string; configEncrypted: string }>(
    `SELECT type, config_encrypted AS "configEncrypted"
       FROM data_sources WHERE id = $1 AND created_by = $2`,
    [id, actor.email],
  );
  if (!result.rowCount) throw Object.assign(new Error("Connection not found"), { statusCode: 404 });
  const row = result.rows[0];
  return {
    type: row.type,
    config: JSON.parse(decryptSecret(row.configEncrypted, config.encryptionKey)) as Record<string, string>,
  };
}

/** A connection is saved only after it has connected successfully. */
export async function createSource(
  input: { name: string; type: string; config: Record<string, string> },
  actor: Actor,
): Promise<DataSource> {
  const cleaned = cleanConfig(input.type, input.config);
  await runWorker({ action: "test", source: { type: input.type, config: cleaned } });
  const result = await query<DataSource>(
    `INSERT INTO data_sources (name, type, config_encrypted, created_by)
     VALUES ($1, $2, $3, $4) RETURNING ${SOURCE_SELECT}`,
    [input.name, input.type, encryptSecret(JSON.stringify(cleaned), config.encryptionKey), actor.email],
  );
  await writeAudit({ actor, action: "source.created", resource: `source:${result.rows[0].id}`, metadata: { type: input.type } });
  return result.rows[0];
}

export async function deleteSource(id: string, actor: Actor): Promise<void> {
  await loadSource(id, actor);
  await query("DELETE FROM data_sources WHERE id = $1", [id]);
  await writeAudit({ actor, action: "source.deleted", resource: `source:${id}` });
}

export async function listComparisons(actor: Actor): Promise<Comparison[]> {
  const result = await query<ComparisonRow>(
    `SELECT ${COMPARISON_SELECT} FROM comparisons WHERE created_by = $1 ORDER BY created_at DESC`,
    [actor.email],
  );
  return result.rows.map(toComparison);
}

export async function createComparison(
  input: { name: string; sourceId: string; targetId: string; definition: ComparisonDefinition },
  actor: Actor,
): Promise<Comparison> {
  await Promise.all([loadSource(input.sourceId, actor), loadSource(input.targetId, actor)]);
  const result = await query<ComparisonRow>(
    `INSERT INTO comparisons (name, source_id, target_id, definition, created_by)
     VALUES ($1, $2, $3, $4::jsonb, $5) RETURNING ${COMPARISON_SELECT}`,
    [input.name, input.sourceId, input.targetId, JSON.stringify(input.definition), actor.email],
  );
  return toComparison(result.rows[0]);
}

/** Row values go back to the caller and are not stored; the audit log keeps counts only. */
export async function runComparison(id: string, actor: Actor): Promise<ComparisonResult> {
  const found = await query<ComparisonRow>(
    `SELECT ${COMPARISON_SELECT} FROM comparisons WHERE id = $1 AND created_by = $2`,
    [id, actor.email],
  );
  if (!found.rowCount) throw Object.assign(new Error("Comparison not found"), { statusCode: 404 });
  const comparison = toComparison(found.rows[0]);
  const [source, target] = await Promise.all([
    loadSource(comparison.sourceId, actor),
    loadSource(comparison.targetId, actor),
  ]);
  const result = await runWorker<ComparisonResult>({
    action: "compare",
    source,
    target,
    sourceRef: comparison.sourceRef,
    targetRef: comparison.targetRef,
    keys: comparison.keys,
    fields: comparison.fields,
  });
  await writeAudit({
    actor,
    action: "comparison.run",
    resource: `comparison:${id}`,
    metadata: { counts: result.counts, sourceRows: result.sourceRows, targetRows: result.targetRows },
  });
  return result;
}
