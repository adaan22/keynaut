"use client";

import type { ConnectorType, DataSource } from "@superbase/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DbLogo } from "@/components/ui/db-logo";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";

export default function ConnectionsPage() {
  const router = useRouter();
  const [connectors, setConnectors] = useState<ConnectorType[]>([]);
  const [sources, setSources] = useState<DataSource[]>([]);
  const [type, setType] = useState("Postgres");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const connector = connectors.find((item) => item.type === type);

  useEffect(() => {
    Promise.all([api.connectors(), api.sources()])
      .then(([types, rows]) => {
        setConnectors(types);
        setSources(rows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!connector) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError(null);
    try {
      const config = Object.fromEntries(
        connector.fields.map((field) => [field.name, String(data.get(field.name) ?? "")]),
      );
      const created = await api.createSource({ name: String(data.get("name")), type, config });
      setSources((rows) => [...rows, created]);
      form.reset();
      // Picking tables is the next step.
      router.push(`/connections/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect");
    } finally {
      setBusy(false);
    }
  }

  async function remove(source: DataSource) {
    if (!window.confirm(`Delete ${source.name} and every comparison that uses it?`)) return;
    try {
      await api.deleteSource(source.id);
      setSources((rows) => rows.filter((row) => row.id !== source.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Reconciliation"
        title="Connections"
        description="Add the databases you want to compare. Use read-only users. Credentials are encrypted at rest."
        actions={
          <Button asChild variant="outline">
            <Link href="/compare">Compare data</Link>
          </Button>
        }
      />

      {sources.length > 0 && (
        <ul className="mb-8 divide-y border-y bg-white">
          {sources.map((source) => (
            <li key={source.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="flex items-center font-semibold">
                <DbLogo type={source.type} />
                {source.name}
              </span>
              <span className="app-mono ml-auto text-xs text-mute">{source.type}</span>
              <span className="text-sm">
                {source.tables.length === 0 ? "No tables chosen" : `${source.tables.length} chosen`}
              </span>
              <Button asChild size="sm">
                <Link href={`/connections/${source.id}`}>Choose tables</Link>
              </Button>
              <Button variant="outline" size="sm" onClick={() => void remove(source)}>
                Delete
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Card>
        <CardHeader>
          <CardTitle>New connection</CardTitle>
          <CardDescription>It is saved only after it connects.</CardDescription>
        </CardHeader>
        <CardContent>
          <div role="group" aria-label="Database type" className="mb-6 flex flex-wrap gap-2">
            {connectors.map((item) => (
              <Button
                key={item.type}
                type="button"
                variant={item.type === type ? "default" : "outline"}
                aria-pressed={item.type === type}
                onClick={() => {
                  setType(item.type);
                  setError(null);
                }}
              >
                <DbLogo type={item.type} />
                {item.label}
                {!item.tested && <span className="ml-2 text-xs opacity-70">untested</span>}
              </Button>
            ))}
          </div>

          {connector && (
            <form key={connector.type} onSubmit={onSubmit} className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="name">Connection name</Label>
                <Input id="name" name="name" required placeholder="Production orders" />
              </div>
              {connector.fields.map((field) => (
                <div
                  key={field.name}
                  className={field.input === "textarea" ? "space-y-2 md:col-span-2" : "space-y-2"}
                >
                  <Label htmlFor={field.name}>{field.label}</Label>
                  {field.input === "select" ? (
                    <select
                      id={field.name}
                      name={field.name}
                      className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                    >
                      {field.options?.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : field.input === "textarea" ? (
                    <Textarea id={field.name} name={field.name} required={field.required} rows={6} />
                  ) : (
                    <Input
                      id={field.name}
                      name={field.name}
                      type={field.input}
                      required={field.required}
                      placeholder={field.placeholder}
                      autoComplete="off"
                    />
                  )}
                </div>
              ))}
              {connector.note && <p className="text-sm text-body md:col-span-2">{connector.note}</p>}
              {error && <p role="alert" className="text-sm font-semibold text-crimson md:col-span-2">{error}</p>}
              <div className="md:col-span-2">
                <Button type="submit" disabled={busy}>
                  {busy ? "Connecting…" : "Test and save"}
                </Button>
              </div>
            </form>
          )}
          {!connector && error && <p role="alert" className="text-sm text-crimson">{error}</p>}
        </CardContent>
      </Card>
    </>
  );
}
