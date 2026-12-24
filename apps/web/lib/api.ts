import type {
  AppliedMaskRule,
  Approver,
  ApproverKind,
  AuditEvent,
  Classification,
  ClassifierMatchKind,
  Comparison,
  ComparisonDefinition,
  ComparisonResult,
  Issue,
  Run,
  Schedule,
  SourceTable,
  ConnectorType,
  DataSource,
  CustomClassifier,
  EvidencePack,
  MaskedTableData,
  MaskRule,
  Page,
  PolicyEffect,
  PolicyRule,
  PolicyScopeKind,
  PolicySubjectKind,
  Project,
  QueryResult,
  ScanJob,
  ScannedColumn,
  ScannedTable,
  SetupState,
  SetupStep,
  SsoProviderInfo,
  UnmaskRequest,
  User,
} from "@superbase/shared";

// Deployed behind one domain (Vercel services), the API is same-origin, so the default is a
// relative path. Local dev runs the API on its own port. Set NEXT_PUBLIC_API_URL to override.
const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === "production" ? "" : "http://localhost:3001");

export type PolicyRuleDraft = {
  subjectKind: PolicySubjectKind;
  subjectValue: string;
  scopeKind: PolicyScopeKind;
  scopeValue: string;
  effect: PolicyEffect;
  maskRule: AppliedMaskRule | null;
  priority: number;
};

export type ClassifierDraft = {
  matchKind: ClassifierMatchKind;
  pattern: string;
  classification: Classification;
  confidence: number;
};

export function apiUrl(path: string): string {
  return `${API_URL}${path}`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const error = new Error(body?.error ?? `Request failed (${response.status})`);
    (error as Error & { status: number }).status = response.status;
    throw error;
  }
  return body as T;
}

export type AuditQuery = {
  actor?: string;
  table?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
};

function auditQuery(query: AuditQuery = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

export const api = {
  connectors: () => request<ConnectorType[]>("/api/connectors"),
  sources: () => request<DataSource[]>("/api/sources"),
  createSource: (body: { name: string; type: string; config: Record<string, string> }) =>
    request<DataSource>("/api/sources", { method: "POST", body: JSON.stringify(body) }),
  deleteSource: (id: string) => request<{ ok: true }>(`/api/sources/${id}`, { method: "DELETE", body: "{}" }),
  comparisons: () => request<Comparison[]>("/api/comparisons"),
  createComparison: (
    body: ComparisonDefinition & Schedule & { name: string; sourceId: string; targetId: string },
  ) =>
    request<Comparison>("/api/comparisons", { method: "POST", body: JSON.stringify(body) }),
  browseSource: (id: string) => request<{ tables: string[] }>(`/api/sources/${id}/tables`),
  describeTable: (id: string, table: string) =>
    request<SourceTable>(`/api/sources/${id}/columns?table=${encodeURIComponent(table)}`),
  selectTables: (id: string, tables: string[]) =>
    request<DataSource>(`/api/sources/${id}/tables`, { method: "PUT", body: JSON.stringify({ tables }) }),
  updateSchedule: (id: string, body: Schedule) =>
    request<Comparison>(`/api/comparisons/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteComparison: (id: string) =>
    request<{ ok: true }>(`/api/comparisons/${id}`, { method: "DELETE", body: "{}" }),
  comparisonHistory: (id: string) =>
    request<{ runs: Run[]; issues: Issue[] }>(`/api/comparisons/${id}/history`),
  acknowledgeIssue: (id: string, issueId: string) =>
    request<{ ok: true }>(`/api/comparisons/${id}/issues/${issueId}/acknowledge`, { method: "POST", body: "{}" }),
  runComparison: (id: string, full = false) =>
    request<ComparisonResult>(`/api/comparisons/${id}/run`, { method: "POST", body: JSON.stringify({ full }) }),
  providers: () => request<{ providers: SsoProviderInfo[]; webUrl: string }>("/api/auth/providers"),
  me: () => request<User>("/api/auth/me"),
  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST", body: "{}" }),
  loginDev: (input: { email: string; name: string }) =>
    request<User>("/api/auth/sso/dev", { method: "POST", body: JSON.stringify(input) }),
  setup: () => request<SetupState>("/api/setup"),
  saveSetup: (input: { step?: SetupStep; projectId?: string; completed?: boolean }) =>
    request<SetupState>("/api/setup", { method: "PATCH", body: JSON.stringify(input) }),
  setupConnect: (input: {
    name: string;
    description?: string;
    projectId?: string;
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    ssl?: boolean;
  }) =>
    request<{ project: Project; setup: SetupState }>("/api/setup/connect", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  testConnection: (input: {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    ssl?: boolean;
  }) => request<{ ok: true }>("/api/connections/test", { method: "POST", body: JSON.stringify(input) }),
  users: () => request<User[]>("/api/users"),
  approvers: (projectId: string) => request<Approver[]>(`/api/projects/${projectId}/approvers`),
  saveApprovers: (projectId: string, items: Array<{ kind: ApproverKind; value: string }>) =>
    request<Approver[]>(`/api/projects/${projectId}/approvers`, {
      method: "PUT",
      body: JSON.stringify({ items }),
    }),
  device: (userCode: string) =>
    request<{ userCode: string; status: string }>(`/api/auth/device/${encodeURIComponent(userCode)}`),
  approveDevice: (userCode: string) =>
    request<{ ok: boolean }>(`/api/auth/device/${encodeURIComponent(userCode)}/approve`, {
      method: "POST",
      body: "{}",
    }),
  listProjects: () => request<Project[]>("/api/projects"),
  createProject: (input: { name: string; description?: string }) =>
    request<Project>("/api/projects", { method: "POST", body: JSON.stringify(input) }),
  getProject: (id: string) => request<Project>(`/api/projects/${id}`),
  connect: (
    id: string,
    input: {
      host: string;
      port: number;
      user: string;
      password: string;
      database: string;
      ssl?: boolean;
    },
  ) => request(`/api/projects/${id}/connect`, { method: "POST", body: JSON.stringify(input) }),
  scan: (id: string) => request<ScanJob>(`/api/projects/${id}/scan`, { method: "POST", body: "{}" }),
  scanJob: (projectId: string, jobId: string) =>
    request<ScanJob>(`/api/projects/${projectId}/scans/${jobId}`),
  tables: (id: string) => request<ScannedTable[]>(`/api/projects/${id}/tables`),
  updateMask: (projectId: string, columnId: string, maskRule: MaskRule) =>
    request<ScannedColumn>(`/api/projects/${projectId}/columns/${columnId}`, {
      method: "PATCH",
      body: JSON.stringify({ maskRule }),
    }),
  masked: (projectId: string, tableId: string) =>
    request<MaskedTableData>(`/api/projects/${projectId}/tables/${tableId}/masked`),
  createRequest: (
    projectId: string,
    input: { tableId: string; columnIds: string[]; duration: string; reason: string },
  ) =>
    request<UnmaskRequest>(`/api/projects/${projectId}/requests`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  listRequests: (projectId: string) => request<UnmaskRequest[]>(`/api/projects/${projectId}/requests`),
  decide: (requestId: string, decision: "approve" | "deny") =>
    request<UnmaskRequest>(`/api/requests/${requestId}/approve`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    }),
  audit: (projectId: string, query: AuditQuery = {}) =>
    request<Page<AuditEvent>>(`/api/projects/${projectId}/audit${auditQuery(query)}`),
  evidence: (projectId: string) => request<EvidencePack>(`/api/projects/${projectId}/evidence`),
  query: (projectId: string, sql: string) =>
    request<QueryResult>(`/api/projects/${projectId}/query`, {
      method: "POST",
      body: JSON.stringify({ sql }),
    }),
  policyRules: (projectId: string) =>
    request<PolicyRule[]>(`/api/projects/${projectId}/policy/rules`),
  savePolicyRules: (projectId: string, items: PolicyRuleDraft[]) =>
    request<PolicyRule[]>(`/api/projects/${projectId}/policy/rules`, {
      method: "PUT",
      body: JSON.stringify({ items }),
    }),
  classifiers: (projectId: string) =>
    request<CustomClassifier[]>(`/api/projects/${projectId}/policy/classifiers`),
  saveClassifiers: (projectId: string, items: ClassifierDraft[]) =>
    request<CustomClassifier[]>(`/api/projects/${projectId}/policy/classifiers`, {
      method: "PUT",
      body: JSON.stringify({ items }),
    }),
  async downloadEvidence(projectId: string, format: "json" | "csv" | "pdf") {
    const response = await fetch(`${API_URL}/api/projects/${projectId}/evidence?format=${format}`, {
      credentials: "include",
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || `Export failed (${response.status})`);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `superbase-evidence-${projectId}.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
  },
};
