export const CLASSIFICATIONS = [
  "email",
  "name",
  "account_number",
  "sin",
  "phone",
  "address",
  "date_of_birth",
  "none",
] as const;

export type Classification = (typeof CLASSIFICATIONS)[number];

export const REQUEST_STATUSES = [
  "pending",
  "approved",
  "denied",
  "expired",
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const SCAN_STATUSES = ["pending", "running", "completed", "failed"] as const;
export type ScanStatus = (typeof SCAN_STATUSES)[number];

export const MASK_RULES = [
  "inherit",
  "partial",
  "hash",
  "token",
  "email",
  "name",
  "last4",
  "phone",
  "address",
  "dob",
  "redact",
  "none",
] as const;
export type MaskRule = (typeof MASK_RULES)[number];
export type AppliedMaskRule = Exclude<MaskRule, "inherit" | "partial">;

export const SSO_PROVIDERS = ["google", "okta", "azure", "dev"] as const;
export type SsoProvider = (typeof SSO_PROVIDERS)[number];

export const APPROVER_KINDS = ["email", "group", "domain"] as const;
export type ApproverKind = (typeof APPROVER_KINDS)[number];

export const POLICY_SUBJECT_KINDS = ["email", "group", "domain", "everyone", "service"] as const;
export type PolicySubjectKind = (typeof POLICY_SUBJECT_KINDS)[number];

export const POLICY_SCOPE_KINDS = ["classification", "table", "column"] as const;
export type PolicyScopeKind = (typeof POLICY_SCOPE_KINDS)[number];

/**
 * mask: apply `maskRule` for matching subjects.
 * allow_unmask: matching subjects see clear values without a JIT grant.
 * deny: matching subjects always get a full redact and cannot be unmasked.
 */
export const POLICY_EFFECTS = ["mask", "allow_unmask", "deny"] as const;
export type PolicyEffect = (typeof POLICY_EFFECTS)[number];

export const CLASSIFIER_MATCH_KINDS = ["column_name", "value"] as const;
export type ClassifierMatchKind = (typeof CLASSIFIER_MATCH_KINDS)[number];

export type PolicyRule = {
  id: string;
  projectId: string;
  subjectKind: PolicySubjectKind;
  subjectValue: string;
  scopeKind: PolicyScopeKind;
  /** classification name, `schema.table`, or `schema.table.column`. */
  scopeValue: string;
  effect: PolicyEffect;
  maskRule: AppliedMaskRule | null;
  priority: number;
  createdBy: string;
  createdAt: string;
};

export type CustomClassifier = {
  id: string;
  projectId: string;
  matchKind: ClassifierMatchKind;
  pattern: string;
  classification: Classification;
  confidence: number;
  createdAt: string;
};

export const SETUP_STEPS = ["welcome", "connect", "scan", "approvers", "done"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

export type User = {
  id: string;
  email: string;
  name: string;
  subject: string;
  provider: SsoProvider | "service";
  orgDomain: string | null;
  groups: string[];
  kind: "user" | "service";
};

export type Approver = {
  id: string;
  projectId: string;
  kind: ApproverKind;
  value: string;
  createdAt: string;
};

export type SetupState = {
  step: SetupStep;
  completed: boolean;
  projectId: string | null;
  updatedAt: string;
};

export type SsoProviderInfo = {
  id: SsoProvider;
  label: string;
  enabled: boolean;
};

export type ScanSummary = {
  tablesScanned: number;
  piiColumns: number;
  byClassification: Partial<Record<Classification, number>>;
};

/** Hard cap for a single JIT unmask grant. */
export const MAX_UNMASK_MINUTES = 24 * 60;

export type ScanJob = {
  id: string;
  projectId: string;
  status: ScanStatus;
  attempts: number;
  maxAttempts: number;
  error: string | null;
  tableCount: number | null;
  piiColumnCount: number | null;
  summary: ScanSummary | null;
  startedAt: string | null;
  finishedAt: string | null;
  nextAttemptAt: string | null;
  createdBy: string;
  createdAt: string;
};

export type Page<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};

export type Project = {
  id: string;
  name: string;
  description: string | null;
  createdBy: string;
  createdAt: string;
  connected: boolean;
  lastScannedAt: string | null;
  latestScan: ScanJob | null;
};

export type ConnectionPublic = {
  id: string;
  projectId: string;
  kind: "postgres";
  host: string;
  port: number;
  databaseName: string;
  username: string;
  ssl: boolean;
  createdAt: string;
};

export type ScannedColumn = {
  id: string;
  tableId: string;
  columnName: string;
  dataType: string;
  classification: Classification;
  confidence: number;
  /** Stored override. `inherit` means use the classification default. */
  maskRule: MaskRule;
};

export type ScannedTable = {
  id: string;
  projectId: string;
  schemaName: string;
  tableName: string;
  rowCount: number | null;
  scannedAt: string;
  columns: ScannedColumn[];
};

export type UnmaskRequest = {
  id: string;
  projectId: string;
  tableId: string;
  tableName: string;
  columnIds: string[];
  columns: string[];
  durationMinutes: number;
  reason: string;
  status: RequestStatus;
  requestedBy: string;
  requestedByName: string | null;
  approvedBy: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
};

export type AuditEvent = {
  id: string;
  projectId: string;
  actor: string;
  actorName: string | null;
  actorEmail: string | null;
  userId: string | null;
  action: string;
  resource: string;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type MaskedTableData = {
  tableId: string;
  schemaName: string;
  tableName: string;
  columns: Array<{
    id: string;
    name: string;
    classification: Classification;
    maskRule: MaskRule;
    appliedRule: AppliedMaskRule;
    unmasked: boolean;
    masked: boolean;
    unmaskedUntil: string | null;
  }>;
  rows: Array<Record<string, unknown>>;
  grantExpiresAt: string | null;
};

export type QueryResultColumn = {
  name: string;
  /** `schema.table.column` the value comes from, null for expressions and aggregates. */
  origin: string | null;
  appliedRule: AppliedMaskRule;
  masked: boolean;
  unmasked: boolean;
  /** True when the column was fully redacted by policy or because its origin is unknown. */
  redacted: boolean;
};

export type QueryResult = {
  columns: QueryResultColumn[];
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  /** Row cap hit, more rows exist. */
  truncated: boolean;
  durationMs: number;
};

export type EvidencePack = {
  generatedAt: string;
  project: Project;
  policy: {
    defaultMask: true;
    jitRequired: true;
    supportedClassifications: Classification[];
    maskingRules: Record<string, string>;
  };
  inventory: ScannedTable[];
  accessLog: AuditEvent[];
  /** Approval history (pending, approved, denied, expired). */
  approvalHistory: UnmaskRequest[];
  requests: UnmaskRequest[];
};

export const MASKING_RULES: Record<Exclude<Classification, "none">, string> = {
  email: "Keep first character, redact local part, keep original domain (a***@domain.tld)",
  name: "Keep first character, redact the rest (J***)",
  account_number: "Show last 4 digits only",
  sin: "Show last 4 digits only",
  phone: "Show last 4 digits only (***-***-1234)",
  address: "Redact the street; keep the trailing locality token",
  date_of_birth: "Show the year only (****-**-YYYY)",
};

export const MASK_RULE_LABELS: Record<MaskRule, string> = {
  inherit: "Inherit from classification",
  partial: "Partial (classification default)",
  hash: "Hash (SHA-256 prefix)",
  token: "Token (deterministic tok_…)",
  email: "Email (a***@domain)",
  name: "Name (J***)",
  last4: "Last 4 digits",
  phone: "Phone (***-***-1234)",
  address: "Address (street redacted)",
  dob: "Date of birth (year only)",
  redact: "Full redact",
  none: "Do not mask",
};

export function defaultMaskRule(classification: Classification): AppliedMaskRule {
  switch (classification) {
    case "email":
      return "email";
    case "name":
      return "name";
    case "account_number":
    case "sin":
      return "last4";
    case "phone":
      return "phone";
    case "address":
      return "address";
    case "date_of_birth":
      return "dob";
    default:
      return "none";
  }
}

export function effectiveMaskRule(
  classification: Classification,
  override: string | null | undefined,
): AppliedMaskRule {
  if (!override || override === "inherit" || override === "partial") {
    return defaultMaskRule(classification);
  }
  if ((MASK_RULES as readonly string[]).includes(override) && override !== "inherit" && override !== "partial") {
    return override as AppliedMaskRule;
  }
  return defaultMaskRule(classification);
}

export function parseDurationToMinutes(input: string | number): number {
  if (typeof input === "number" && Number.isFinite(input)) {
    return Math.max(1, Math.round(input));
  }
  const raw = String(input).trim().toLowerCase();
  const match = raw.match(/^(\d+(?:\.\d+)?)(m|min|mins|h|hr|hrs|d|day|days)?$/);
  if (!match) {
    throw new Error(`Invalid duration: ${input}`);
  }
  const value = Number(match[1]);
  const unit = match[2] ?? "m";
  if (unit.startsWith("h")) return Math.max(1, Math.round(value * 60));
  if (unit.startsWith("d")) return Math.max(1, Math.round(value * 60 * 24));
  return Math.max(1, Math.round(value));
}

export function assertUnmaskDuration(minutes: number): number {
  if (!Number.isFinite(minutes) || minutes < 1) {
    throw new Error("Duration must be at least 1 minute");
  }
  if (minutes > MAX_UNMASK_MINUTES) {
    throw new Error(`Unmask duration cannot exceed 24 hours (got ${minutes} minutes)`);
  }
  return minutes;
}

/** A form field for a connector. `name` matches the Data Validation Tool's flag, with underscores. */
export type ConnectorField = {
  name: string;
  label: string;
  input: "text" | "number" | "password" | "textarea" | "select";
  options?: string[];
  required: boolean;
  placeholder?: string;
};

export type ConnectorType = {
  type: string;
  label: string;
  /** False means the form exists but nobody has run it against a real server yet. */
  tested: boolean;
  note?: string;
  fields: ConnectorField[];
};

export type DataSource = { id: string; name: string; type: string; createdAt: string   /** The tables picked for comparing, with their columns as they were when picked. */
  tables: SourceTable[];
};

export type ComparisonDefinition = {
  sourceRef: { table?: string; query?: string };
  targetRef: { table?: string; query?: string };
  /** The optional step between source and target, for finding which hop broke. */
  middleId?: string | null;
  middleRef?: { table?: string; query?: string } | null;
  keys: string[];
  fields: string[];
};

export type Schedule = {
  /** Null means run by hand only. */
  intervalMinutes: number | null;
  /** How long a mismatch must survive before it counts as confirmed. */
  graceMinutes: number;
  /** A "last updated" column. With one, most runs read only what changed. */
  changeColumn: string | null;
  /** How often to compare everything anyway, which also catches deletes. */
  fullEveryHours: number;
};

export type Comparison = ComparisonDefinition &
  Schedule & {
    id: string;
    name: string;
    sourceId: string;
    targetId: string;
    createdAt: string;
    openIssues: number;
    pendingIssues: number;
    lastRunAt: string | null;
    lastError: string | null;
  };

export type MismatchKind = "missing_in_target" | "missing_in_source" | "different";

export type IssueStatus = "pending" | "open" | "healed" | "resolved";

export type Issue = {
  id: string;
  key: Record<string, string>;
  kind: MismatchKind;
  hop: number | null;
  fields: string[];
  status: IssueStatus;
  acknowledged: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
};

export type Run = {
  id: string;
  trigger: "manual" | "schedule";
  mode: "full" | "changes";
  rowsRead: number | null;
  startedAt: string;
  sourceRows: number | null;
  targetRows: number | null;
  counts: Record<MismatchKind, number> | null;
  error: string | null;
};

export type ComparisonResult = {
  sourceRows: number;
  targetRows: number;
  comparedFields: string[];
  mode: "full" | "changes";
  rowsRead: number;
  counts: Record<MismatchKind, number>;
  mismatches: Array<{
    key: Record<string, string>;
    kind: MismatchKind;
    hop: number | null;
    fields: Array<{ name: string; source: string | null; target: string | null }>;
  }>;
  truncated: boolean;
};

export type SourceTable = {
  /** schema.table */
  table: string;
  columns: Array<{ name: string; type: string; time: boolean }>;
  primaryKey: string[];
};
