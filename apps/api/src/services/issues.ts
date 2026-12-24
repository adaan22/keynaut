import type { Issue, IssueStatus, MismatchKind } from "@superbase/shared";
import { pool, query } from "../db/client.js";

export type Tracked = {
  key: Record<string, string>;
  kind: MismatchKind;
  hop: number | null;
  fields: string[];
};

/** A mismatch is only real once it has outlived the grace window. */
export function statusFor(input: {
  previous: { status: IssueStatus; firstSeenAt: Date } | null;
  graceMinutes: number;
  now: Date;
}): { status: IssueStatus; firstSeenAt: Date; newlyOpen: boolean } {
  const { previous, graceMinutes, now } = input;
  const continuing = previous?.status === "pending" || previous?.status === "open";
  const firstSeenAt = continuing ? previous.firstSeenAt : now;
  if (previous?.status === "open") return { status: "open", firstSeenAt, newlyOpen: false };
  const confirmed = now.getTime() - firstSeenAt.getTime() >= graceMinutes * 60_000;
  return { status: confirmed ? "open" : "pending", firstSeenAt, newlyOpen: confirmed };
}

/** Merge one run's mismatches into the history. Returns how many became confirmed just now. */
export async function recordIssues(input: {
  comparisonId: string;
  tracked: Tracked[];
  complete: boolean;
  /** Keys a changes-only run looked at; null when it looked at everything. */
  checked: Record<string, string>[] | null;
  graceMinutes: number;
}): Promise<number> {
  const now = new Date();
  const client = await pool.connect();
  let newlyOpen = 0;
  try {
    await client.query("BEGIN");
    const existing = await client.query<{ rowKey: string; status: IssueStatus; firstSeenAt: Date }>(
      `SELECT row_key::text AS "rowKey", status, first_seen_at AS "firstSeenAt"
         FROM comparison_issues WHERE comparison_id = $1`,
      [input.comparisonId],
    );
    const byKey = new Map(existing.rows.map((row) => [canonical(JSON.parse(row.rowKey)), row]));
    const rows = input.tracked.map((item) => {
      const next = statusFor({ previous: byKey.get(canonical(item.key)) ?? null, graceMinutes: input.graceMinutes, now });
      if (next.newlyOpen) newlyOpen += 1;
      return { ...item, status: next.status, firstSeenAt: next.firstSeenAt.toISOString() };
    });
    await client.query(
      `INSERT INTO comparison_issues
         (comparison_id, row_key, kind, hop, fields, status, first_seen_at, last_seen_at)
       SELECT $1, r.key, r.kind, r.hop, r.fields, r.status, r."firstSeenAt", $3
         FROM jsonb_to_recordset($2::jsonb)
           AS r(key jsonb, kind text, hop int, fields jsonb, status text, "firstSeenAt" timestamptz)
       ON CONFLICT (comparison_id, row_key) DO UPDATE SET
         kind = EXCLUDED.kind, hop = EXCLUDED.hop, fields = EXCLUDED.fields,
         status = EXCLUDED.status, first_seen_at = EXCLUDED.first_seen_at, last_seen_at = EXCLUDED.last_seen_at,
         acknowledged = comparison_issues.acknowledged AND comparison_issues.status IN ('pending', 'open')`,
      [input.comparisonId, JSON.stringify(rows), now.toISOString()],
    );
    // Only a complete list proves that an absent key now matches.
    if (input.complete) {
      await client.query(
        `UPDATE comparison_issues
            SET status = CASE WHEN status = 'pending' THEN 'healed' ELSE 'resolved' END
          WHERE comparison_id = $1 AND status IN ('pending', 'open') AND last_seen_at < $2
            AND ($3::jsonb IS NULL OR row_key IN (SELECT value FROM jsonb_array_elements($3::jsonb)))`,
        [input.comparisonId, now.toISOString(), input.checked && JSON.stringify(input.checked)],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
  return newlyOpen;
}

function canonical(key: Record<string, string>): string {
  return JSON.stringify(Object.keys(key).sort().map((name) => [name, key[name]]));
}

export async function listIssues(comparisonId: string, limit = 500): Promise<Issue[]> {
  const result = await query<Issue>(
    `SELECT id, row_key AS "key", kind, hop, fields, status, acknowledged,
            first_seen_at AS "firstSeenAt", last_seen_at AS "lastSeenAt"
       FROM comparison_issues WHERE comparison_id = $1
      ORDER BY array_position(ARRAY['open','pending','resolved','healed'], status), first_seen_at DESC
      LIMIT $2`,
    [comparisonId, limit],
  );
  return result.rows;
}

/** Quote for CSV, and stop spreadsheet programs from running a key as a formula. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function issuesToCsv(issues: Issue[]): string {
  const header = "key,problem,hop,columns,status,acknowledged,first_seen,last_seen";
  const lines = issues.map((issue) =>
    [
      Object.values(issue.key).join(" / "),
      issue.kind,
      String(issue.hop ?? ""),
      issue.fields.join(" "),
      issue.status,
      String(issue.acknowledged),
      new Date(issue.firstSeenAt).toISOString(),
      new Date(issue.lastSeenAt).toISOString(),
    ].map(csvCell).join(","),
  );
  return [header, ...lines].join("\n");
}
