import { Activity, AlertTriangle, Clock, Hourglass, Timer } from "lucide-react";
import type { Overview } from "../api";
import { duration, percent } from "../format";

export default function KpiStrip({ overview }: { overview: Overview }) {
  const breach = Object.values(overview.watermarks).some((w) => w.breach);
  const cards = [
    { label: "Match rate", value: percent(overview.match_rate), note: `${overview.matched_count.toLocaleString()} of ${overview.total_evaluated.toLocaleString()} keys`, icon: Activity, tone: "text-ink" },
    { label: "Confirmed drift", value: overview.confirmed_mismatch_count.toLocaleString(), note: "past their grace period", icon: AlertTriangle, tone: overview.confirmed_mismatch_count ? "text-crimson" : "text-ink" },
    { label: "In quarantine", value: overview.quarantined_count.toLocaleString(), note: "waiting, not alerted", icon: Hourglass, tone: "text-ink" },
    { label: "Mean time to detect", value: duration(overview.mttd_seconds), note: "change to confirmation", icon: Timer, tone: "text-ink" },
    { label: "Max watermark lag", value: duration(overview.max_lag_seconds), note: breach ? "SLA breached" : "within SLA", icon: Clock, tone: breach ? "text-crimson" : "text-ink" },
  ];
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-6 xl:grid-cols-5">
      {cards.map(({ label, value, note, icon: Icon, tone }) => (
        <div key={label} className="sheet p-4">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-mute">
            {label}
            <Icon size={14} />
          </div>
          <div className={`title mt-3 text-3xl leading-none whitespace-nowrap ${tone}`}>{value}</div>
          <div className="mt-2 font-mono text-[0.7rem] text-mute">{note}</div>
        </div>
      ))}
    </div>
  );
}
