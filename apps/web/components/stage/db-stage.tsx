"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type StageTable = {
  id: string;
  name: string;
  rows: number;
  /** The table holds at least one column classified as sensitive. */
  masked: boolean;
};

type DbStageProps = {
  /** Tables of the open project. Null while loading, or when no project is open. */
  tables: StageTable[] | null;
  hasProject: boolean;
};

/** Vertical room one disc needs, tag included. Fewer fit as the panel gets shorter. */
const MIN_SLOT = 56;
const MIN_CAPACITY = 3;
const MAX_CAPACITY = 14;
const DEFAULT_CAPACITY = 7;
const BASE_SLOT = 118;
const MAX_DOTS_PER_DISC = 72;
const BASE_THICKNESS = 11;
const ELLIPSE_RATIO = 0.34;
const TAG_FONT = '600 10px "Spline Sans Mono", ui-monospace, monospace';
const TAG_HEIGHT = 15;
const TAG_MAX_CHARS = 22;
const TAG_ORBIT = 1.28;

const COLORS = {
  faceTop: "#4b596c",
  faceEdge: "#8d9bb0",
  side: "#1b222c",
  masked: "#ff6b78",
  maskedRim: "rgba(255,255,255,0.35)",
  clear: "#c9d0dc",
  tagFill: "#ffffff",
  tagText: "#12162b",
} as const;

/** Shown before there is real data. Unnamed on purpose: it is a sketch, not a schema. */
const GHOST: StageTable[] = [
  { id: "ghost-a", name: "", rows: 220, masked: true },
  { id: "ghost-b", name: "", rows: 96, masked: false },
  { id: "ghost-c", name: "", rows: 150, masked: true },
];

type Dot = { theta: number; speed: number; orbit: number; lift: number; size: number };
type Tag = { theta: number; speed: number };
type Disc = { table: StageTable; label: string; dots: Dot[]; tag: Tag };
type PlacedDot = { x: number; y: number; depth: number; size: number };
type Layout = {
  cx: number;
  slot: number;
  originY: number;
  rx: number;
  ry: number;
  thickness: number;
  sizeScale: number;
};

/** Rows that one dot stands for once a table has more rows than the dot cap. */
export function rowsPerDot(rows: number): number {
  return Math.max(1, Math.ceil(rows / MAX_DOTS_PER_DISC));
}

function seedFrom(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `public.customers` reads as `customers`. Other schemas keep their prefix. */
function labelFor(name: string): string {
  const short = name.startsWith("public.") ? name.slice("public.".length) : name;
  return short.length > TAG_MAX_CHARS ? `${short.slice(0, TAG_MAX_CHARS - 1)}…` : short;
}

/** With more tables than fit, keep the ones that matter most: sensitive first, then largest. */
function pickTables(tables: StageTable[], capacity: number): StageTable[] {
  if (tables.length <= capacity) return tables;
  return [...tables]
    .sort((a, b) => Number(b.masked) - Number(a.masked) || b.rows - a.rows)
    .slice(0, capacity);
}

function capacityFor(height: number): number {
  const fit = Math.floor(height / MIN_SLOT);
  return Math.min(MAX_CAPACITY, Math.max(MIN_CAPACITY, fit));
}

function buildDisc(table: StageTable): Disc {
  const random = mulberry32(seedFrom(table.id));
  const count = Math.ceil(table.rows / rowsPerDot(table.rows));
  const dots = Array.from(
    { length: count },
    (_, index): Dot => ({
      theta: (index / count) * Math.PI * 2 + random() * 0.4,
      speed: 0.12 + random() * 0.38,
      orbit: 1.16 + random() * 0.42,
      lift: (random() - 0.5) * 16,
      size: 1.5 + random() * 1.7,
    }),
  );
  const tag: Tag = { theta: random() * Math.PI * 2, speed: 0.08 + random() * 0.05 };
  return { table, label: labelFor(table.name), dots, tag };
}

/** Discs shrink with their slot, so any number of tables stays inside the panel. */
function layoutFor(width: number, height: number, count: number): Layout {
  const slot = Math.min(height / count, BASE_SLOT);
  const thickness = BASE_THICKNESS * Math.min(1, Math.max(0.5, slot / BASE_SLOT));
  const ryMax = Math.max(6, (slot - thickness) / 2 - 3);
  const rx = Math.min(width * 0.27, 104, ryMax / ELLIPSE_RATIO);
  return {
    cx: width / 2,
    slot,
    originY: (height - slot * count) / 2,
    rx,
    ry: rx * ELLIPSE_RATIO,
    thickness,
    sizeScale: Math.min(1, Math.max(0.55, rx / 104)),
  };
}

function drawDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  thickness: number,
) {
  ctx.fillStyle = COLORS.side;
  ctx.beginPath();
  ctx.ellipse(cx, cy + thickness, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - rx, cy, rx * 2, thickness);

  ctx.fillStyle = COLORS.faceTop;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.faceEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawDots(ctx: CanvasRenderingContext2D, dots: PlacedDot[], masked: boolean) {
  for (const dot of dots) {
    const radius = dot.size * (0.8 + 0.2 * dot.depth);
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = masked ? COLORS.masked : COLORS.clear;
    ctx.fill();
    if (masked) {
      ctx.strokeStyle = COLORS.maskedRim;
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
  }
}

/** A table-name label that floats around its disc, partly hidden when it swings behind. */
function drawTag(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  isFront: boolean,
  width: number,
) {
  ctx.font = TAG_FONT;
  const tagWidth = Math.ceil(ctx.measureText(label).width) + 12;
  const left = Math.max(3, Math.min(x - tagWidth / 2, width - tagWidth - 3));
  ctx.globalAlpha = isFront ? 1 : 0.5;
  ctx.fillStyle = COLORS.tagFill;
  ctx.fillRect(left, y - TAG_HEIGHT / 2, tagWidth, TAG_HEIGHT);
  ctx.fillStyle = COLORS.tagText;
  ctx.textBaseline = "middle";
  ctx.fillText(label, left + 6, y + 0.5);
  ctx.globalAlpha = 1;
}

function paint(
  ctx: CanvasRenderingContext2D,
  discs: Disc[],
  width: number,
  height: number,
  time: number,
) {
  ctx.clearRect(0, 0, width, height);
  if (discs.length === 0) return;

  const layout = layoutFor(width, height, discs.length);
  const { cx, slot, originY, rx, ry, thickness, sizeScale } = layout;

  discs.forEach((disc, index) => {
    const cy = originY + slot * (index + 0.5);
    const placed: PlacedDot[] = disc.dots.map((dot) => {
      const angle = dot.theta + time * dot.speed;
      return {
        x: cx + Math.cos(angle) * rx * dot.orbit,
        y: cy + Math.sin(angle) * ry * dot.orbit + dot.lift * 0.3 * sizeScale - 4,
        depth: Math.sin(angle),
        size: dot.size * sizeScale,
      };
    });

    const tagAngle = disc.tag.theta + time * disc.tag.speed;
    const tagX = cx + Math.cos(tagAngle) * rx * TAG_ORBIT;
    const tagY = cy + Math.sin(tagAngle) * ry * TAG_ORBIT - 4;
    const isTagFront = Math.sin(tagAngle) >= 0;
    const hasTag = disc.label.length > 0;

    // Anything behind the disc is painted first so the disc covers it.
    drawDots(
      ctx,
      placed.filter((dot) => dot.depth < 0),
      disc.table.masked,
    );
    if (hasTag && !isTagFront) drawTag(ctx, disc.label, tagX, tagY, false, width);
    drawDisc(ctx, cx, cy, rx, ry, thickness);
    drawDots(
      ctx,
      placed.filter((dot) => dot.depth >= 0),
      disc.table.masked,
    );
    if (hasTag && isTagFront) drawTag(ctx, disc.label, tagX, tagY, true, width);
  });
}

function hintFor(hasProject: boolean, tables: StageTable[] | null): string {
  if (!hasProject) return "Open a project and its tables appear here, one dot for each row.";
  if (tables === null) return "Loading tables.";
  return "No scan yet. Scan the schema and each table lands here.";
}

export function DbStage({ tables, hasProject }: DbStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [capacity, setCapacity] = useState(DEFAULT_CAPACITY);
  const isGhost = !hasProject || tables === null || tables.length === 0;
  const shown = useMemo(
    () => (isGhost ? GHOST : pickTables(tables ?? [], capacity)),
    [isGhost, tables, capacity],
  );
  const hidden = isGhost ? 0 : Math.max(0, (tables?.length ?? 0) - shown.length);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const discs = shown.map(buildDisc);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const next = capacityFor(height);
      setCapacity((current) => (current === next ? current : next));
      paint(ctx, discs, width, height, 0);
    };
    const tick = (now: number) => {
      paint(ctx, discs, width, height, now / 1000);
      frame = requestAnimationFrame(tick);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (!reduceMotion) frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [shown]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-[200px] flex-1">
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />
      </div>

      {isGhost ? (
        <p className="mt-3 text-xs leading-relaxed text-white/75">{hintFor(hasProject, tables)}</p>
      ) : (
        // Fixed height so the list never changes how many discs fit above it.
        <ul
          aria-label="Tables in this database"
          tabIndex={0}
          className="mt-3 h-24 space-y-1.5 overflow-y-auto pr-1 text-xs"
        >
          {shown.map((table) => {
            const perDot = rowsPerDot(table.rows);
            return (
              <li key={table.id} className="flex items-baseline gap-2">
                <span
                  aria-hidden
                  className={cn(
                    "inline-block h-2.5 w-2.5 shrink-0 translate-y-px rounded-full",
                    table.masked ? "bg-[#ff6b78] ring-1 ring-white/35" : "bg-brand-soft",
                  )}
                />
                <span className="sr-only">{table.masked ? "masked" : "clear"}</span>
                <span className="app-mono truncate">{table.name}</span>
                <span className="ml-auto shrink-0 tabular-nums text-white/70">
                  {table.rows.toLocaleString()} rows{perDot > 1 ? `, 1 dot = ${perDot}` : ""}
                </span>
              </li>
            );
          })}
          {hidden > 0 && (
            <li className="text-white/70">
              and {hidden} more {hidden === 1 ? "table" : "tables"}, smaller or without sensitive columns
            </li>
          )}
        </ul>
      )}

      <dl className="mt-3 flex gap-5 text-xs text-white/85">
        <div className="flex items-center gap-2">
          <dt aria-hidden className="h-2.5 w-2.5 rounded-full bg-[#ff6b78] ring-1 ring-white/35" />
          <dd>masked</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt aria-hidden className="h-2.5 w-2.5 rounded-full bg-brand-soft" />
          <dd>no sensitive columns</dd>
        </div>
      </dl>
    </div>
  );
}
