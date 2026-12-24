"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import type { SsoProviderInfo } from "@superbase/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, apiUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const { user, refresh } = useAuth();
  const [providers, setProviders] = useState<SsoProviderInfo[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const returnTo = search.get("returnTo") || "/";

  useEffect(() => {
    api.providers().then((payload) => setProviders(payload.providers)).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (user) router.replace(returnTo.startsWith("/") ? returnTo : "/");
  }, [user, returnTo, router]);

  async function loginDev(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.loginDev({ email, name });
      await refresh();
      router.replace(returnTo.startsWith("/") ? returnTo : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in");
      setBusy(false);
    }
  }

  const oidc = providers.filter((item) => item.id !== "dev" && item.enabled);
  const local = providers.find((item) => item.id === "dev" && item.enabled);

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-lg flex-col justify-center">
      <div className="mb-8 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Keynaut</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">Sign in with company SSO</h1>
        <p className="mt-2 text-sm text-body">
          Audit events use your real name and email. This install is self-hosted, Postgres-only, one replica,
          24-hour max unmask.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Choose a provider</CardTitle>
          <CardDescription>Buttons appear only for providers configured on this server.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {oidc.length === 0 && !local && (
            <p className="text-sm text-destructive">
              No SSO provider is configured. Set Google, Okta, or Azure env vars, or enable local development SSO.
            </p>
          )}
          {oidc.map((provider) => (
            <Button key={provider.id} className="w-full" asChild>
              <a href={apiUrl(`/api/auth/sso/${provider.id}/start?returnTo=${encodeURIComponent(returnTo)}`)}>
                Continue with {provider.label}
              </a>
            </Button>
          ))}
          {local && (
            <form onSubmit={loginDev} className="space-y-3 rounded-xl border border-dashed border-black/10 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">
                Local development SSO
              </p>
              <p className="text-xs text-body">
                Creates the same user record as Google/Okta/Azure. Disable with <code>SSO_DEV_ENABLED=false</code> in
                production.
              </p>
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" value={name} onChange={(event) => setName(event.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  placeholder="you@company.com"
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" variant="secondary" className="w-full" disabled={busy}>
                {busy ? "Signing in…" : "Continue with local SSO"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
