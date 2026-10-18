"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { UnmaskRequest } from "@superbase/shared";
import { PageHeader } from "@/components/layout/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatRemaining } from "@/lib/time";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "secondary",
  approved: "default",
  denied: "destructive",
  expired: "outline",
};

export default function RequestsPage() {
  const { id } = useParams<{ id: string }>();
  const [requests, setRequests] = useState<UnmaskRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());

  async function refresh() {
    setRequests(await api.listRequests(id));
  }

  useEffect(() => {
    refresh()
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function decide(requestId: string, decision: "approve" | "deny") {
    setError(null);
    try {
      await api.decide(requestId, decision);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Approvals"
        title="Unmask requests"
        description="Approve a time-bound grant (24 hours maximum) or deny it. Both outcomes record who decided and why."
      />
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertTitle>Request failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <Skeleton className="h-40" />
          ) : requests.length === 0 ? (
            <p className="text-sm text-muted-foreground">No unmask requests yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Table</TableHead>
                  <TableHead>Columns</TableHead>
                  <TableHead>Why</TableHead>
                  <TableHead>Who</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Time left</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.tableName}</TableCell>
                    <TableCell>{item.columns.join(", ")}</TableCell>
                    <TableCell>{item.reason}</TableCell>
                    <TableCell>
                      <div>{item.requestedByName || item.requestedBy}</div>
                      <div className="text-xs text-muted-foreground">{item.requestedBy}</div>
                      {item.approvedBy && (
                        <div className="text-xs text-muted-foreground">
                          decided by {item.approvedByName || item.approvedBy}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[item.status] ?? "outline"}>{item.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {item.status === "approved" && item.expiresAt
                        ? formatRemaining(item.expiresAt, now)
                        : "—"}
                    </TableCell>
                    <TableCell className="space-x-2">
                      {item.status === "pending" && (
                        <>
                          <Button size="sm" onClick={() => decide(item.id, "approve")}>
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => decide(item.id, "deny")}>
                            Deny
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
