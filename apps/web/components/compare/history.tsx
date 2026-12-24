"use client";

import type { Comparison, Issue, IssueStatus, Run } from "@superbase/shared";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, apiUrl } from "@/lib/api";
import { hopLabel } from "./results";
import { IntervalSelect, KINDS, readSchedule } from "./shared";

const STATUS: Record<IssueStatus, string> = {
  open: "Confirmed",
  pending: "Waiting out grace",
  healed: "Fixed itself",
  resolved: "Resolved",
};

const when = (value: string) => new Date(value).toLocaleString();

export function History({
  comparison,
  version,
  onChange,
  onDelete,
}: {
  comparison: Comparison;
  /** Changes after each run, to reload. */
  version: number;
  onChange: () => void;
  onDelete: () => void;
}) {
  const [data, setData] = useState<{ runs: Run[]; issues: Issue[] } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .comparisonHistory(comparison.id)
      .then(setData)
      .catch((err: Error) => setMessage(err.message));
  }, [comparison.id]);

  useEffect(() => {
    load();
    // Scheduled runs happen in the background.
    const timer = setInterval(load, 15_000);
    return () => clearInterval(timer);
  }, [load, version]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await api.updateSchedule(comparison.id, readSchedule(new FormData(event.currentTarget)));
      setMessage("Schedule saved.");
      onChange();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not save");
    }
  }

  async function acknowledge(issue: Issue) {
    try {
      await api.acknowledgeIssue(comparison.id, issue.id);
      load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not acknowledge");
    }
  }

  return (
    <div className="space-y-5 bg-paper px-4 py-4">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor={`interval-${comparison.id}`}>Runs</Label>
          <IntervalSelect id={`interval-${comparison.id}`} value={comparison.intervalMinutes} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`grace-${comparison.id}`}>Grace (minutes)</Label>
          <Input
            id={`grace-${comparison.id}`}
            name="graceMinutes"
            type="number"
            min={0}
            defaultValue={comparison.graceMinutes}
            className="w-32 bg-white"
          />
        </div>
        <Button type="submit" size="sm" variant="outline">
          Save schedule
        </Button>
        <Button asChild size="sm" variant="outline">
          <a href={apiUrl(`/api/comparisons/${comparison.id}/issues.csv`)}>Export CSV</a>
        </Button>
        <Button type="button" size="sm" variant="outline" className="ml-auto" onClick={onDelete}>
          Delete comparison
        </Button>
      </form>
      {message && <p role="status" className="text-sm font-semibold">{message}</p>}

      {data && data.issues.length > 0 ? (
        <div className="max-h-96 overflow-auto bg-white">
          <table aria-label="Mismatch history" className="w-full text-left text-sm">
            <thead className="border-b-2 border-ink">
              <tr>
                {["Key", "Problem", "Columns", "Status", "First seen", ""].map((heading) => (
                  <th key={heading} className="px-3 py-2">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.issues.map((issue) => (
                <tr key={issue.id} className="border-b">
                  <td className="app-mono px-3 py-1.5">{Object.values(issue.key).join(", ")}</td>
                  <td className="px-3 py-1.5">
                    {KINDS[issue.kind]}
                    {issue.hop && <span className="block text-xs text-mute">{hopLabel(issue.hop)}</span>}
                  </td>
                  <td className="app-mono px-3 py-1.5 text-xs">{issue.fields.join(", ")}</td>
                  <td className="px-3 py-1.5 font-semibold">{STATUS[issue.status]}</td>
                  <td className="px-3 py-1.5 text-xs">{when(issue.firstSeenAt)}</td>
                  <td className="px-3 py-1.5 text-right">
                    {issue.acknowledged ? (
                      <span className="text-xs text-mute">Acknowledged</span>
                    ) : (
                      (issue.status === "open" || issue.status === "pending") && (
                        <Button size="sm" variant="outline" onClick={() => void acknowledge(issue)}>
                          Acknowledge
                        </Button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm">{data ? "No mismatches recorded." : "Loading…"}</p>
      )}

      {data && data.runs.length > 0 && (
        <ul className="app-mono space-y-1 text-xs text-body">
          {data.runs.slice(0, 5).map((run) => (
            <li key={run.id}>
              {when(run.startedAt)} · {run.trigger} ·{" "}
              {run.error
                ? `failed: ${run.error}`
                : `${run.sourceRows?.toLocaleString()} → ${run.targetRows?.toLocaleString()} rows, ${Object.values(run.counts ?? {}).reduce((a, b) => a + b, 0)} mismatched`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
