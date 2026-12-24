"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { AuditEvent, Page } from "@superbase/shared";
import { PageHeader } from "@/components/layout/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type AuditQuery } from "@/lib/api";

export default function AuditPage() {
  const { id } = useParams<{ id: string }>();
  const [page, setPage] = useState<Page<AuditEvent> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<string | null>(null);
  const [filters, setFilters] = useState<AuditQuery>({ actor: "", table: "", from: "", to: "", page: 1, pageSize: 25 });

  async function load(next: AuditQuery) {
    setLoading(true);
    setError(null);
    try {
      setPage(await api.audit(id, next));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load audit log");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(filters);
  }, [id]);

  async function exportEvidence(format: "json" | "csv" | "pdf") {
    setExporting(format);
    setError(null);
    try {
      await api.downloadEvidence(id, format);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(null);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Evidence"
        title="Audit log"
        description="Who accessed what, when, and why — including who approved each unmask."
        actions={
          <>
            <Button onClick={() => exportEvidence("json")} disabled={Boolean(exporting)}>
              {exporting === "json" ? "Exporting…" : "Export JSON"}
            </Button>
            <Button variant="outline" onClick={() => exportEvidence("csv")} disabled={Boolean(exporting)}>
              {exporting === "csv" ? "Exporting…" : "Export CSV"}
            </Button>
            <Button variant="outline" onClick={() => exportEvidence("pdf")} disabled={Boolean(exporting)}>
              {exporting === "pdf" ? "Exporting…" : "Export PDF"}
            </Button>
          </>
        }
      />

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertTitle>Audit error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="mb-4">
        <CardContent className="grid gap-3 pt-6 md:grid-cols-5">
          <div className="space-y-2">
            <Label htmlFor="actor">User</Label>
            <Input
              id="actor"
              value={filters.actor ?? ""}
              onChange={(event) => setFilters({ ...filters, actor: event.target.value })}
              placeholder="name or email"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="table">Table</Label>
            <Input
              id="table"
              value={filters.table ?? ""}
              onChange={(event) => setFilters({ ...filters, table: event.target.value })}
              placeholder="customers"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="from">From</Label>
            <Input
              id="from"
              type="datetime-local"
              value={filters.from ?? ""}
              onChange={(event) => setFilters({ ...filters, from: event.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="to">To</Label>
            <Input
              id="to"
              type="datetime-local"
              value={filters.to ?? ""}
              onChange={(event) => setFilters({ ...filters, to: event.target.value })}
            />
          </div>
          <div className="flex items-end">
            <Button
              className="w-full"
              onClick={() => {
                const next = { ...filters, page: 1 };
                setFilters(next);
                load(next);
              }}
            >
              Apply
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <Skeleton className="h-48" />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Who</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead>Why</TableHead>
                    <TableHead>Approved by</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(page?.items ?? []).map((event) => {
                    const approvedBy =
                      typeof event.metadata?.approvedBy === "string" ? event.metadata.approvedBy : "—";
                    return (
                      <TableRow key={event.id}>
                        <TableCell className="whitespace-nowrap text-xs">
                          {new Date(event.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <div>{event.actorName || event.actor}</div>
                          {event.actorEmail && event.actorName && (
                            <div className="text-xs text-muted-foreground">{event.actorEmail}</div>
                          )}
                        </TableCell>
                        <TableCell>{event.action}</TableCell>
                        <TableCell>{event.resource}</TableCell>
                        <TableCell>{event.reason ?? "—"}</TableCell>
                        <TableCell>{approvedBy}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  {page ? `${page.total} events · page ${page.page}` : "No events"}
                </span>
                <div className="space-x-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!page || page.page <= 1}
                    onClick={() => {
                      const next = { ...filters, page: (page?.page ?? 1) - 1 };
                      setFilters(next);
                      load(next);
                    }}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!page || page.page * page.pageSize >= page.total}
                    onClick={() => {
                      const next = { ...filters, page: (page?.page ?? 1) + 1 };
                      setFilters(next);
                      load(next);
                    }}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
