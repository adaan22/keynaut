#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { Command } from "commander";

type CliConfig = {
  apiUrl: string;
  token?: string;
  email?: string;
  name?: string;
  projectId?: string;
};

type ScanJob = {
  id: string;
  status: "pending" | "running" | "completed" | "failed";
  attempts: number;
  maxAttempts: number;
  error: string | null;
  tableCount: number | null;
  piiColumnCount: number | null;
};

const CONFIG_PATH = process.env.SUPERBASE_CONFIG ?? join(homedir(), ".superbase", "config.json");
const tty = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
const paint = {
  green: (value: string) => (tty ? `\x1b[32m${value}\x1b[0m` : value),
  red: (value: string) => (tty ? `\x1b[31m${value}\x1b[0m` : value),
  yellow: (value: string) => (tty ? `\x1b[33m${value}\x1b[0m` : value),
  dim: (value: string) => (tty ? `\x1b[2m${value}\x1b[0m` : value),
  bold: (value: string) => (tty ? `\x1b[1m${value}\x1b[0m` : value),
};

function statusColor(status: string): string {
  if (status === "completed" || status === "approved" || status === "ok") return paint.green(status);
  if (status === "failed" || status === "denied") return paint.red(status);
  if (status === "pending" || status === "running") return paint.yellow(status);
  return status;
}

function printTable(headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) =>
    Math.max(header.length, ...rows.map((row) => (row[index] ?? "").length), 0),
  );
  const line = (cells: string[]) => cells.map((cell, index) => cell.padEnd(widths[index] ?? 0)).join("  ");
  console.log(paint.bold(line(headers)));
  console.log(paint.dim(widths.map((width) => "-".repeat(width)).join("  ")));
  for (const row of rows) console.log(line(row));
}

function loadConfig(): CliConfig {
  try {
    return JSON.parse(readFileSync(CONFIG_PATH, "utf8")) as CliConfig;
  } catch {
    return { apiUrl: process.env.SUPERBASE_API_URL ?? "http://localhost:3001" };
  }
}

function saveConfig(next: CliConfig): void {
  mkdirSync(dirname(CONFIG_PATH), { recursive: true });
  writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2));
}

function requireProject(config: CliConfig): string {
  const projectId = process.env.SUPERBASE_PROJECT_ID ?? config.projectId;
  if (!projectId) {
    throw new Error("No project selected. Run `superbase connect postgres --url ...` first.");
  }
  return projectId;
}

async function api<T>(path: string, init: RequestInit = {}, config = loadConfig()): Promise<T> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (config.token) headers.authorization = `Bearer ${config.token}`;

  const response = await fetch(`${config.apiUrl}${path}`, { ...init, headers });
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(body?.error ?? `API ${response.status} ${path}`);
  }
  return body as T;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parsePgUrl(url: string) {
  const parsed = new URL(url);
  if (!parsed.hostname || !parsed.pathname.slice(1)) {
    throw new Error("Connection string must include host and database name");
  }
  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 5432,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: decodeURIComponent(parsed.pathname.slice(1)),
    ssl: parsed.searchParams.get("sslmode") === "require",
  };
}

const program = new Command()
  .name("superbase")
  .description("CLI for SuperBase data access")
  .version("0.3.0");

program
  .command("login")
  .description("Sign in with company SSO (device code) or local development SSO")
  .option("--email <email>", "Local development email (requires --dev)")
  .option("--name <name>", "Display name for local development SSO")
  .option("--dev", "Use local development SSO and issue a short-lived CLI token")
  .option("--api-url <url>", "API base URL")
  .action(async (opts: { email?: string; name?: string; dev?: boolean; apiUrl?: string }) => {
    const config = loadConfig();
    if (opts.apiUrl) config.apiUrl = opts.apiUrl;

    if (opts.dev) {
      let email = opts.email;
      let name = opts.name;
      if (!email || !name) {
        const rl = createInterface({ input, output });
        email = email ?? (await rl.question("Work email: "));
        name = name ?? (await rl.question("Name: "));
        rl.close();
      }
      const result = await api<{
        accessToken: string;
        user: { email: string; name: string };
      }>("/api/auth/cli/dev", { method: "POST", body: JSON.stringify({ email, name }) }, config);
      saveConfig({
        ...config,
        token: result.accessToken,
        email: result.user.email,
        name: result.user.name,
      });
      console.log(paint.green(`Logged in as ${result.user.name} <${result.user.email}>`));
      return;
    }

    const started = await api<{
      deviceCode: string;
      userCode: string;
      verificationUri: string;
      verificationUriComplete: string;
      interval: number;
    }>("/api/auth/device", { method: "POST", body: "{}" }, config);
    console.log(paint.bold("Sign in with SSO to authorize this CLI"));
    console.log(`Open ${paint.green(started.verificationUriComplete)}`);
    console.log(`Or visit ${started.verificationUri} and enter ${paint.bold(started.userCode)}`);

    const startedAt = Date.now();
    while (Date.now() - startedAt < 15 * 60_000) {
      await sleep((started.interval || 3) * 1000);
      const response = await fetch(`${config.apiUrl}/api/auth/device/token`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ deviceCode: started.deviceCode }),
      });
      const body = (await response.json()) as {
        status?: string;
        error?: string;
        accessToken?: string;
        expiresAt?: string;
        user?: { email: string; name: string };
      };
      if (response.status === 202 || body.status === "pending") continue;
      if (!response.ok) throw new Error(body.error ?? "Device login failed");
      if (!body.accessToken || !body.user) throw new Error("SSO login did not return a token");
      saveConfig({
        ...config,
        token: body.accessToken,
        email: body.user.email,
        name: body.user.name,
      });
      console.log(paint.green(`Logged in as ${body.user.name} <${body.user.email}>`));
      return;
    }
    throw new Error("Login timed out. Run `superbase login` again.");
  });

program
  .command("logout")
  .description("Forget the stored CLI token")
  .action(() => {
    const config = loadConfig();
    saveConfig({ apiUrl: config.apiUrl, projectId: config.projectId });
    console.log(paint.green("Logged out"));
  });

program
  .command("status")
  .description("Show API health, identity, project, and latest scan")
  .action(async () => {
    const config = loadConfig();
    const health = await api<{ ok: boolean; service: string }>("/health", {}, config);
    const rows = [
      ["API", health.ok ? paint.green("ok") : paint.red("down"), config.apiUrl],
      ["Actor", config.name ? `${config.name} <${config.email}>` : (config.email ?? "not signed in"), ""],
    ];
    const projectId = process.env.SUPERBASE_PROJECT_ID ?? config.projectId;
    if (projectId) {
      const project = await api<{
        name: string;
        connected: boolean;
        latestScan: ScanJob | null;
      }>(`/api/projects/${projectId}`, {}, config);
      rows.push(["Project", project.name, projectId]);
      rows.push(["Connection", project.connected ? paint.green("connected") : paint.yellow("not connected"), ""]);
      const scan = project.latestScan;
      rows.push([
        "Scan",
        scan ? statusColor(scan.status) : "never",
        scan
          ? `attempt ${scan.attempts}/${scan.maxAttempts}${scan.tableCount != null ? ` · ${scan.tableCount} tables` : ""}${scan.piiColumnCount != null ? ` · ${scan.piiColumnCount} PII` : ""}${scan.error ? ` · ${scan.error}` : ""}`
          : "",
      ]);
    } else {
      rows.push(["Project", paint.dim("none selected"), ""]);
    }
    printTable(["", "Status", "Detail"], rows);
  });

const connect = program.command("connect").description("Connect a source database");

connect
  .command("postgres")
  .requiredOption("--url <connection-string>", "Postgres connection string")
  .option("--project <name>", "Project name", "Default project")
  .option("--project-id <id>", "Existing project id")
  .action(async (opts: { url: string; project: string; projectId?: string }) => {
    const config = loadConfig();
    const details = parsePgUrl(opts.url);
    let projectId = opts.projectId ?? config.projectId;
    if (!projectId) {
      const created = await api<{ id: string }>("/api/projects", {
        method: "POST",
        body: JSON.stringify({ name: opts.project, description: "Created by CLI" }),
      });
      projectId = created.id;
    }
    await api(`/api/projects/${projectId}/connect`, {
      method: "POST",
      body: JSON.stringify(details),
    });
    saveConfig({ ...config, projectId });
    console.log(paint.green(`Connected project ${projectId} to ${details.host}/${details.database}`));
  });

program
  .command("scan")
  .description("Queue a schema scan and wait for it to finish")
  .action(async () => {
    const config = loadConfig();
    const projectId = requireProject(config);
    let job = await api<ScanJob>(`/api/projects/${projectId}/scan`, { method: "POST", body: "{}" });
    console.log(`Queued scan ${job.id} (${statusColor(job.status)})`);
    const started = Date.now();
    while (job.status === "pending" || job.status === "running") {
      if (Date.now() - started > 5 * 60_000) throw new Error("Scan timed out after 5 minutes");
      await sleep(1000);
      job = await api<ScanJob>(`/api/projects/${projectId}/scans/${job.id}`);
      process.stdout.write(
        `\r${statusColor(job.status)}  attempt ${job.attempts}/${job.maxAttempts}   `,
      );
    }
    process.stdout.write("\n");
    if (job.status === "failed") throw new Error(job.error ?? "Scan failed");
    console.log(
      paint.green(
        `Scan complete. Classified ${job.tableCount ?? 0} tables, ${job.piiColumnCount ?? 0} PII columns.`,
      ),
    );
  });

program
  .command("list-tables")
  .description("List scanned tables and classifications")
  .action(async () => {
    const config = loadConfig();
    const projectId = requireProject(config);
    const tables = await api<
      Array<{
        schemaName: string;
        tableName: string;
        columns: Array<{ columnName: string; classification: string; maskRule: string }>;
      }>
    >(`/api/projects/${projectId}/tables`);
    if (!tables.length) {
      console.log("No tables yet. Run `superbase scan`.");
      return;
    }
    const rows = tables.flatMap((table) =>
      table.columns.map((column) => [
        `${table.schemaName}.${table.tableName}`,
        column.columnName,
        column.classification,
        column.maskRule,
      ]),
    );
    printTable(["Table", "Column", "Classification", "Mask"], rows);
  });

program
  .command("request-access")
  .description("Request time-limited unmask access (max 24h)")
  .requiredOption("--table <name>", "Table name")
  .requiredOption("--columns <columns>", "Comma-separated column names")
  .requiredOption("--duration <duration>", "e.g. 2h, 30m, 24h")
  .requiredOption("--reason <reason>", "Ticket or business reason")
  .action(async (opts: { table: string; columns: string; duration: string; reason: string }) => {
    const config = loadConfig();
    const projectId = requireProject(config);
    const tables = await api<
      Array<{ id: string; tableName: string; columns: Array<{ id: string; columnName: string }> }>
    >(`/api/projects/${projectId}/tables`);
    const table = tables.find((item) => item.tableName === opts.table);
    if (!table) throw new Error(`Table not found: ${opts.table}`);
    const wanted = opts.columns.split(",").map((value) => value.trim());
    const columnIds = wanted.map((name) => {
      const column = table.columns.find((item) => item.columnName === name);
      if (!column) throw new Error(`Column not found on ${opts.table}: ${name}`);
      return column.id;
    });
    const created = await api<{ id: string; status: string }>(`/api/projects/${projectId}/requests`, {
      method: "POST",
      body: JSON.stringify({
        tableId: table.id,
        columnIds,
        duration: opts.duration,
        reason: opts.reason,
      }),
    });
    console.log(`Request ${paint.bold(created.id)} ${statusColor(created.status)}`);
  });

program
  .command("list-requests")
  .description("List unmask requests for the current project")
  .action(async () => {
    const config = loadConfig();
    const projectId = requireProject(config);
    const requests = await api<
      Array<{
        id: string;
        tableName: string;
        columns: string[];
        status: string;
        requestedBy: string;
        requestedByName: string | null;
        approvedBy: string | null;
        approvedByName: string | null;
        reason: string;
        expiresAt: string | null;
      }>
    >(`/api/projects/${projectId}/requests`);
    if (!requests.length) {
      console.log("No requests.");
      return;
    }
    printTable(
      ["Id", "Table", "Columns", "Status", "Requester", "Approved by", "Why"],
      requests.map((item) => [
        item.id.slice(0, 8),
        item.tableName,
        item.columns.join(","),
        item.status,
        item.requestedByName || item.requestedBy,
        item.approvedByName || item.approvedBy || "—",
        item.reason,
      ]),
    );
  });

program
  .command("approve-request")
  .description("Approve or deny an unmask request")
  .requiredOption("--id <id>", "Request id")
  .option("--deny", "Deny instead of approve")
  .action(async (opts: { id: string; deny?: boolean }) => {
    const decision = opts.deny ? "deny" : "approve";
    const result = await api<{ id: string; status: string; approvedBy: string | null; approvedByName: string | null }>(
      `/api/requests/${opts.id}/approve`,
      { method: "POST", body: JSON.stringify({ decision }) },
    );
    console.log(
      `${result.id} ${statusColor(result.status)} by ${result.approvedByName || result.approvedBy || "unknown"}`,
    );
  });

program
  .command("audit")
  .description("Print the project audit log")
  .option("--actor <actor>", "Filter by user")
  .option("--table <table>", "Filter by table")
  .option("--page <page>", "Page number", "1")
  .action(async (opts: { actor?: string; table?: string; page: string }) => {
    const config = loadConfig();
    const projectId = requireProject(config);
    const params = new URLSearchParams({ page: opts.page, pageSize: "25" });
    if (opts.actor) params.set("actor", opts.actor);
    if (opts.table) params.set("table", opts.table);
    const page = await api<{
      total: number;
      page: number;
      items: Array<{
        createdAt: string;
        actor: string;
        actorName: string | null;
        action: string;
        resource: string;
        reason?: string;
      }>;
    }>(`/api/projects/${projectId}/audit?${params.toString()}`);
    printTable(
      ["When", "Who", "Action", "Resource", "Why"],
      page.items.map((event) => [
        event.createdAt,
        event.actorName || event.actor,
        event.action,
        event.resource,
        event.reason ?? "",
      ]),
    );
    console.log(paint.dim(`page ${page.page} · ${page.total} events`));
  });

program
  .command("query [sql]")
  .description("Run a read-only SQL query; sensitive columns are masked")
  .option("--file <path>", "Read SQL from a file")
  .option("--json", "Print the raw JSON result")
  .action(async (sqlArg: string | undefined, opts: { file?: string; json?: boolean }) => {
    const config = loadConfig();
    const projectId = requireProject(config);
    const sql = opts.file ? readFileSync(opts.file, "utf8") : sqlArg;
    if (!sql?.trim()) {
      throw new Error("Provide SQL as an argument or with --file");
    }
    const result = await api<{
      columns: Array<{ name: string; appliedRule: string; masked: boolean; unmasked: boolean; redacted: boolean }>;
      rows: Array<Record<string, unknown>>;
      rowCount: number;
      truncated: boolean;
      durationMs: number;
    }>(`/api/projects/${projectId}/query`, {
      method: "POST",
      body: JSON.stringify({ sql }),
    });
    if (opts.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    printTable(
      result.columns.map((column) => column.name),
      result.rows.map((row) =>
        result.columns.map((column) => {
          const value = row[column.name];
          return value === null || value === undefined ? "—" : String(value);
        }),
      ),
    );
    const unmasked = result.columns.filter((column) => column.unmasked).map((column) => column.name);
    console.log(
      paint.dim(
        `${result.rowCount} rows · ${result.durationMs}ms` +
          (result.truncated ? " · truncated" : "") +
          (unmasked.length ? ` · unmasked: ${unmasked.join(", ")}` : ""),
      ),
    );
  });

program
  .command("export-evidence")
  .description("Export an evidence pack")
  .option("--format <format>", "json, csv, or pdf", "json")
  .option("--out <file>", "Write to a file")
  .action(async (opts: { format: string; out?: string }) => {
    const format = opts.format.toLowerCase();
    if (!["json", "csv", "pdf"].includes(format)) throw new Error("format must be json, csv, or pdf");
    const config = loadConfig();
    const projectId = requireProject(config);
    const headers: Record<string, string> = {};
    if (config.token) headers.authorization = `Bearer ${config.token}`;
    const response = await fetch(`${config.apiUrl}/api/projects/${projectId}/evidence?format=${format}`, { headers });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || `Export failed (${response.status})`);
    }
    if (format === "json" && !opts.out) {
      console.log(JSON.stringify(await response.json(), null, 2));
      return;
    }
    const file = opts.out ?? `superbase-evidence-${projectId}.${format}`;
    const bytes = Buffer.from(await response.arrayBuffer());
    writeFileSync(file, bytes);
    console.log(paint.green(`Wrote ${file}`));
  });

program.parseAsync().catch((error: unknown) => {
  console.error(paint.red(error instanceof Error ? error.message : String(error)));
  process.exit(1);
});
