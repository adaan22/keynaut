import { Background, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { Database, Server, Warehouse } from "lucide-react";
import type { Overview } from "../api";
import { duration, percent, SOURCES } from "../format";

type SourceData = { label: string; lag: number | null; breach: boolean; icon: typeof Server };

function SourceNode({ data }: NodeProps<Node<SourceData>>) {
  const Icon = data.icon;
  return (
    <div className={`w-44 border border-t-2 bg-white p-3 text-ink ${data.breach ? "border-coral" : "border-rule border-t-ink"}`}>
      <Handle type="target" position={Position.Left} id="left" />
      <Handle type="target" position={Position.Bottom} id="under" />
      <div className="flex items-center gap-2 title text-lg">
        <Icon size={16} /> {data.label}
      </div>
      <div className={`mt-1 font-mono text-xs ${data.breach ? "text-crimson" : "text-mute"}`}>
        lag {duration(data.lag)}
      </div>
      <Handle type="source" position={Position.Right} id="right" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
    </div>
  );
}

const nodeTypes = { source: SourceNode };
const LAYOUT = { sap: { x: 0, y: 0 }, postgres: { x: 340, y: 0 }, bigquery: { x: 680, y: 0 } };
const ICONS = { sap: Server, postgres: Database, bigquery: Warehouse };
const LINKS = [
  { id: "sap-postgres", source: "sap", target: "postgres", sourceHandle: "right", targetHandle: "left" },
  { id: "postgres-bigquery", source: "postgres", target: "bigquery", sourceHandle: "right", targetHandle: "left" },
  { id: "sap-bigquery", source: "sap", target: "bigquery", sourceHandle: "bottom", targetHandle: "under" },
];

export default function TopologyGraph({ overview }: { overview: Overview }) {
  const nodes: Node<SourceData>[] = SOURCES.map(({ key, label }) => ({
    id: key,
    type: "source",
    position: LAYOUT[key],
    data: { label, icon: ICONS[key], lag: overview.watermarks[key].lag_seconds, breach: overview.watermarks[key].breach },
  }));
  const edges: Edge[] = LINKS.map((link) => {
    const rate = overview.edge_match_rates[link.id];
    const color = rate == null ? "#a9b1c0" : rate === 100 ? "#2f3845" : "#e0525d";
    return {
      ...link,
      type: "smoothstep",
      pathOptions: link.id === "sap-bigquery" ? { offset: 35 } : undefined,
      animated: rate !== 100,
      label: percent(rate),
      style: { stroke: color, strokeWidth: 2 },
      labelStyle: { fill: rate === 100 ? "#2f3845" : "#a32e37", fontFamily: "var(--font-mono)", fontWeight: 600 },
      labelBgStyle: { fill: "#ffffff" },
    };
  });
  return (
    <div className="sheet h-56">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        style={{ background: "transparent" }}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        nodesConnectable={false}
        zoomOnScroll={false}
        preventScrolling={false}
      >
        <Background color="#c9d0dc" bgColor="transparent" />
      </ReactFlow>
    </div>
  );
}
