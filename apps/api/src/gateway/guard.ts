const FORBIDDEN_KEYWORDS = [
  "insert",
  "update",
  "delete",
  "drop",
  "alter",
  "create",
  "truncate",
  "grant",
  "revoke",
  "copy",
  "call",
  "do",
  "execute",
  "vacuum",
  "listen",
  "notify",
  "set",
  "reset",
  "lock",
  "into",
];

const FORBIDDEN_FUNCTIONS = [
  "pg_read_file",
  "pg_read_binary_file",
  "pg_ls_dir",
  "pg_sleep",
  "lo_import",
  "lo_export",
  "dblink",
  "pg_terminate_backend",
  "pg_cancel_backend",
  "set_config",
  "pg_reload_conf",
];

function badRequest(message: string): Error {
  return Object.assign(new Error(message), { statusCode: 400 });
}

/** Remove comments and string/identifier literals so keyword checks cannot be hidden in them. */
export function stripLiterals(sql: string): string {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      const end = sql.indexOf("*/", i + 2);
      if (end === -1) throw badRequest("Unterminated block comment");
      i = end + 2;
      out += " ";
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i += 1;
      while (i < sql.length) {
        if (sql[i] === quote && sql[i + 1] === quote) {
          i += 2;
          continue;
        }
        if (sql[i] === quote) break;
        i += 1;
      }
      if (i >= sql.length) throw badRequest("Unterminated quoted string");
      i += 1;
      out += quote === "'" ? "''" : '""';
      continue;
    }
    if (ch === "$" && /[A-Za-z_$]/.test(next ?? "")) {
      throw badRequest("Dollar-quoted strings are not allowed");
    }
    out += ch;
    i += 1;
  }
  return out;
}

/**
 * Accept exactly one read-only SELECT / WITH statement.
 * Returns the trimmed SQL without a trailing semicolon. Throws a 400 otherwise.
 * Defense in depth only: the gateway also runs in a READ ONLY transaction.
 */
export function assertReadOnlySelect(sql: string): string {
  const trimmed = sql.trim();
  if (!trimmed) throw badRequest("SQL is empty");

  const stripped = stripLiterals(trimmed);
  const withoutTrailing = stripped.replace(/;\s*$/, "");
  if (withoutTrailing.includes(";")) {
    throw badRequest("Only a single statement is allowed");
  }

  const lowered = withoutTrailing.toLowerCase();
  if (!/^\s*\(*\s*(select|with|values|table)\b/.test(lowered)) {
    throw badRequest("Only SELECT queries are allowed");
  }

  const words = lowered.match(/[a-z_][a-z0-9_]*/g) ?? [];
  const wordSet = new Set(words);
  for (const keyword of FORBIDDEN_KEYWORDS) {
    if (wordSet.has(keyword)) {
      throw badRequest(`Keyword not allowed in gateway queries: ${keyword.toUpperCase()}`);
    }
  }
  for (const fn of FORBIDDEN_FUNCTIONS) {
    if (wordSet.has(fn)) {
      throw badRequest(`Function not allowed in gateway queries: ${fn}`);
    }
  }
  if (/\bfor\s+(update|share|no\s+key\s+update|key\s+share)\b/.test(lowered)) {
    throw badRequest("Row locking clauses are not allowed");
  }

  return trimmed.replace(/;\s*$/, "");
}
