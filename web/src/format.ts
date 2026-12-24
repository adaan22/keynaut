export const SOURCES = [
  { key: "sap", label: "SAP", snapshot: "sap_snapshot" },
  { key: "postgres", label: "Postgres", snapshot: "pg_snapshot" },
  { key: "bigquery", label: "BigQuery", snapshot: "bq_snapshot" },
] as const;

export function duration(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export function percent(value: number | null | undefined): string {
  if (value == null) return "—";
  // Never round a broken pipeline up to 100%.
  return `${value === 100 ? "100" : (Math.floor(value * 100) / 100).toFixed(2)}%`;
}

export const time = (value: string) => new Date(value).toLocaleString();
