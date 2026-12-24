"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  KeyRound,
  LogOut,
  ScrollText,
  SlidersHorizontal,
  Table2,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { DbStage, type StageTable } from "@/components/stage/db-stage";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { displayUser, useAuth } from "@/lib/auth";

const GLOBAL_NAV = [
  { href: "/", label: "Projects" },
  { href: "/projects/new", label: "New project" },
  { href: "/connections", label: "Connections" },
  { href: "/compare", label: "Compare" },
  { href: "/setup", label: "Setup" },
] as const;

const MINIMAL = ["/login", "/setup", "/device"];
/** Public pages that bring their own header, footer and background. */
const BARE = ["/welcome"];
const PROJECT_PATH =
  /^\/projects\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i;

type ProjectNavItem = { href: string; label: string; icon: LucideIcon; inventory?: boolean };

function projectNav(id: string): ProjectNavItem[] {
  return [
    { href: `/projects/${id}`, label: "Inventory", icon: Table2, inventory: true },
    { href: `/projects/${id}/query`, label: "Query", icon: Terminal },
    { href: `/projects/${id}/policy`, label: "Policy", icon: SlidersHorizontal },
    { href: `/projects/${id}/request`, label: "Request unmask", icon: KeyRound },
    { href: `/projects/${id}/requests`, label: "Approvals", icon: ClipboardCheck },
    { href: `/projects/${id}/audit`, label: "Audit", icon: ScrollText },
  ];
}

function isActive(pathname: string, item: ProjectNavItem): boolean {
  if (item.inventory) return pathname === item.href || pathname.startsWith(`${item.href}/tables/`);
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function isGlobalActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function useStageTables(projectId: string | null, pathname: string): StageTable[] | null {
  const [tables, setTables] = useState<StageTable[] | null>(null);

  useEffect(() => {
    if (!projectId) {
      setTables(null);
      return;
    }
    let cancelled = false;
    api
      .tables(projectId)
      .then((rows) => {
        if (cancelled) return;
        setTables(
          rows.map((table) => ({
            id: table.id,
            name: `${table.schemaName}.${table.tableName}`,
            rows: table.rowCount ?? 0,
            masked: table.columns.some((column) => column.classification !== "none"),
          })),
        );
      })
      .catch(() => {
        if (!cancelled) setTables(null);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, pathname]);

  return tables;
}

function Brand({ href, onStage = false }: { href: string; onStage?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2.5">
      <Image
        src={onStage ? "/keynaut-mark-light.png" : "/keynaut-mark.png"}
        alt=""
        width={36}
        height={36}
        priority
        className="h-9 w-9"
      />
      <span className="app-title text-2xl leading-none">Keynaut</span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const projectId = PROJECT_PATH.exec(pathname)?.[1] ?? null;
  const stageTables = useStageTables(projectId, pathname);

  if (BARE.some((path) => pathname.startsWith(path))) {
    return <>{children}</>;
  }

  if (MINIMAL.some((path) => pathname.startsWith(path))) {
    return (
      <div className="app-theme min-h-screen">
        <header className="flex items-center justify-between px-6 py-5">
          <Brand href={user ? "/" : "/login"} />
          {user && (
            <span className="app-mono text-xs text-mute">
              {user.name} · {user.email}
            </span>
          )}
        </header>
        <main className="mx-auto max-w-5xl px-6 pb-16">{children}</main>
      </div>
    );
  }

  const items = projectId ? projectNav(projectId) : [];

  return (
    <div className="app-theme min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--stage-w)] flex-col overflow-y-auto bg-brand text-white lg:flex">
        <div className="px-7 pt-7">
          <Brand href="/" onStage />
        </div>

        <nav aria-label="Workspace" className="mt-5 flex flex-wrap gap-x-5 gap-y-2 px-7 text-sm">
          {GLOBAL_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={
                isGlobalActive(pathname, item.href)
                  ? "font-bold underline decoration-hl decoration-2 underline-offset-[6px]"
                  : "text-white/75 hover:text-white"
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {items.length > 0 && (
          <nav aria-label="Project" className="mt-6 px-4">
            <ul>
              {items.map((item) => {
                const active = isActive(pathname, item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={[
                        "flex items-center gap-3 px-3 py-1.5 text-sm font-medium transition-colors",
                        active ? "bg-white text-brand" : "text-white/85 hover:bg-white/10",
                      ].join(" ")}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        <div className="mt-5 flex min-h-[240px] flex-1 flex-col px-7">
          <DbStage tables={stageTables} hasProject={Boolean(projectId)} />
        </div>

        <div className="mt-5 border-t border-white/25 px-7 py-5">
          <div className="text-sm font-semibold">{loading ? "…" : displayUser(user)}</div>
          <div className="app-mono mt-0.5 truncate text-xs text-white/70">{user?.email}</div>
          <Button
            variant="outline"
            size="sm"
            className="mt-3 w-full border-white bg-transparent text-white hover:bg-white hover:text-brand"
            onClick={() => void logout()}
          >
            <LogOut className="mr-2 h-3.5 w-3.5" />
            Log out
          </Button>
        </div>
      </aside>

      <div className="lg:pl-[var(--stage-w)]">
        <header className="border-b-2 border-ink bg-white px-5 py-3 lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <Brand href="/" />
            <span className="app-mono max-w-[50%] truncate text-xs text-mute">{user?.email}</span>
          </div>
          <nav aria-label="Navigation" className="mt-3 flex gap-5 overflow-x-auto pb-1 text-sm">
            {GLOBAL_NAV.map((item) => (
              <Link key={item.href} href={item.href} className="shrink-0 font-medium">
                {item.label}
              </Link>
            ))}
            {items.map((item) => (
              <Link key={item.href} href={item.href} className="shrink-0 text-body">
                {item.label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-[110rem] px-6 py-10 lg:px-12 lg:py-14 2xl:px-20">
          {user?.provider === "dev" && (
            <div role="note" className="hl mb-6 block px-4 py-2.5 text-sm font-semibold">
              You are signed in with local development sign-in. It does not verify who you are, so approvals
              made this way are not trustworthy evidence. Set up SSO before relying on them.
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 border-b-2 border-ink pb-6">
      {eyebrow && <p className="app-mono mb-3 text-xs text-mute">{eyebrow}</p>}
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="app-title text-5xl leading-[0.95] text-ink md:text-6xl">{title}</h1>
          {description && <p className="mt-4 max-w-2xl text-sm leading-relaxed text-body">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}
