import { Check, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, type Mismatch, type Source } from "../api";
import { SOURCES, time } from "../format";
import Value from "./Value";

export default function LineageDrawer({ id, version, onClose, onChanged }: {
  id: string;
  version: number;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [item, setItem] = useState<Mismatch | null>(null);
  const [actor, setActor] = useState(() => localStorage.getItem("keynaut.actor") ?? "");
  const [truth, setTruth] = useState<Source>("sap");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => api.mismatch(id).then(setItem).catch((e) => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load, version]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function act(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    localStorage.setItem("keynaut.actor", actor.trim());
    try {
      await action();
      setConfirming(false);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
    setBusy(false);
  }

  const fields = item
    ? [...new Set(SOURCES.flatMap((s) => Object.keys(item[s.snapshot] ?? {})))]
    : [];

  return (
    <div className="fixed inset-0 z-20 flex justify-end bg-ink/50" onClick={onClose}>
      <aside role="dialog" aria-label="Record lineage" className="h-full w-full max-w-2xl overflow-y-auto border-l-2 border-ink bg-paper p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b-2 border-ink pb-4">
          <div>
            <h2 className="title text-4xl leading-none break-all">{item?.primary_key ?? "Loading…"}</h2>
            {item && <p className="mt-3 font-mono text-xs text-mute">{item.root_cause_tag} · {item.severity} · {item.status} · {item.strike_count} checks</p>}
          </div>
          <button className="btn" aria-label="Close" onClick={onClose}><X size={14} /></button>
        </div>

        {item && (
          <>
            <table className="sheet mt-5 w-full text-left font-mono text-xs">
              <thead className="border-b-2 border-ink text-mute">
                <tr><th className="px-3 py-2">field</th>{SOURCES.map((s) => <th key={s.key} className="px-2">{s.label}</th>)}</tr>
              </thead>
              <tbody>
                {fields.map((field) => (
                  <tr key={field} className="border-b border-rule last:border-0">
                    <td className="px-3 py-2.5 text-mute">{field}</td>
                    {SOURCES.map((s) => {
                      const snapshot = item[s.snapshot];
                      const value = !snapshot ? undefined : snapshot[field] ?? null;
                      return (
                        <td key={s.key} className="px-2 break-all">
                          <Value value={field === "updated_at" && value ? time(value) : value} differs={item.divergent_fields.includes(field)} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>

            <h3 className="title mt-8 text-2xl">History of this key</h3>
            <ol className="mt-2 space-y-2 border-l-2 border-ink pl-4 text-xs">
              {item.history?.map((event, i) => (
                <li key={i}>
                  <span className="font-semibold">{event.action}</span> by {event.actor}
                  <span className="text-mute"> · {time(event.at)}{event.detail ? ` · ${event.detail}` : ""}</span>
                </li>
              ))}
            </ol>

            <div className="mt-6 space-y-3 border-t-2 border-ink pt-5">
              <div className="flex flex-wrap gap-2">
                <input className="field" placeholder="Your name" aria-label="Your name" value={actor} onChange={(e) => setActor(e.target.value)} />
                <button className="btn" disabled={busy || !actor.trim()} onClick={() => act(() => api.acknowledge(item.id, actor.trim()))}>
                  <Check size={13} /> Acknowledge
                </button>
                <button className="btn btn-primary" disabled={busy || !actor.trim() || item.status !== "CONFIRMED_MISMATCH"} onClick={() => setConfirming(true)}>
                  <RefreshCw size={13} /> Re-sync
                </button>
              </div>
              {confirming && (
                <div className="sheet p-4 text-xs">
                  <p>Send a re-sync request for <span className="font-mono break-all">{item.primary_key}</span> to your webhook. Keynaut does not write to your databases.</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="text-mute">Source of truth</label>
                    <select className="field" value={truth} onChange={(e) => setTruth(e.target.value as Source)}>
                      {SOURCES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                    <button className="btn btn-primary" disabled={busy} onClick={() => act(() => api.replay(item.id, actor.trim(), truth))}>Send request</button>
                    <button className="btn" onClick={() => setConfirming(false)}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
        {error && <p role="alert" className="mt-3 text-xs font-semibold text-crimson">{error}</p>}
      </aside>
    </div>
  );
}
