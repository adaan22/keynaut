"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import type { QueryResult } from "@superbase/shared";
import { PageHeader } from "@/components/layout/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { MaskedCell, type CellState } from "@/components/ui/masked-cell";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";

const DEFAULT_SQL = "SELECT * FROM customers LIMIT 20";

type Column = QueryResult["columns"][number];

function cellState(column: Column): CellState {
  if (column.unmasked) return "unmasked";
  return column.masked || column.redacted ? "masked" : "clear";
}

function columnNote(column: Column): string {
  if (column.redacted) return column.origin ? "redacted by policy" : "computed, so redacted";
  if (column.unmasked) return "open";
  if (column.masked) return `masked as ${column.appliedRule}`;
  return "clear";
}

export default function QueryPage() {
  const { id } = useParams<{ id: string }>();
  const [sql, setSql] = useState(DEFAULT_SQL);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  async function handleRun() {
    setIsRunning(true);
    setError(null);
    try {
      setResult(await api.query(id, sql));
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Query failed");
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Query"
        description="Read-only SQL against the replica. Sensitive columns come back masked unless you hold a grant. Computed columns are redacted."
      />

      <div className="mb-6">
        <label htmlFor="sql" className="mb-2 block text-sm font-semibold">
          SQL
        </label>
        <Textarea
          id="sql"
          value={sql}
          onChange={(event) => setSql(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") void handleRun();
          }}
          rows={6}
          spellCheck={false}
          className="app-mono border-2 border-ink bg-white text-xs"
        />
        <div className="mt-3 flex items-center gap-4">
          <Button onClick={() => void handleRun()} disabled={isRunning || !sql.trim()}>
            {isRunning ? "Running…" : "Run query"}
          </Button>
          <span className="text-xs text-mute">Press Cmd or Ctrl + Enter to run</span>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertTitle>Query failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {result?.truncated && (
        <Alert className="mb-4">
          <AlertTitle>Result truncated</AlertTitle>
          <AlertDescription>
            Showing the first {result.rowCount} rows. Add a LIMIT or a filter to narrow the result.
          </AlertDescription>
        </Alert>
      )}

      {result && (
        <>
          <p className="app-mono mb-3 text-xs text-mute">
            {result.rowCount} rows in {result.durationMs} ms
          </p>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {result.columns.map((column) => (
                  <TableHead key={column.name} className="align-bottom">
                    <div className="app-mono text-sm text-ink">{column.name}</div>
                    <div className="mt-1 font-normal">{columnNote(column)}</div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.rows.map((row, rowIndex) => (
                <TableRow key={rowIndex}>
                  {result.columns.map((column) => (
                    <TableCell key={column.name} className="text-xs leading-7">
                      <MaskedCell value={row[column.name]} state={cellState(column)} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </>
  );
}
