import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api";

export default function RulesModal({ pipelineId, onClose }: { pipelineId: string; onClose: () => void }) {
  const [yaml, setYaml] = useState("Loading…");
  useEffect(() => {
    api.rules(pipelineId).then((r) => setYaml(r.yaml_config)).catch((e) => setYaml(e.message));
  }, [pipelineId]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-6" onClick={onClose}>
      <div role="dialog" aria-label="Pipeline rules" className="card flex max-h-full w-full max-w-3xl flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line p-3">
          <h2 className="font-semibold">Pipeline rules (YAML, read-only)</h2>
          <button className="btn" aria-label="Close" onClick={onClose}><X size={14} /></button>
        </div>
        <pre className="overflow-auto p-4 font-mono text-xs leading-relaxed">{yaml}</pre>
      </div>
    </div>
  );
}
