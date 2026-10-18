"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  CLASSIFICATIONS,
  MASK_RULE_LABELS,
  MASK_RULES,
  type MaskRule,
  type Project,
  type ScannedTable,
} from "@superbase/shared";
import { PageHeader } from "@/components/layout/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";

const CLASS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  email: "default",
  name: "secondary",
  phone: "default",
  address: "secondary",
  date_of_birth: "secondary",
  sin: "destructive",
  account_number: "destructive",
  none: "outline",
};

const SELECT_CLASS =
  "flex h-9 w-full border-2 border-ink bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [tables, setTables] = useState<ScannedTable[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [classification, setClassification] = useState("all");

  async function refresh() {
    const [nextProject, nextTables] = await Promise.all([api.getProject(id), api.tables(id)]);
    setProject(nextProject);
    setTables(nextTables);
  }

  useEffect(() => {
    setIsLoading(true);
    refresh()
      .catch((err: Error) => setError(err.message))
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const scan = project?.latestScan ?? null;
  const isScanActive = scan?.status === "pending" || scan?.status === "running";

  useEffect(() => {
    if (!isScanActive) return;
    const timer = setInterval(() => {
      refresh().catch((err: Error) => setError(err.message));
    }, 2000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isScanActive, id]);

  async function runScan() {
    setError(null);
    try {
      await api.scan(id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed");
    }
  }

  async function changeRule(columnId: string, maskRule: MaskRule) {
    setError(null);
    try {
      await api.updateMask(id, columnId, maskRule);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update mask rule");
    }
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tables
      .map((table) => {
        const name = `${table.schemaName}.${table.tableName}`.toLowerCase();
        const columns = table.columns.filter((column) => {
          const classOk = classification === "all" || column.classification === classification;
          if (!classOk) return false;
          if (!q) return true;
          return name.includes(q) || column.columnName.toLowerCase().includes(q);
        });
        return { ...table, columns };
      })
      .filter((table) => table.columns.length > 0);
  }, [tables, query, classification]);

  const totals = useMemo(() => {
    const columns = tables.flatMap((table) => table.columns);
    return {
      tables: tables.length,
      columns: columns.length,
      sensitive: columns.filter((column) => column.classification !== "none").length,
    };
  }, [tables]);

  return (
    <>
      <PageHeader
        title={project?.name ?? "Project"}
        description={
          project?.description ??
          (totals.tables > 0
            ? `${totals.tables} tables, ${totals.columns} columns, ${totals.sensitive} flagged as sensitive.`
            : "Classify sensitive columns, then keep them masked.")
        }
        actions={
          <Button onClick={runScan} disabled={isScanActive}>
            {isScanActive ? "Scanning…" : "Scan schema"}
          </Button>
        }
      />

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {scan && (
        <Alert className="mb-4">
          <AlertTitle>Scan {scan.status}</AlertTitle>
          <AlertDescription>
            Attempt {scan.attempts} of {scan.maxAttempts}
            {scan.tableCount != null ? `, ${scan.tableCount} tables` : ""}
            {scan.piiColumnCount != null ? `, ${scan.piiColumnCount} sensitive columns` : ""}
            {scan.error ? `. ${scan.error}` : ""}
            {scan.status === "pending" && scan.nextAttemptAt
              ? `. Retrying after ${new Date(scan.nextAttemptAt).toLocaleTimeString()}`
              : ""}
          </AlertDescription>
        </Alert>
      )}

      <div className="mb-8 grid gap-4 md:grid-cols-[1fr_220px]">
        <div className="space-y-2">
          <Label htmlFor="search">Search tables and columns</Label>
          <Input
            id="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="customers, email, sin…"
            className="rounded-none border-2 border-ink bg-white"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="class">Classification</Label>
          <select
            id="class"
            className={SELECT_CLASS}
            value={classification}
            onChange={(event) => setClassification(event.target.value)}
          >
            <option value="all">All</option>
            {CLASSIFICATIONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : visible.length === 0 ? (
        <div className="border-2 border-dashed border-ink p-10">
          <h2 className="app-title text-3xl">
            {tables.length === 0 ? "No scan results yet" : "No columns match"}
          </h2>
          <p className="mt-3 max-w-md text-sm text-body">
            {tables.length === 0
              ? "Run a scan. It runs in the background and retries on failure, and each table shows up on the left."
              : "Try a different search or classification."}
          </p>
        </div>
      ) : (
        <div className="grid gap-x-12 gap-y-12 2xl:grid-cols-2">
          {visible.map((table) => (
            <section key={table.id} aria-labelledby={`t-${table.id}`} className="min-w-0">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-3">
                <div className="min-w-0">
                  <h2 id={`t-${table.id}`} className="app-title text-4xl leading-none">
                    {table.tableName}
                  </h2>
                  <p className="app-mono mt-2 text-xs text-mute">
                    {table.schemaName}.{table.tableName} · {table.rowCount?.toLocaleString() ?? "?"} rows ·
                    scanned {new Date(table.scannedAt).toLocaleString()}
                  </p>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/projects/${id}/tables/${table.id}`}>View masked data</Link>
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Column</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Classification</TableHead>
                    <TableHead>Mask rule</TableHead>
                    <TableHead>Confidence</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.columns.map((column) => (
                    <TableRow key={column.id}>
                      <TableCell className="app-mono font-medium">{column.columnName}</TableCell>
                      <TableCell className="app-mono text-xs text-mute">{column.dataType}</TableCell>
                      <TableCell>
                        <Badge variant={CLASS_VARIANT[column.classification] ?? "outline"}>
                          {column.classification}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <select
                          aria-label={`Mask rule for ${column.columnName}`}
                          className="h-8 border-2 border-ink bg-white px-2 text-xs"
                          value={column.maskRule}
                          onChange={(event) => changeRule(column.id, event.target.value as MaskRule)}
                        >
                          {MASK_RULES.map((rule) => (
                            <option key={rule} value={rule}>
                              {MASK_RULE_LABELS[rule]}
                            </option>
                          ))}
                        </select>
                      </TableCell>
                      <TableCell className="app-mono text-xs tabular-nums">
                        {Math.round(column.confidence * 100)}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
