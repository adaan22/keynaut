"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";

export default function NewProjectPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(formData: FormData) {
    setBusy(true);
    setError(null);
    try {
      const project = await api.createProject({
        name: String(formData.get("name") ?? ""),
        description: String(formData.get("description") ?? "") || undefined,
      });
      await api.connect(project.id, {
        host: String(formData.get("host") ?? ""),
        port: Number(formData.get("port") ?? 5432),
        user: String(formData.get("user") ?? ""),
        password: String(formData.get("password") ?? ""),
        database: String(formData.get("database") ?? ""),
        ssl: formData.get("ssl") === "on",
      });
      router.push(`/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project");
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Onboarding"
        title="Connect a Postgres replica"
        description="Keynaut only needs a read replica. Credentials are encrypted at rest."
      />
      <Card>
        <CardHeader>
          <CardTitle>Project + connection</CardTitle>
          <CardDescription>Create the workspace and verify the replica in one step.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={onSubmit} className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="name">Project name</Label>
              <Input id="name" name="name" required placeholder="Acme Ledger" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" name="description" placeholder="Finance production replica" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="host">Host</Label>
              <Input id="host" name="host" required defaultValue="localhost" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="port">Port</Label>
              <Input id="port" name="port" type="number" defaultValue={5433} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="database">Database</Label>
              <Input id="database" name="database" required defaultValue="production" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="user">User</Label>
              <Input id="user" name="user" required defaultValue="replica" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" required defaultValue="replica" />
            </div>
            <label className="flex items-center gap-2 self-end text-sm">
              <input type="checkbox" name="ssl" className="h-4 w-4" />
              Require SSL
            </label>
            {error && <p className="md:col-span-2 text-sm text-destructive">{error}</p>}
            <div className="md:col-span-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Connecting…" : "Create and connect"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
