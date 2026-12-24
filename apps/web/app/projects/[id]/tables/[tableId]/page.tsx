"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { MaskedTableData } from "@superbase/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { MaskedCell, type CellState } from "@/components/ui/masked-cell";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatRemaining } from "@/lib/time";

type Column = MaskedTableData["columns"][number];

function cellState(column: Column): CellState {
  if (column.unmasked) return "unmasked";
  return column.masked ? "masked" : "clear";
}

function columnNote(column: Column): string {
  if (column.unmasked) return "open";
  if (column.masked) return column.appliedRule;
  return "clear";
}

export default function MaskedTablePage() {
  const { id, tableId } = useParams<{ id: string; tableId: string }>();
  const [data, setData] = useState<MaskedTableData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    setIsLoading(true);
    api
      .masked(id, tableId)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [id, tableId]);

  useEffect(() => {
    if (!data?.grantExpiresAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [data?.grantExpiresAt]);

  const maskedCount = data?.columns.filter((column) => column.masked).length ?? 0;
  const openCount = data?.columns.filter((column) => column.unmasked).length ?? 0;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-3">
        <div className="min-w-0">
          <h1 className="app-title text-3xl leading-none">{data ? data.tableName : "Table"}</h1>
          <p className="app-mono mt-1.5 text-xs text-mute">
            {data
              ? `${data.schemaName}.${data.tableName} · ${data.rows.length} rows shown · ${maskedCount} masked · ${openCount} open`
              : "Loading"}
          </p>
        </div>
        <Button asChild size="sm">
          <Link href={`/projects/${id}/request?tableId=${tableId}`}>Request unmask</Link>
        </Button>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-3">
          <AlertTitle>Could not load rows</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading && <Skeleton className="h-64" />}

      {data?.grantExpiresAt && (
        <div className="hl mb-3 block px-3 py-1.5 text-xs font-semibold">
          Grant active. Open columns re-mask in {formatRemaining(data.grantExpiresAt, now)}, at{" "}
          {new Date(data.grantExpiresAt).toLocaleString()}.
        </div>
      )}

      {data && (
        <div className="max-h-[calc(100vh-14rem)] overflow-auto border border-ink bg-white">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-white">
              <tr>
                <th
                  scope="col"
                  className="w-10 border-b-2 border-r border-b-ink border-r-rule bg-paper px-2 py-1.5 text-right font-normal text-mute"
                >
                  <span className="sr-only">Row</span>
                </th>
                {data.columns.map((column) => (
                  <th
                    key={column.id}
                    scope="col"
                    className="whitespace-nowrap border-b-2 border-r border-b-ink border-r-rule px-2 py-1.5 text-left align-bottom last:border-r-0"
                  >
                    <span className="app-mono block text-xs font-semibold text-ink">{column.name}</span>
                    <span className="block text-[10px] font-normal leading-tight text-mute">
                      {columnNote(column)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, index) => (
                <tr key={index} className="border-b border-rule odd:bg-white even:bg-paper hover:bg-brand-soft/30">
                  <td className="app-mono border-r border-rule bg-paper px-2 py-0.5 text-right text-[10px] tabular-nums text-mute">
                    {index + 1}
                  </td>
                  {data.columns.map((column) => (
                    <td
                      key={column.id}
                      className="max-w-[16rem] truncate whitespace-nowrap border-r border-rule px-2 py-0.5 leading-5 last:border-r-0"
                    >
                      <MaskedCell value={row[column.name]} state={cellState(column)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
