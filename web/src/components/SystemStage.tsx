import { useEffect, useRef } from "react";

/** The three systems as stacked discs. Slate dots are records; each red dot stands for up to five records in drift. */
const LABELS = ["SAP", "Postgres", "BigQuery"];
const DOTS = 64;
const PER_RED = 5;
const MAX_RED = 20;
const ELLIPSE = 0.34;

type Dot = { theta: number; speed: number; orbit: number; lift: number; size: number; red: boolean };

function buildDots(seed: number, red: number): Dot[] {
  let state = seed;
  const random = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  return Array.from({ length: DOTS }, (_, i) => ({
    theta: (i / DOTS) * Math.PI * 2 + random() * 0.4,
    speed: 0.12 + random() * 0.38,
    orbit: 1.16 + random() * 0.42,
    lift: (random() - 0.5) * 16,
    size: 1.5 + random() * 1.7,
    red: Math.floor(((i + 1) * red) / DOTS) > Math.floor((i * red) / DOTS), // spread evenly
  }));
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export default function SystemStage({ drifting }: { drifting: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const discs = LABELS.map((label, i) => ({ label, dots: buildDots(17 + i * 101, Math.min(Math.ceil(drifting / PER_RED), MAX_RED)) }));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let frame = 0;

    const paint = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      const slot = Math.min(height / discs.length, 118);
      const rx = Math.min(width * 0.27, 104, Math.max(6, (slot - 11) / 2 - 3) / ELLIPSE);
      const ry = rx * ELLIPSE;
      const top = (height - slot * discs.length) / 2;
      discs.forEach((disc, index) => {
        const cx = width / 2;
        const cy = top + slot * (index + 0.5);
        const placed = disc.dots.map((dot) => {
          const angle = dot.theta + time * dot.speed;
          return {
            ...dot,
            x: cx + Math.cos(angle) * rx * dot.orbit,
            y: cy + Math.sin(angle) * ry * dot.orbit + dot.lift * 0.3 - 4,
            depth: Math.sin(angle),
          };
        });
        const draw = (front: boolean) => {
          for (const dot of placed) {
            if ((dot.depth >= 0) !== front) continue;
            ctx.fillStyle = dot.red ? "#ff6b78" : "#c9d0dc";
            ellipse(ctx, dot.x, dot.y, dot.size * (0.8 + 0.2 * dot.depth), dot.size * (0.8 + 0.2 * dot.depth));
          }
        };
        draw(false); // behind the disc, so the disc covers it
        ctx.fillStyle = "#1b222c";
        ellipse(ctx, cx, cy + 11, rx, ry);
        ctx.fillRect(cx - rx, cy, rx * 2, 11);
        ctx.fillStyle = "#4b596c";
        ellipse(ctx, cx, cy, rx, ry);
        ctx.strokeStyle = "#8d9bb0";
        ctx.stroke();
        draw(true);

        ctx.font = '600 10px "Spline Sans Mono Variable", ui-monospace, monospace';
        const tag = ctx.measureText(disc.label).width + 12;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(cx - tag / 2, cy - 8, tag, 15);
        ctx.fillStyle = "#12162b";
        ctx.textBaseline = "middle";
        ctx.fillText(disc.label, cx - tag / 2 + 6, cy);
      });
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint(0);
    };
    const tick = (now: number) => {
      paint(now / 1000);
      frame = requestAnimationFrame(tick);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (!still) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [drifting]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-[240px] flex-1">
        <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" />
      </div>
      <dl className="mt-3 flex gap-5 text-xs text-white/85">
        <div className="flex items-center gap-2">
          <dt aria-hidden className="h-2.5 w-2.5 rounded-full bg-[#ff6b78]" />
          <dd>{drifting.toLocaleString()} in drift{drifting > 0 && `, 1 dot ≤ ${PER_RED}`}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt aria-hidden className="h-2.5 w-2.5 rounded-full bg-brand-soft" />
          <dd>records</dd>
        </div>
      </dl>
    </div>
  );
}
