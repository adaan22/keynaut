"use client";

import type { Comparison, ComparisonResult, DataSource, MismatchKind } from "@superbase/shared";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";

const KINDS: Record<MismatchKind, string> = {
  missing_in_target: "Missing in target",
  missing_in_source: "Only in target",
  different: "Values differ",
};

const list = (value: FormDataEntryValue | null) =>
  String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export default function ComparePage() {
  const [sources, setSources] = useState<DataSource[]>([]);
  const [comparisons, setComparisons] = useState<Comparison[]>([]);
  const [custom, setCustom] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<{ name: string; result: ComparisonResult } | null>(null);

  useEffect(() => {
    Promise.all([api.sources(), api.comparisons()])
      .then(([sourceRows, saved]) => {
        setSources(sourceRows);
        setComparisons(saved);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  async function execute(comparison: Comparison) {
    setBusy(comparison.id);
    setError(null);
    setRun(null);
    try {
      setRun({ name: comparison.name, result: await api.runComparison(comparison.id) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed");
    } finally {
      setBusy(null);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const ref = (side: "source" | "target") => {
      const value = String(data.get(`${side}Ref`) ?? "");
      return custom ? { query: value } : { table: value };
    };
    setBusy("new");
    setError(null);
    try {
      const created = await api.createComparison({
        name: String(data.get("name")),
        sourceId: String(data.get("sourceId")),
        targetId: String(data.get("targetId")),
        sourceRef: ref("source"),
        targetRef: ref("target"),
        keys: list(data.get("keys")),
        fields: list(data.get("fields")),
      });
      setComparisons((rows) => [created, ...rows]);
      await execute(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Reconciliation"
        title="Compare data"
        description="Match two tables row by row and see what is missing or different."
        actions={
          <Button asChild variant="outline">
            <Link href="/connections">Connections</Link>
          </Button>
        }
      />

      {error && <p role="alert" className="mb-6 text-sm font-semibold text-crimson">{error}</p>}

      {comparisons.length > 0 && (
        <ul className="mb-8 divide-y border-y bg-white">
          {comparisons.map((comparison) => (
            <li key={comparison.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="font-semibold">{comparison.name}</span>
              <Button size="sm" disabled={busy !== null} onClick={() => void execute(comparison)}>
                {busy === comparison.id ? "Comparing…" : "Run"}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {run && <Results name={run.name} result={run.result} />}

      <Card>
        <CardHeader>
          <CardTitle>New comparison</CardTitle>
          <CardDescription>
            Pick two connections. Use custom SQL when table or column names differ.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sources.length === 0 ? (
            <p className="text-sm">
              <Link href="/connections" className="underline">Add a connection</Link> first.
            </p>
          ) : (
            <form onSubmit={onSubmit} className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="name">Comparison name</Label>
                <Input id="name" name="name" required placeholder="Orders: app vs warehouse" />
              </div>
              <label className="flex items-center gap-2 text-sm md:col-span-2">
                <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} />
                Write custom SQL for each side
              </label>
              {(["source", "target"] as const).map((side) => (
                <div key={side} className="space-y-2">
                  <Label htmlFor={`${side}Id`}>{side === "source" ? "Source (truth)" : "Target"}</Label>
                  <select
                    id={`${side}Id`}
                    name={`${side}Id`}
                    className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                  >
                    {sources.map((source) => (
                      <option key={source.id} value={source.id}>
                        {source.name} ({source.type})
                      </option>
                    ))}
                  </select>
                  {custom ? (
                    <Textarea
                      key="query"
                      name={`${side}Ref`}
                      aria-label={`${side} SQL`}
                      required
                      rows={5}
                      className="app-mono"
                      placeholder={
                        side === "source"
                          ? "SELECT id, total_cents / 100.0 AS total FROM public.orders"
                          : "SELECT order_id AS id, amount AS total FROM sales.orders"
                      }
                    />
                  ) : (
                    <Input
                      key="table"
                      name={`${side}Ref`}
                      aria-label={`${side} table`}
                      required
                      placeholder={side === "source" ? "public.orders" : "warehouse.orders"}
                    />
                  )}
                </div>
              ))}
              <div className="space-y-2">
                <Label htmlFor="keys">Key columns</Label>
                <Input id="keys" name="keys" required placeholder="id" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fields">Columns to compare</Label>
                <Input id="fields" name="fields" placeholder="Blank means every shared column" />
              </div>
              <div className="md:col-span-2">
                <Button type="submit" disabled={busy !== null}>
                  {busy ? "Comparing…" : "Save and run"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function Results({ name, result }: { name: string; result: ComparisonResult }) {
  const total = result.mismatches.length;
  return (
    <section aria-label="Results" className="mb-8 border-2 border-ink bg-white p-5">
      <h2 className="app-title text-2xl">{name}</h2>
      <p className="app-mono mt-1 text-xs text-mute">
        {result.sourceRows.toLocaleString()} source rows · {result.targetRows.toLocaleString()} target rows ·
        compared {result.comparedFields.join(", ")}
      </p>
      <dl className="mt-4 flex flex-wrap gap-8">
        {(Object.keys(KINDS) as MismatchKind[]).map((kind) => (
          <div key={kind}>
            <dt className="text-sm text-body">{KINDS[kind]}</dt>
            <dd className="app-title text-4xl">{result.counts[kind].toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      {total === 0 ? (
        <p className="mt-4 font-semibold">Everything matches.</p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b-2 border-ink">
              <tr>
                <th className="py-2 pr-4">Key</th>
                <th className="py-2 pr-4">Problem</th>
                <th className="py-2">Source → target</th>
              </tr>
            </thead>
            <tbody>
              {result.mismatches.map((item) => (
                <tr key={JSON.stringify(item.key)} className="border-b align-top">
                  <td className="app-mono py-2 pr-4">{Object.values(item.key).join(", ")}</td>
                  <td className="py-2 pr-4">{KINDS[item.kind]}</td>
                  <td className="app-mono py-2">
                    {item.fields.map((field) => (
                      <div key={field.name}>
                        {field.name}: {field.source ?? "—"} → {field.target ?? "—"}
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result.truncated && <p className="mt-3 text-sm">Showing the first {total} mismatched rows.</p>}
    </section>
  );
}
