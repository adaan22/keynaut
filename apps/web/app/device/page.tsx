"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function DeviceForm() {
  const search = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const [code, setCode] = useState(search.get("code") ?? "");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function approve() {
    setBusy(true);
    setError(null);
    try {
      await api.approveDevice(code);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve device");
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-sm text-body">Sign in to authorize the CLI.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-10">
      <Card>
        <CardHeader>
          <CardTitle>Authorize CLI</CardTitle>
          <CardDescription>
            Approving this code links the CLI to {user.name} ({user.email}).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {done ? (
            <>
              <p className="text-sm text-body">Approved. Return to the terminal — the CLI will finish login.</p>
              <Button onClick={() => router.push("/")}>Back to dashboard</Button>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="code">Device code</Label>
                <Input
                  id="code"
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  placeholder="ABCD-EFGH"
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button onClick={() => void approve()} disabled={busy || code.length < 8}>
                {busy ? "Approving…" : "Approve CLI login"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function DevicePage() {
  return (
    <Suspense>
      <DeviceForm />
    </Suspense>
  );
}
