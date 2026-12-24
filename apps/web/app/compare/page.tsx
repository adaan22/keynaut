"use client";

import type { Comparison, ComparisonResult, DataSource } from "@superbase/shared";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { History } from "@/components/compare/history";
import { NewComparison } from "@/components/compare/new-comparison";
import { Results } from "@/components/compare/results";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

export default function ComparePage() {
  const [sources, setSources] = useState<DataSource[]>([]);
  const [comparisons, setComparisons] = useState<Comparison[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<{ comparison: Comparison; result: ComparisonResult } | null>(null);

  const reload = useCallback(
    () =>
      api
        .comparisons()
        .then(setComparisons)
        .catch((err: Error) => setError(err.message)),
    [],
  );

  useEffect(() => {
    api.sources().then(setSources).catch((err: Error) => setError(err.message));
    void reload();
    const timer = setInterval(() => void reload(), 15_000);
    return () => clearInterval(timer);
  }, [reload]);

  async function execute(comparison: Comparison, full = false) {
    setBusy(comparison.id);
    setError(null);
    setRun(null);
    try {
      setRun({ comparison, result: await api.runComparison(comparison.id, full) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed");
    } finally {
      setBusy(null);
      setVersion((value) => value + 1);
      await reload();
    }
  }

  async function remove(comparison: Comparison) {
    if (!window.confirm(`Delete ${comparison.name} and its history?`)) return;
    try {
      await api.deleteComparison(comparison.id);
      setOpen(null);
      setRun(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Reconciliation"
        title="Compare data"
        description="Match tables row by row, see what is missing or different, and keep watching."
        actions={
          <Button asChild variant="outline">
            <Link href="/connections">Connections</Link>
          </Button>
        }
      />

      {error && <p role="alert" className="mb-6 text-sm font-semibold text-crimson">{error}</p>}

      {comparisons.length > 0 && (
        <ul aria-label="Comparisons" className="mb-8 divide-y border-y bg-white">
          {comparisons.map((comparison) => (
            <li key={comparison.id}>
              <div className="flex flex-wrap items-center gap-4 px-4 py-3">
                <span className="font-semibold">{comparison.name}</span>
                <span className="app-mono text-xs text-mute">
                  {comparison.lastRunAt
                    ? `last run ${new Date(comparison.lastRunAt).toLocaleTimeString()}`
                    : "never run"}
                </span>
                <span className="ml-auto text-sm">
                  {comparison.lastError ? (
                    <span className="font-semibold text-crimson">Last run failed</span>
                  ) : (
                    comparison.lastRunAt &&
                    `${comparison.openIssues} confirmed · ${comparison.pendingIssues} waiting`
                  )}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  aria-expanded={open === comparison.id}
                  onClick={() => setOpen(open === comparison.id ? null : comparison.id)}
                >
                  History
                </Button>
                {comparison.changeColumn && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => void execute(comparison, true)}
                  >
                    Full check
                  </Button>
                )}
                <Button size="sm" disabled={busy !== null} onClick={() => void execute(comparison)}>
                  {busy === comparison.id ? "Comparing…" : "Run"}
                </Button>
              </div>
              {open === comparison.id && (
                <History
                  comparison={comparison}
                  version={version}
                  onChange={() => void reload()}
                  onDelete={() => void remove(comparison)}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {run && (
        <Results name={run.comparison.name} result={run.result} threeWay={Boolean(run.comparison.middleId)} />
      )}

      <NewComparison
        sources={sources}
        busy={busy !== null}
        onError={setError}
        onCreated={async (created) => {
          setError(null);
          await reload();
          await execute(created);
        }}
      />
    </>
  );
}
