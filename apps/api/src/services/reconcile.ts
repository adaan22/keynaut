import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  Comparison,
  ComparisonDefinition,
  ComparisonResult,
  DataSource,
  Run,
  Schedule,
  SourceTable,
} from "@superbase/shared";
import { config } from "../config.js";
import { decryptSecret, encryptSecret } from "../crypto/encrypt.js";
import { query } from "../db/client.js";
import { notifySlack } from "../slack/notify.js";
import { writeAudit } from "./audit.js";
import type { Actor } from "./auth.js";
import { cleanConfig } from "./connectors.js";
import { checkSchedule, planRun } from "./cost.js";
import { listIssues, recordIssues, type Tracked } from "./issues.js";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "../../../worker/reconcile.py");

let running = 0;
const waiting: Array<() => void> = [];

/** Each worker can use gigabytes on a large table, so only a few run at once. */
async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (running >= config.reconcileConcurrency) await new Promise<void>((resolve) => waiting.push(resolve));
  else running += 1;
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running -= 1;
  }
}

/** Run the Python worker. The request goes over stdin so passwords stay out of the process list. */
function runWorker<T>(request: unknown): Promise<T> {
  return withSlot(() => startWorker<T>(request));
}

function startWorker<T>(request: unknown): Promise<T> {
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

const SOURCE_SELECT = `id, name, type, created_at AS "createdAt", selected_tables AS "tables"`;
const COMPARISON_SELECT = `c.id, c.name, c.source_id AS "sourceId", c.target_id AS "targetId",
  c.middle_id AS "middleId", c.definition, c.created_at AS "createdAt", c.created_by AS "createdBy",
  c.interval_minutes AS "intervalMinutes", c.grace_minutes AS "graceMinutes",
  c.change_column AS "changeColumn", c.full_every_hours AS "fullEveryHours",
  (SELECT count(*)::int FROM comparison_issues i WHERE i.comparison_id = c.id AND i.status = 'open') AS "openIssues",
  (SELECT count(*)::int FROM comparison_issues i WHERE i.comparison_id = c.id AND i.status = 'pending') AS "pendingIssues",
  (SELECT started_at FROM comparison_runs r WHERE r.comparison_id = c.id ORDER BY started_at DESC LIMIT 1) AS "lastRunAt",
  (SELECT error FROM comparison_runs r WHERE r.comparison_id = c.id ORDER BY started_at DESC LIMIT 1) AS "lastError"`;

type ComparisonRow = Omit<Comparison, keyof ComparisonDefinition> & {
  definition: ComparisonDefinition;
  middleId: string | null;
  createdBy: string;
};

const toComparison = ({ definition, createdBy: _createdBy, ...row }: ComparisonRow): Comparison => ({
  ...definition,
  ...row,
});

/** Connections and comparisons are private to the person who made them. */
export async function listSources(actor: Actor): Promise<DataSource[]> {
  const result = await query<DataSource>(
    `SELECT ${SOURCE_SELECT} FROM data_sources WHERE created_by = $1 ORDER BY created_at`,
    [actor.email],
  );
  return result.rows;
}

async function loadSource(id: string, owner: string) {
  const result = await query<{ type: string; configEncrypted: string }>(
    `SELECT type, config_encrypted AS "configEncrypted"
       FROM data_sources WHERE id = $1 AND created_by = $2`,
    [id, owner],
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
  await loadSource(id, actor.email);
  await query("DELETE FROM data_sources WHERE id = $1", [id]);
  await writeAudit({ actor, action: "source.deleted", resource: `source:${id}` });
}

const describe = async (source: Awaited<ReturnType<typeof loadSource>>, tables: string[]) =>
  (await runWorker<{ tables: SourceTable[] }>({ action: "columns", source, tables })).tables;

/** Everything the database offers. Nothing is read from the tables themselves. */
export async function browseSource(id: string, actor: Actor): Promise<string[]> {
  const source = await loadSource(id, actor.email);
  return (await runWorker<{ tables: string[] }>({ action: "tables", source })).tables;
}

export async function describeTable(id: string, table: string, actor: Actor): Promise<SourceTable> {
  return (await describe(await loadSource(id, actor.email), [table]))[0];
}

export async function selectTables(id: string, tables: string[], actor: Actor): Promise<DataSource> {
  const source = await loadSource(id, actor.email);
  const described = tables.length ? await describe(source, tables) : [];
  const result = await query<DataSource>(
    `UPDATE data_sources SET selected_tables = $2::jsonb WHERE id = $1 RETURNING ${SOURCE_SELECT}`,
    [id, JSON.stringify(described)],
  );
  await writeAudit({ actor, action: "source.tables_selected", resource: `source:${id}`, metadata: { tables } });
  return result.rows[0];
}

export async function listComparisons(actor: Actor): Promise<Comparison[]> {
  const result = await query<ComparisonRow>(
    `SELECT ${COMPARISON_SELECT} FROM comparisons c WHERE c.created_by = $1 ORDER BY c.created_at DESC`,
    [actor.email],
  );
  return result.rows.map(toComparison);
}

async function findComparison(id: string, owner: string): Promise<ComparisonRow> {
  const found = await query<ComparisonRow>(
    `SELECT ${COMPARISON_SELECT} FROM comparisons c WHERE c.id = $1 AND c.created_by = $2`,
    [id, owner],
  );
  if (!found.rowCount) throw Object.assign(new Error("Comparison not found"), { statusCode: 404 });
  return found.rows[0];
}

export async function createComparison(
  input: {
    name: string;
    sourceId: string;
    targetId: string;
    definition: ComparisonDefinition;
  } & Schedule,
  actor: Actor,
): Promise<Comparison> {
  const middleId = input.definition.middleId ?? null;
  const ids = [input.sourceId, input.targetId, ...(middleId ? [middleId] : [])];
  const sources = await Promise.all(ids.map((id) => loadSource(id, actor.email)));
  checkSchedule(input, sources.map((source) => source.type));
  const result = await query<{ id: string }>(
    `INSERT INTO comparisons
       (name, source_id, target_id, middle_id, definition, created_by, interval_minutes, grace_minutes, next_run_at,
        change_column, full_every_hours)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7::int, $8, CASE WHEN $7::int IS NULL THEN NULL ELSE now() END,
        $9, $10)
     RETURNING id`,
    [input.name, input.sourceId, input.targetId, middleId, JSON.stringify(input.definition), actor.email,
      input.intervalMinutes, input.graceMinutes, input.changeColumn, input.fullEveryHours],
  );
  await writeAudit({ actor, action: "comparison.created", resource: `comparison:${result.rows[0].id}` });
  return toComparison(await findComparison(result.rows[0].id, actor.email));
}

export async function updateSchedule(id: string, input: Schedule, actor: Actor): Promise<Comparison> {
  const current = await findComparison(id, actor.email);
  const sources = await Promise.all(
    [current.sourceId, current.targetId, current.middleId]
      .filter((sourceId): sourceId is string => Boolean(sourceId))
      .map((sourceId) => loadSource(sourceId, actor.email)),
  );
  checkSchedule(input, sources.map((source) => source.type));
  await query(
    `UPDATE comparisons SET change_column = $4, full_every_hours = $5, interval_minutes = $2::int, grace_minutes = $3,
            next_run_at = CASE WHEN $2::int IS NULL THEN NULL ELSE now() END
      WHERE id = $1`,
    [id, input.intervalMinutes, input.graceMinutes, input.changeColumn, input.fullEveryHours],
  );
  await writeAudit({ actor, action: "comparison.scheduled", resource: `comparison:${id}`, metadata: input });
  return toComparison(await findComparison(id, actor.email));
}

export async function deleteComparison(id: string, actor: Actor): Promise<void> {
  await findComparison(id, actor.email);
  await query("DELETE FROM comparisons WHERE id = $1", [id]);
  await writeAudit({ actor, action: "comparison.deleted", resource: `comparison:${id}` });
}

export async function comparisonHistory(id: string, actor: Actor) {
  await findComparison(id, actor.email);
  const runs = await query<Run>(
    `SELECT id, trigger, mode, rows_read::float8 AS "rowsRead", started_at AS "startedAt", source_rows::int AS "sourceRows",
            target_rows::int AS "targetRows", counts, error
       FROM comparison_runs WHERE comparison_id = $1 ORDER BY started_at DESC LIMIT 20`,
    [id],
  );
  return { runs: runs.rows, issues: await listIssues(id) };
}

export async function exportIssues(id: string, actor: Actor) {
  await findComparison(id, actor.email);
  return listIssues(id, 100_000);
}

export async function acknowledgeIssue(id: string, issueId: string, actor: Actor): Promise<void> {
  await findComparison(id, actor.email);
  const result = await query(
    "UPDATE comparison_issues SET acknowledged = true WHERE id = $1 AND comparison_id = $2",
    [issueId, id],
  );
  if (!result.rowCount) throw Object.assign(new Error("Issue not found"), { statusCode: 404 });
  await writeAudit({ actor, action: "comparison.acknowledged", resource: `issue:${issueId}` });
}

export async function runComparison(id: string, actor: Actor, full = false): Promise<ComparisonResult> {
  return execute(await findComparison(id, actor.email), "manual", actor, full);
}

type WorkerResult = ComparisonResult & {
  tracked: Tracked[];
  complete: boolean;
  /** The keys a changes-only run looked at; null after a full run. */
  checked: Record<string, string>[] | null;
};

/** Row values go back to the caller and are not stored; history keeps keys and counts. */
async function execute(
  comparison: ComparisonRow,
  trigger: Run["trigger"],
  actor: Actor | string,
  forceFull = false,
): Promise<ComparisonResult> {
  const { id, createdBy, definition } = comparison;
  // One run at a time. A lock older than the worker timeout was left by a crash.
  const locked = await query(
    `UPDATE comparisons SET running_since = now()
      WHERE id = $1 AND (running_since IS NULL OR running_since < now() - ($2::text || ' milliseconds')::interval)`,
    [id, String(config.reconcileTimeoutMs * 2)],
  );
  if (!locked.rowCount) {
    throw Object.assign(new Error("This comparison is already running"), { statusCode: 409 });
  }
  const startedAt = new Date();
  let mode: Run["mode"] = "full";
  try {
    const history = await query<{ lastFullAt: Date | null; lastSuccessAt: Date | null }>(
      `SELECT max(started_at) FILTER (WHERE mode = 'full') AS "lastFullAt",
              max(started_at) FILTER (WHERE error IS NULL) AS "lastSuccessAt"
         FROM comparison_runs WHERE comparison_id = $1`,
      [id],
    );
    const plan = planRun({
      ...comparison,
      ...history.rows[0],
      forceFull,
      overlapMinutes: config.reconcileOverlapMinutes,
      now: startedAt,
    });
    mode = plan.mode;
    // Suspects still waiting out their grace window are checked again.
    const pending =
      plan.mode === "changes"
        ? await query<{ key: Record<string, string> }>(
            `SELECT row_key AS "key" FROM comparison_issues WHERE comparison_id = $1 AND status = 'pending'`,
            [id],
          )
        : null;
    const [source, target, middle] = await Promise.all([
      loadSource(comparison.sourceId, createdBy),
      loadSource(comparison.targetId, createdBy),
      comparison.middleId ? loadSource(comparison.middleId, createdBy) : null,
    ]);
    const { tracked, complete, checked, ...result } = await runWorker<WorkerResult>({
      action: "compare",
      source,
      target,
      middle,
      sourceRef: definition.sourceRef,
      targetRef: definition.targetRef,
      middleRef: definition.middleRef,
      keys: definition.keys,
      fields: definition.fields,
      maxRows: config.reconcileMaxRows,
      maxBytesBilled: config.reconcileBigQueryMaxBytes,
      changeColumn: comparison.changeColumn,
      ...(plan.mode === "changes" ? { since: plan.since, recheck: pending?.rows.map((row) => row.key) } : {}),
    });
    mode = result.mode;
    const newlyOpen = await recordIssues({
      comparisonId: id,
      tracked,
      complete,
      checked,
      graceMinutes: comparison.graceMinutes,
    });
    await query(
      `INSERT INTO comparison_runs
         (comparison_id, trigger, source_rows, target_rows, counts, mode, rows_read, started_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8)`,
      [id, trigger, result.sourceRows, result.targetRows, JSON.stringify(result.counts), result.mode,
        result.rowsRead, startedAt],
    );
    await writeAudit({
      actor,
      action: "comparison.run",
      resource: `comparison:${id}`,
      metadata: { trigger, counts: result.counts, sourceRows: result.sourceRows, targetRows: result.targetRows },
    });
    // Names and counts only: chat channels are not a place for keys or values.
    if (newlyOpen > 0) {
      await notifySlack(
        `Keynaut: ${newlyOpen} new confirmed mismatch(es) in "${comparison.name}". ${config.publicWebUrl}/compare`,
      );
    }
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Comparison failed";
    await query(
      "INSERT INTO comparison_runs (comparison_id, trigger, error, mode, started_at) VALUES ($1, $2, $3, $4, $5)",
      [id, trigger, message, mode, startedAt],
    );
    // Alert when it starts failing, not on every retry.
    if (trigger === "schedule" && !comparison.lastError) {
      await notifySlack(`Keynaut: "${comparison.name}" could not run. ${config.publicWebUrl}/compare`);
    }
    throw error;
  } finally {
    await query("UPDATE comparisons SET running_since = NULL WHERE id = $1", [id]);
  }
}

let busy = false;

/** Run at most one due comparison. Claiming moves next_run_at so two API servers do not both run it. */
export async function tickSchedule(log: { error: (error: unknown) => void }) {
  if (busy) return;
  busy = true;
  try {
    const claimed = await query<{ id: string; createdBy: string }>(
      `UPDATE comparisons SET next_run_at = now() + (interval_minutes::text || ' minutes')::interval
        WHERE id = (SELECT id FROM comparisons
                     WHERE next_run_at <= now() AND interval_minutes IS NOT NULL
                     ORDER BY next_run_at FOR UPDATE SKIP LOCKED LIMIT 1)
        RETURNING id, created_by AS "createdBy"`,
    );
    const due = claimed.rows[0];
    if (due) await execute(await findComparison(due.id, due.createdBy), "schedule", due.createdBy);
  } catch (error) {
    log.error(error);
  } finally {
    busy = false;
  }
}
