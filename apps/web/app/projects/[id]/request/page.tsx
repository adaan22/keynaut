"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import type { ScannedTable } from "@superbase/shared";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";

function RequestForm() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const [tables, setTables] = useState<ScannedTable[]>([]);
  const [tableId, setTableId] = useState(search.get("tableId") ?? "");
  const [columnIds, setColumnIds] = useState<string[]>([]);
  const [duration, setDuration] = useState("2h");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.tables(id).then((next) => {
      setTables(next);
      if (!tableId && next[0]) setTableId(next[0].id);
    });
  }, [id, tableId]);

  const selected = useMemo(
    () => tables.find((table) => table.id === tableId),
    [tables, tableId],
  );

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.createRequest(id, { tableId, columnIds, duration, reason });
      router.push(`/projects/${id}/requests`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="JIT access"
        title="Request unmask"
        description="Ask an approver for time-limited access to specific sensitive columns."
      />
      <Card>
        <CardHeader>
          <CardTitle>Access request</CardTitle>
          <CardDescription>Every request is written to the audit log with your reason.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="table">Table</Label>
            <select
              id="table"
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              value={tableId}
              onChange={(event) => {
                setTableId(event.target.value);
                setColumnIds([]);
              }}
            >
              {tables.map((table) => (
                <option key={table.id} value={table.id}>
                  {table.schemaName}.{table.tableName}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label>Columns</Label>
            <div className="grid gap-2 md:grid-cols-2">
              {selected?.columns
                .filter((column) => column.classification !== "none")
                .map((column) => (
                  <label key={column.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={columnIds.includes(column.id)}
                      onCheckedChange={(checked) => {
                        setColumnIds((current) =>
                          checked ? [...current, column.id] : current.filter((id) => id !== column.id),
                        );
                      }}
                    />
                    {column.columnName} ({column.classification})
                  </label>
                ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="duration">Duration</Label>
            <select
              id="duration"
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
            >
              <option value="30m">30 minutes</option>
              <option value="2h">2 hours</option>
              <option value="8h">8 hours</option>
              <option value="24h">24 hours (maximum)</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason">Reason</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="INC-1234 — investigate failed payout"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button onClick={submit} disabled={busy || !tableId || columnIds.length === 0 || reason.length < 3}>
            {busy ? "Submitting…" : "Submit request"}
          </Button>
        </CardContent>
      </Card>
    </>
  );
}

export default function RequestPage() {
  return (
    <Suspense>
      <RequestForm />
    </Suspense>
  );
}
