import { FileCode, Lock } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, type Overview, type Page } from "../api";
import DiffTable, { type Filters } from "../components/DiffTable";
import KpiStrip from "../components/KpiStrip";
import LineageDrawer from "../components/LineageDrawer";
import RulesModal from "../components/RulesModal";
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
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <img src="/keynaut-mark-light.png" alt="" className="h-8 w-8 object-contain" />
        <div>
          <h1 className="text-lg font-bold">Keynaut</h1>
          <p className="text-xs text-mute">{overview ? `${overview.pipeline.name} · last run ${time(overview.run.completed_at)}` : "Cross-system reconciliation"}</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {overview && (
            <span className="btn pointer-events-none" title="What the worker is allowed to send here">
              <Lock size={13} /> {overview.pipeline.privacy_mode}
            </span>
          )}
          {pipelines.length > 1 && (
            <select aria-label="Pipeline" className="field" value={pipelineId} onChange={(e) => setPipelineId(e.target.value)}>
              {pipelines.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
          <button className="btn" disabled={!pipelineId} onClick={() => setShowRules(true)}><FileCode size={13} /> Rules</button>
        </div>
      </header>

      {error && <div role="alert" className="card border-coral p-3 text-coral">{error}</div>}
      {breaches.length > 0 && (
        <div role="alert" className="card border-coral p-3 text-coral">
          PIPELINE_LAG_BREACH: {breaches.join(", ")} stalled. New row-level alerts after its watermark are paused.
        </div>
      )}

      {overview ? (
        <>
          <KpiStrip overview={overview} />
          <TopologyGraph overview={overview} />
          <DiffTable data={page} filters={filters} onFilters={setFilters} onSelect={setSelected} />
        </>
      ) : (
        !error && <div className="card p-10 text-center text-mute">Waiting for the first worker run…</div>
      )}

      {selected && <LineageDrawer id={selected} version={version} onClose={() => setSelected(null)} onChanged={refresh} />}
      {showRules && <RulesModal pipelineId={pipelineId} onClose={() => setShowRules(false)} />}
    </div>
  );
}
