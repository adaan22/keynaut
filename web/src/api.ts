export type Source = "sap" | "postgres" | "bigquery";
export type Snapshot = Record<string, string | null> | null;

export interface Overview {
  pipeline: { id: string; name: string; privacy_mode: string };
  run: { id: string; completed_at: string };
  total_evaluated: number;
  matched_count: number;
  quarantined_count: number;
  confirmed_mismatch_count: number;
  match_rate: number | null;
  mttd_seconds: number | null;
  max_lag_seconds: number | null;
  watermarks: Record<Source, { watermark: string | null; lag_seconds: number | null; breach: boolean }>;
  edge_match_rates: Record<string, number | null>;
  tags: Record<string, number>;
}

export interface Mismatch {
  id: string;
  primary_key: string;
  status: string;
  severity: string;
  root_cause_tag: string;
  divergent_fields: string[];
  first_seen_at: string;
  strike_count: number;
  sap_snapshot: Snapshot;
  pg_snapshot: Snapshot;
  bq_snapshot: Snapshot;
  acknowledged_by: string | null;
  replay_triggered_at: string | null;
  history?: { at: string; actor: string; action: string; detail: string | null }[];
}

export interface Page {
  items: Mismatch[];
  total: number;
  page: number;
  page_size: number;
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/v1${path}`, body === undefined ? undefined : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(typeof error?.detail === "string" ? error.detail : `Request failed (${response.status})`);
  }
  return response.json();
}

export const api = {
  pipelines: () => request<{ id: string; name: string }[]>("/pipelines"),
  overview: (id: string) => request<Overview>(`/pipelines/${encodeURIComponent(id)}/overview`),
  mismatches: (id: string, params: Record<string, string>) =>
    request<Page>(`/pipelines/${encodeURIComponent(id)}/mismatches?${new URLSearchParams(params)}`),
  mismatch: (id: string) => request<Mismatch>(`/mismatches/${id}`),
  acknowledge: (id: string, actor: string) => request<Mismatch>(`/mismatches/${id}/acknowledge`, { actor }),
  replay: (id: string, actor: string, source_of_truth: Source) =>
    request<Mismatch>(`/mismatches/${id}/replay`, { actor, source_of_truth }),
  rules: (id: string) => request<{ yaml_config: string }>(`/pipelines/${encodeURIComponent(id)}/rules`),
};
