"use client";

import type { DataSource, SourceTable } from "@superbase/shared";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { DbLogo } from "@/components/ui/db-logo";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

/** Browse one database and pick the tables worth comparing. */
export default function ChooseTablesPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [source, setSource] = useState<DataSource | null>(null);
  const [tables, setTables] = useState<string[] | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [columns, setColumns] = useState<Record<string, SourceTable | "loading">>({});
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.sources(), api.browseSource(id)])
      .then(([sources, listed]) => {
        const found = sources.find((item) => item.id === id) ?? null;
        setSource(found);
        setTables(listed.tables);
        setChosen(new Set(found?.tables.map((item) => item.table)));
      })
      .catch((err: Error) => setError(err.message));
  }, [id]);

  const schemas = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const table of tables ?? []) {
      if (!table.toLowerCase().includes(filter.toLowerCase())) continue;
      const schema = table.slice(0, table.indexOf("."));
      groups.set(schema, [...(groups.get(schema) ?? []), table]);
    }
    return [...groups];
  }, [tables, filter]);

  function toggle(names: string[], on: boolean) {
    setChosen((current) => {
      const next = new Set(current);
      for (const name of names) on ? next.add(name) : next.delete(name);
      return next;
    });
  }

  async function show(table: string) {
    if (columns[table]) {
      setColumns(({ [table]: _closed, ...rest }) => rest);
      return;
    }
    setColumns((current) => ({ ...current, [table]: "loading" }));
    try {
      const described = await api.describeTable(id, table);
      setColumns((current) => ({ ...current, [table]: described }));
    } catch (err) {
      setColumns(({ [table]: _failed, ...rest }) => rest);
      setError(err instanceof Error ? err.message : "Could not read the columns");
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.selectTables(id, [...chosen]);
      router.push("/connections");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Connections"
        title={source ? source.name : "Choose tables"}
        description="Tick the tables you want to compare. Only these appear when you set up a comparison."
        actions={
          <Button asChild variant="outline">
            <Link href="/connections">Back</Link>
          </Button>
        }
      />
      {error && <p role="alert" className="mb-4 text-sm font-semibold text-crimson">{error}</p>}
      {tables === null ? (
        !error && <p className="text-sm">Reading the list of tables…</p>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            {source && <DbLogo type={source.type} />}
            <Input
              aria-label="Search tables"
              placeholder="Search tables"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="w-72 bg-white"
            />
            <span className="ml-auto text-sm font-semibold">{chosen.size} chosen</span>
            <Button onClick={() => void save()} disabled={busy}>
              {busy ? "Saving…" : "Save selection"}
            </Button>
          </div>
          {schemas.length === 0 && <p className="text-sm">No tables found.</p>}
          {schemas.map(([schema, names]) => (
            <section key={schema} aria-label={`Schema ${schema}`} className="mb-6 border-y bg-white">
              <label className="flex items-center gap-3 border-b-2 border-ink px-4 py-2 font-semibold">
                <input
                  type="checkbox"
                  checked={names.every((name) => chosen.has(name))}
                  onChange={(event) => toggle(names, event.target.checked)}
                />
                {schema}
                <span className="app-mono text-xs text-mute">{names.length} tables</span>
              </label>
              <ul className="divide-y">
                {names.map((table) => {
                  const detail = columns[table];
                  return (
                    <li key={table} className="px-4 py-2">
                      <div className="flex items-center gap-3">
                        <label className="flex flex-1 items-center gap-3 text-sm">
                          <input
                            type="checkbox"
                            checked={chosen.has(table)}
                            onChange={(event) => toggle([table], event.target.checked)}
                          />
                          {table.slice(schema.length + 1)}
                        </label>
                        <Button size="sm" variant="outline" aria-expanded={Boolean(detail)} onClick={() => void show(table)}>
                          Columns
                        </Button>
                      </div>
                      {detail === "loading" && <p className="mt-2 text-xs">Loading…</p>}
                      {detail && detail !== "loading" && (
                        <ul className="app-mono mt-2 grid gap-x-6 gap-y-1 pl-7 text-xs sm:grid-cols-2 lg:grid-cols-3">
                          {detail.columns.map((column) => (
                            <li key={column.name}>
                              {column.name} <span className="text-mute">{column.type}</span>
                              {detail.primaryKey.includes(column.name) && <span className="font-bold"> · key</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </>
  );
}
