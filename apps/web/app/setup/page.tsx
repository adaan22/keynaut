"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { ApproverKind, Project, ScanJob, ScannedTable, SetupStep, User } from "@superbase/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const STEPS: Array<{ id: SetupStep; label: string }> = [
  { id: "welcome", label: "Welcome" },
  { id: "connect", label: "Connect" },
  { id: "scan", label: "Scan" },
  { id: "approvers", label: "Approvers" },
  { id: "done", label: "Ready" },
];

const DEFAULT_HOST = process.env.NEXT_PUBLIC_DEFAULT_REPLICA_HOST ?? "localhost";

export default function SetupPage() {
  const { user, setup, refresh } = useAuth();
  const [step, setStep] = useState<SetupStep>("welcome");
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [scan, setScan] = useState<ScanJob | null>(null);
  const [tables, setTables] = useState<ScannedTable[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [approverEmails, setApproverEmails] = useState<string[]>([]);
  const [extraEmail, setExtraEmail] = useState("");
  const [form, setForm] = useState({
    name: "Production replica",
    host: DEFAULT_HOST,
    port: "5433",
    database: "production",
    user: "replica",
    password: "replica",
    ssl: false,
  });

  useEffect(() => {
    if (!setup) return;
    setStep(setup.completed ? "done" : setup.step);
    if (setup.projectId) {
      api.getProject(setup.projectId).then(setProject).catch(() => undefined);
    }
  }, [setup]);

  const connection = useMemo(
    () => ({
      host: form.host,
      port: Number(form.port),
      user: form.user,
      password: form.password,
      database: form.database,
      ssl: form.ssl,
    }),
    [form],
  );

  async function go(next: SetupStep) {
    setError(null);
    const state = await api.saveSetup({ step: next, projectId: project?.id });
    setStep(state.step);
    await refresh();
  }

  async function test() {
    setBusy(true);
    setError(null);
    setTestResult(null);
    try {
      await api.testConnection(connection);
      setTestResult("Connection succeeded. Keynaut can read this replica.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed");
    } finally {
      setBusy(false);
    }
  }

  async function connect() {
    setBusy(true);
    setError(null);
    try {
      const result = await api.setupConnect({
        name: form.name,
        projectId: project?.id ?? setup?.projectId ?? undefined,
        ...connection,
      });
      setProject(result.project);
      setStep("scan");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save connection");
    } finally {
      setBusy(false);
    }
  }

  async function startScan() {
    if (!project) return;
    setBusy(true);
    setError(null);
    try {
      const job = await api.scan(project.id);
      setScan(job);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start scan");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!project || (step !== "scan" && step !== "done")) return;
    const active = scan?.status === "pending" || scan?.status === "running";
    const timer = setInterval(() => {
      api
        .getProject(project.id)
        .then((next) => {
          setProject(next);
          setScan(next.latestScan);
        })
        .catch(() => undefined);
      if (scan?.status === "completed") {
        api.tables(project.id).then(setTables).catch(() => undefined);
      }
    }, active ? 1500 : 4000);
    return () => clearInterval(timer);
  }, [project, scan?.status, step]);

  useEffect(() => {
    if (step !== "approvers") return;
    api.users().then(setUsers).catch(() => undefined);
    if (user && approverEmails.length === 0) setApproverEmails([user.email]);
  }, [step, user, approverEmails.length]);

  async function saveApproversAndFinish() {
    if (!project) return;
    setBusy(true);
    setError(null);
    try {
      const items: Array<{ kind: ApproverKind; value: string }> = approverEmails.map((email) => ({
        kind: "email",
        value: email,
      }));
      const extra = extraEmail.trim();
      if (extra) {
        items.push({
          kind: extra.includes("@") ? "email" : extra.includes(".") ? "domain" : "group",
          value: extra,
        });
      }
      await api.saveApprovers(project.id, items);
      await api.saveSetup({ step: "done", projectId: project.id, completed: true });
      setStep("done");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save approvers");
    } finally {
      setBusy(false);
    }
  }

  const piiColumns = tables.flatMap((table) =>
    table.columns.filter((column) => column.classification !== "none"),
  );

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Guided install</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">Set up Keynaut</h1>
      <p className="mt-2 text-sm text-body">
        Signed in as {user?.name} ({user?.email}). You can leave and resume — progress is saved.
      </p>

      <ol className="my-6 flex flex-wrap gap-2 text-xs">
        {STEPS.map((item, index) => (
          <li
            key={item.id}
            className={[
              "rounded-full px-3 py-1",
              item.id === step ? "bg-ink text-white" : "bg-white text-mute",
            ].join(" ")}
          >
            {index + 1}. {item.label}
          </li>
        ))}
      </ol>

      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}

      {step === "welcome" && (
        <Card>
          <CardHeader>
            <CardTitle>What Keynaut does</CardTitle>
            <CardDescription>Self-hosted. Postgres read replica only. One replica per project.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-body">
            <p>Keynaut sits in front of a Postgres read replica. It never writes to your source database.</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Scan and classify PII columns (names, emails, phones, addresses, DOB, accounts, Canadian SINs).</li>
              <li>Mask those columns by default.</li>
              <li>Issue just-in-time unmask grants, capped at 24 hours, then auto-revoke.</li>
              <li>Write every request, approval, view, and export to an audit log with your real SSO identity.</li>
              <li>Export a JSON, CSV, or PDF evidence pack.</li>
            </ul>
            <Button onClick={() => void go("connect")}>Get started</Button>
          </CardContent>
        </Card>
      )}

      {step === "connect" && (
        <Card>
          <CardHeader>
            <CardTitle>Connect a Postgres read replica</CardTitle>
            <CardDescription>
              Use a read-only role. Credentials are encrypted at rest with AES-256-GCM.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="name">Project name</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="host">Host</Label>
              <Input
                id="host"
                value={form.host}
                onChange={(event) => setForm({ ...form, host: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="port">Port</Label>
              <Input
                id="port"
                value={form.port}
                onChange={(event) => setForm({ ...form, port: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="database">Database</Label>
              <Input
                id="database"
                value={form.database}
                onChange={(event) => setForm({ ...form, database: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="user">User</Label>
              <Input
                id="user"
                value={form.user}
                onChange={(event) => setForm({ ...form, user: event.target.value })}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.ssl}
                onChange={(event) => setForm({ ...form, ssl: event.target.checked })}
              />
              Require SSL
            </label>
            {testResult && <p className="md:col-span-2 text-sm text-green-700">{testResult}</p>}
            <div className="md:col-span-2 flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void test()} disabled={busy}>
                {busy ? "Testing…" : "Test connection"}
              </Button>
              <Button type="button" onClick={() => void connect()} disabled={busy}>
                Save and continue
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "scan" && project && (
        <Card>
          <CardHeader>
            <CardTitle>Initial scan</CardTitle>
            <CardDescription>Runs in the background with retries. Sensitive samples are not stored.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-muted p-4 text-sm">
              Status: <strong>{scan?.status ?? project.latestScan?.status ?? "not started"}</strong>
              {(scan ?? project.latestScan)?.tableCount != null &&
                ` · ${(scan ?? project.latestScan)?.tableCount} tables`}
              {(scan ?? project.latestScan)?.piiColumnCount != null &&
                ` · ${(scan ?? project.latestScan)?.piiColumnCount} PII columns`}
              {(scan ?? project.latestScan)?.error && (
                <p className="mt-2 text-destructive">{(scan ?? project.latestScan)?.error}</p>
              )}
            </div>
            {piiColumns.length > 0 && (
              <ul className="text-sm text-body">
                {piiColumns.slice(0, 12).map((column) => (
                  <li key={column.id}>
                    {column.columnName} — {column.classification}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void startScan()} disabled={busy}>
                {busy ? "Queuing…" : "Run scan"}
              </Button>
              <Button
                variant="outline"
                disabled={(scan ?? project.latestScan)?.status !== "completed"}
                onClick={() => void go("approvers")}
              >
                Continue
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "approvers" && (
        <Card>
          <CardHeader>
            <CardTitle>Who can approve unmask requests?</CardTitle>
            <CardDescription>Choose SSO users. You can also type an extra email.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {users.map((item) => (
              <label key={item.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={approverEmails.includes(item.email)}
                  onChange={(event) => {
                    setApproverEmails((current) =>
                      event.target.checked
                        ? [...current, item.email]
                        : current.filter((email) => email !== item.email),
                    );
                  }}
                />
                {item.name} ({item.email})
              </label>
            ))}
            <div className="space-y-2">
              <Label htmlFor="extra">Additional approver email or group</Label>
              <Input
                id="extra"
                value={extraEmail}
                onChange={(event) => setExtraEmail(event.target.value)}
                placeholder="security@company.com"
              />
            </div>
            <Button onClick={() => void saveApproversAndFinish()} disabled={busy}>
              {busy ? "Saving…" : "Finish setup"}
            </Button>
          </CardContent>
        </Card>
      )}

      {step === "done" && (
        <Card>
          <CardHeader>
            <CardTitle>You are ready</CardTitle>
            <CardDescription>
              Keynaut will mask classified columns by default. Unmask grants expire in 24 hours or less.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-body">
              Next: open the dashboard, inspect masked data, request an unmask, approve it, then export the evidence
              pack.
            </p>
            <Button asChild>
              <Link href={project ? `/projects/${project.id}` : "/"}>Go to dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
