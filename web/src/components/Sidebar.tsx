import { FileCode, GitCompare, LayoutGrid, Lock, Workflow } from "lucide-react";
import { useEffect, useState } from "react";
import type { Overview } from "../api";
import SystemStage from "./SystemStage";

const SECTIONS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "flow", label: "Pipeline flow", icon: Workflow },
  { id: "mismatches", label: "Mismatches", icon: GitCompare },
];

export default function Sidebar({ overview, onRules }: { overview: Overview | null; onRules: () => void }) {
  const [active, setActive] = useState("overview");
  const ready = overview !== null;
  // Highlight the section currently being read.
  useEffect(() => {
    if (!ready) return;
    const onScroll = () => {
      const atEnd = window.innerHeight + window.scrollY >= document.body.scrollHeight - 4;
      const passed = SECTIONS.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < window.innerHeight / 3);
      setActive((atEnd ? SECTIONS.at(-1) : passed.at(-1))?.id ?? SECTIONS[0].id);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [ready]);
  const item = "flex w-full cursor-pointer items-center gap-3 px-3 py-1.5 text-sm font-medium transition-colors";
  return (
    <aside className="flex flex-col bg-brand text-white lg:fixed lg:inset-y-0 lg:left-0 lg:w-[clamp(19rem,21vw,30rem)] lg:overflow-y-auto">
      <div className="flex items-center gap-2.5 px-7 pt-6 lg:pt-7">
        <img src="/keynaut-mark-light.png" alt="" className="h-9 w-9" />
        <span className="title text-2xl leading-none">Keynaut</span>
      </div>

      <nav aria-label="Sections" className="mt-5 px-4 pb-4 lg:pb-0">
        <ul className="flex flex-wrap lg:block">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <a href={`#${id}`} aria-current={active === id ? "true" : undefined}
                className={`${item} ${active === id ? "bg-white text-brand" : "text-white/85 hover:bg-white/10"}`}>
                <Icon className="h-4 w-4" />
                {label}
              </a>
            </li>
          ))}
          <li>
            <button onClick={onRules} disabled={!overview} className={`${item} text-white/85 hover:bg-white/10 disabled:opacity-40`}>
              <FileCode className="h-4 w-4" />
              Rules
            </button>
          </li>
        </ul>
      </nav>

      <div className="mt-5 hidden min-h-[280px] flex-1 flex-col px-7 lg:flex">
        <SystemStage drifting={overview?.confirmed_mismatch_count ?? 0} />
      </div>

      {overview && (
        <div className="mt-5 hidden border-t border-white/25 px-7 py-5 lg:block">
          <div className="text-sm font-semibold">{overview.pipeline.name}</div>
          <div className="mt-1 flex items-center gap-2 font-mono text-xs text-white/70" title="What the worker is allowed to send here">
            <Lock className="h-3 w-3" /> {overview.pipeline.privacy_mode}
          </div>
        </div>
      )}
    </aside>
  );
}
