"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Project } from "@superbase/shared";
import { PageHeader } from "@/components/layout/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

function scanLabel(project: Project): string {
  if (!project.lastScannedAt) return "Not scanned";
  return `Scanned ${new Date(project.lastScannedAt).toLocaleString()}`;
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    api
      .listProjects()
      .then(setProjects)
      .catch((err: Error) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <>
      <PageHeader
        title="Projects"
        description="Each project is one Postgres read replica. Your rows stay in your database. Keynaut keeps the classifications, grants and audit log."
        actions={
          <Button asChild>
            <Link href="/projects/new">Connect a database</Link>
          </Button>
        }
      />

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertTitle>Could not load projects</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="space-y-px">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : projects.length === 0 ? (
        <div className="border-2 border-dashed border-ink p-10">
          <h2 className="app-title text-3xl">No projects yet</h2>
          <p className="mt-3 max-w-md text-sm text-body">
            Connect a Postgres read replica. Keynaut scans the schema, masks what looks sensitive, and
            draws each table on the left.
          </p>
          <Button asChild className="mt-6">
            <Link href="/projects/new">Create the first project</Link>
          </Button>
        </div>
      ) : (
        <ul className="border-t-2 border-ink">
          {projects.map((project) => (
            <li key={project.id} className="border-b border-rule">
              <Link
                href={`/projects/${project.id}`}
                className="group grid gap-x-8 gap-y-1 px-1 py-5 transition-colors hover:bg-brand-soft/25 md:grid-cols-[minmax(0,1fr)_auto] md:items-baseline"
              >
                <span className="min-w-0">
                  <span className="app-title block text-4xl leading-none group-hover:text-brand">
                    {project.name}
                  </span>
                  <span className="mt-2 block max-w-xl text-sm text-body">
                    {project.description || "No description"}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-2 md:justify-end">
                  <Badge variant={project.connected ? "default" : "outline"}>
                    {project.connected ? "Connected" : "Not connected"}
                  </Badge>
                  {project.latestScan && (
                    <Badge variant={project.latestScan.status === "failed" ? "destructive" : "secondary"}>
                      scan {project.latestScan.status}
                    </Badge>
                  )}
                  <span className="app-mono basis-full text-xs text-mute md:basis-auto">
                    {scanLabel(project)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
