"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { SetupState, User } from "@superbase/shared";
import { api } from "./api";

type AuthContextValue = {
  user: User | null;
  setup: SetupState | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const PUBLIC_PATHS = ["/login", "/device", "/welcome"];

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const [user, setUser] = useState<User | null>(null);
  const [setup, setSetup] = useState<SetupState | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    try {
      const me = await api.me();
      setUser(me);
      try {
        setSetup(await api.setup());
      } catch {
        setSetup(null);
      }
    } catch (error) {
      setUser(null);
      setSetup(null);
      const status = (error as Error & { status?: number }).status;
      if (status === 401 && !PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
        const returnTo = pathname + (search.toString() ? `?${search.toString()}` : "");
        router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (loading || !user || !setup) return;
    const exempt = ["/setup", "/device", "/welcome", "/connections", "/compare"].some((path) => pathname.startsWith(path));
    if (!setup.completed && !exempt) {
      router.replace("/setup");
    }
  }, [loading, user, setup, pathname, router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      setup,
      loading,
      refresh,
      logout: async () => {
        await api.logout();
        setUser(null);
        setSetup(null);
        router.replace("/login");
      },
    }),
    [user, setup, loading, router],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return value;
}

export function displayUser(user: User | null): string {
  if (!user) return "Signed out";
  return user.name ? `${user.name}` : user.email;
}
