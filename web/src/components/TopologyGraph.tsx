import { Background, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { Database, Server, Warehouse } from "lucide-react";
import type { Overview } from "../api";
import { duration, percent, SOURCES } from "../format";

type SourceData = { label: string; lag: number | null; breach: boolean; icon: typeof Server };

function SourceNode({ data }: NodeProps<Node<SourceData>>) {
  const Icon = data.icon;
  return (
    <div className={`w-44 rounded-lg border bg-card p-3 ${data.breach ? "border-coral" : "border-line"}`}>
      <Handle type="target" position={Position.Left} id="left" />
      <Handle type="target" position={Position.Bottom} id="under" />
      <div className="flex items-center gap-2 font-semibold">
        <Icon size={16} /> {data.label}
      </div>
      <div className={`mt-1 font-mono text-xs ${data.breach ? "text-coral" : "text-mute"}`}>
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
    const color = rate == null ? "#8a95a8" : rate === 100 ? "#3ecf8e" : "#e0525d";
    return {
      ...link,
      type: "smoothstep",
      pathOptions: link.id === "sap-bigquery" ? { offset: 35 } : undefined,
      animated: rate !== 100,
      label: percent(rate),
      style: { stroke: color, strokeWidth: 2 },
      labelStyle: { fill: color, fontFamily: "var(--font-mono)", fontWeight: 600 },
      labelBgStyle: { fill: "#131a26" },
    };
  });
  return (
    <div className="card h-64">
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
        <Background color="#232d3f" bgColor="transparent" />
      </ReactFlow>
    </div>
  );
}
