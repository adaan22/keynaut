import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { Mismatch, Page } from "../api";
import { SOURCES, time } from "../format";

export interface Filters {
  status: string;
  tag: string;
  severity: string;
  search: string;
  page: number;
}

const STATUSES = ["CONFIRMED_MISMATCH", "RESOLVED_LATE_ARRIVAL", "RESOLVED"];
const TAGS = [
  "CDC_DROP_TO_WAREHOUSE", "ERP_TO_APP_SYNC_MISSING", "UNBILLED_ORDER_DROP_TO_ERP", "REVOCATION_DESYNC",
  "VALUE_PRECISION_DRIFT", "STATUS_DRIFT", "FIELD_DRIFT", "DUPLICATE_KEY",
];

function Values({ item, source }: { item: Mismatch; source: (typeof SOURCES)[number] }) {
  const snapshot = item[source.snapshot];
  if (!snapshot) return <span className="rounded bg-coral/15 px-1.5 py-0.5 text-coral">missing</span>;
  const fields = item.divergent_fields.length ? item.divergent_fields : ["net_amount", "status"];
  return (
    <>
      {fields.map((field) => (
        <div key={field} className={item.divergent_fields.includes(field) ? "text-hl" : ""}>
          <span className="text-mute">{field} </span>
          {snapshot[field] ?? "null"}
        </div>
      ))}
    </>
  );
}

export default function DiffTable({ data, filters, onFilters, onSelect }: {
  data: Page | null;
  filters: Filters;
  onFilters: (next: Filters) => void;
  onSelect: (id: string) => void;
}) {
  const set = (patch: Partial<Filters>) => onFilters({ ...filters, page: 1, ...patch });
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const select = (label: string, key: "status" | "tag" | "severity", options: string[]) => (
    <select aria-label={label} className="field" value={filters[key]} onChange={(e) => set({ [key]: e.target.value })}>
      <option value="">{label}: all</option>
      {options.map((option) => <option key={option}>{option}</option>)}
    </select>
  );

  return (
    <div className="card">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <label className="field flex items-center gap-2">
          <Search size={13} className="text-mute" />
          <input className="bg-transparent outline-none" placeholder="Search key" value={filters.search}
            onChange={(e) => set({ search: e.target.value })} />
        </label>
        {select("Status", "status", STATUSES)}
        {select("Root cause", "tag", TAGS)}
        {select("Severity", "severity", ["CRITICAL", "HIGH", "MEDIUM"])}
        <span className="ml-auto text-xs text-mute">{data?.total ?? 0} records</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-mute">
            <tr>
              {["Key", "Root cause", ...SOURCES.map((s) => s.label), "First seen"].map((heading) => (
                <th key={heading} className="px-3 py-2 font-medium">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data?.items.map((item) => (
              <tr key={item.id} onClick={() => onSelect(item.id)} className="cursor-pointer border-t border-line align-top hover:bg-line/50">
                <td className="px-3 py-2.5">
                  <button className="font-mono font-semibold" title={item.primary_key}>
                    {item.primary_key.length > 16 ? `${item.primary_key.slice(0, 12)}…` : item.primary_key}
                  </button>
                  {item.acknowledged_by && <div className="text-mute">ack: {item.acknowledged_by}</div>}
                  {item.replay_triggered_at && <div className="text-ok">re-sync requested</div>}
                </td>
                <td className="px-3 py-2.5">
                  <div className={`font-semibold ${item.severity === "CRITICAL" ? "text-coral" : ""}`}>{item.root_cause_tag}</div>
                  <div className="text-mute">{item.severity} · {item.status}</div>
                </td>
                {SOURCES.map((source) => (
                  <td key={source.key} className="px-3 py-2.5 font-mono"><Values item={item} source={source} /></td>
                ))}
                <td className="px-3 py-2.5 whitespace-nowrap text-mute">{time(item.first_seen_at)}</td>
              </tr>
            ))}
            {data && data.items.length === 0 && (
              <tr><td colSpan={6} className="border-t border-line px-3 py-10 text-center text-mute">Nothing matches these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-end gap-2 border-t border-line p-2 text-xs text-mute">
        Page {filters.page} of {pages}
        <button className="btn" aria-label="Previous page" disabled={filters.page <= 1} onClick={() => onFilters({ ...filters, page: filters.page - 1 })}><ChevronLeft size={13} /></button>
        <button className="btn" aria-label="Next page" disabled={filters.page >= pages} onClick={() => onFilters({ ...filters, page: filters.page + 1 })}><ChevronRight size={13} /></button>
      </div>
    </div>
  );
}
