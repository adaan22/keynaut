"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { api } from "@/lib/api";

/** Start at the first thing left to do: connect, then compare. */
export default function StartPage() {
  const router = useRouter();
  useEffect(() => {
    api
      .sources()
      .then((sources) => router.replace(sources.some((s) => s.tables.length) ? "/compare" : "/connections"))
      .catch(() => undefined); // signed out: the auth guard sends them to sign in
  }, [router]);
  return <p className="text-sm text-body">Loading…</p>;
}
