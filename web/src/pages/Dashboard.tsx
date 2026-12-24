import { useCallback, useEffect, useState } from "react";
import { api, type Overview, type Page } from "../api";
import DiffTable, { type Filters } from "../components/DiffTable";
import KpiStrip from "../components/KpiStrip";
import LineageDrawer from "../components/LineageDrawer";
import RulesModal from "../components/RulesModal";
import Sidebar from "../components/Sidebar";
import TopologyGraph from "../components/TopologyGraph";
import { time } from "../format";

/** Bumps on every ingest (WebSocket), with a slow poll as a fallback. */
function useLiveVersion(): [number, () => void] {
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let socket: WebSocket | undefined;
    let retry: number | undefined;
    let closed = false;
    const connect = () => {
      socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
      socket.onmessage = bump;
      socket.onclose = () => { if (!closed) retry = window.setTimeout(connect, 3000); };
    };
    connect();
    const poll = window.setInterval(bump, 15000);
    return () => { closed = true; socket?.close(); clearTimeout(retry); clearInterval(poll); };
  }, [bump]);
  return [version, bump];
}

export default function Dashboard() {
  const [version, refresh] = useLiveVersion();
  const [pipelineId, setPipelineId] = useState("");
  const [pipelines, setPipelines] = useState<{ id: string; name: string }[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [page, setPage] = useState<Page | null>(null);
  const [filters, setFilters] = useState<Filters>({ status: "CONFIRMED_MISMATCH", tag: "", severity: "", search: "", page: 1 });
  const [selected, setSelected] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.pipelines()
      .then((list) => { setPipelines(list); setPipelineId((current) => current || list[0]?.id || ""); setError(""); })
      .catch((e) => setError(e.message));
  }, [version]);

  useEffect(() => {
    if (!pipelineId) return;
    let stale = false;
    const params = Object.fromEntries(Object.entries(filters).map(([k, v]) => [k, String(v)]).filter(([, v]) => v));
    Promise.all([api.overview(pipelineId), api.mismatches(pipelineId, params)])
      .then(([o, p]) => { if (!stale) { setOverview(o); setPage(p); setError(""); } })
      .catch((e) => { if (!stale) setError(e.message); });
    return () => { stale = true; };
  }, [pipelineId, filters, version]);

  const breaches = overview ? Object.entries(overview.watermarks).filter(([, w]) => w.breach).map(([name]) => name) : [];

  return (
    <div className="min-h-screen">
      <Sidebar overview={overview} onRules={() => setShowRules(true)} />

      <div className="lg:pl-[clamp(19rem,21vw,30rem)]">
        <main className="mx-auto w-full max-w-[110rem] space-y-10 px-6 py-10 lg:px-12 lg:py-14">
          <header id="overview" className="border-b-2 border-ink pb-6">
            <p className="mb-3 font-mono text-xs text-mute">
              {overview ? `Last run ${time(overview.run.completed_at)}` : "Cross-system reconciliation"}
            </p>
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="title text-5xl leading-[0.95] md:text-6xl">Reconciliation</h1>
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-body">
                  SAP, Postgres and BigQuery, compared record by record. Drift is confirmed only after its grace period.
                </p>
              </div>
              {pipelines.length > 1 && (
                <select aria-label="Pipeline" className="field" value={pipelineId} onChange={(e) => setPipelineId(e.target.value)}>
                  {pipelines.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
            </div>
          </header>

          {error && <div role="alert" className="sheet border-t-coral p-4 font-semibold text-crimson">{error}</div>}
          {breaches.length > 0 && (
            <div role="alert" className="hl block px-4 py-2.5 font-semibold">
              PIPELINE_LAG_BREACH: {breaches.join(", ")} stalled. New row-level alerts after its watermark are paused.
            </div>
          )}

          {overview ? (
            <>
              <KpiStrip overview={overview} />
              <section id="flow" aria-labelledby="flow-title">
                <h2 id="flow-title" className="title mb-4 border-b-2 border-ink pb-3 text-4xl leading-none">Pipeline flow</h2>
                <TopologyGraph overview={overview} />
              </section>
              <section id="mismatches" aria-labelledby="mismatches-title">
                <h2 id="mismatches-title" className="title mb-4 border-b-2 border-ink pb-3 text-4xl leading-none">Mismatches</h2>
                <DiffTable data={page} filters={filters} onFilters={setFilters} onSelect={setSelected} />
              </section>
            </>
          ) : (
            !error && <div className="border-2 border-dashed border-ink p-10 text-center text-body">Waiting for the first worker run…</div>
          )}
        </main>
      </div>

      {selected && <LineageDrawer id={selected} version={version} onClose={() => setSelected(null)} onChanged={refresh} />}
      {showRules && <RulesModal pipelineId={pipelineId} onClose={() => setShowRules(false)} />}
    </div>
  );
}
