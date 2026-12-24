# SuperBase API

Base URL: `http://localhost:3001`

Human identity:

- Web: session cookie `superbase.sid` after SSO
- CLI: `Authorization: Bearer sbc_…` issued after SSO device-code approval
- Automation only: `Authorization: Bearer $SERVICE_TOKEN` (kind=`service`, cannot approve)

`POST /api/auth/login` (email/token) and the `X-Actor` header are no longer accepted for people.

## Health

- `GET /health`
- `GET /api/health`

## Auth

- `GET /api/auth/providers`
- `GET /api/auth/sso/:provider/start` (`google` | `okta` | `azure`)
- `GET /api/auth/sso/:provider/callback`
- `POST /api/auth/sso/dev` `{ email, name }` (only if `SSO_DEV_ENABLED`)
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `POST /api/auth/device` → device code for the CLI
- `POST /api/auth/device/:userCode/approve`
- `POST /api/auth/device/token` `{ deviceCode }`
- `POST /api/auth/cli/dev` `{ email, name }` — local-only CLI token

## Setup

- `GET /api/setup`
- `PATCH /api/setup` `{ step, projectId, completed }`
- `POST /api/setup/connect`
- `POST /api/connections/test`
- `GET /api/users`
- `GET /api/projects/:id/approvers`
- `PUT /api/projects/:id/approvers` `{ items: [{ kind: "email"|"group"|"domain", value }] }`

## Projects

- `POST /api/projects` `{ name, description? }`
- `GET /api/projects`
- `GET /api/projects/:id`
- `POST /api/projects/:id/connect`
  ```json
  { "host": "localhost", "port": 5433, "user": "replica", "password": "replica", "database": "production", "ssl": false }
  ```
- `POST /api/projects/:id/scan` → `202` scan job (`pending` | `running` | `completed` | `failed`)
- `GET /api/projects/:id/scans/:jobId`
- `GET /api/projects/:id/tables` (`?q=&classification=`)
- `PATCH /api/projects/:id/columns/:columnId` `{ "maskRule": "inherit" | "partial" | "hash" | "token" | … }`
- `GET /api/projects/:id/tables/:tableId/masked`
- `POST /api/projects/:id/requests`
  ```json
  { "tableId": "<uuid>", "columnIds": ["<uuid>"], "duration": "2h", "reason": "INC-1234" }
  ```
- `GET /api/projects/:id/requests`
- `GET /api/projects/:id/audit?actor=&table=&from=&to=&page=&pageSize=` → `{ items, page, pageSize, total }`
- `GET /api/projects/:id/evidence` (`?format=json|csv|pdf`)

## Query gateway

- `POST /api/projects/:id/query` `{ "sql": "SELECT * FROM customers LIMIT 20" }`
  → `{ columns, rows, rowCount, truncated, durationMs }`

Rules:

- One read-only `SELECT` / `WITH` statement. Writes, DDL, `COPY`, multiple statements, row locks and
  dangerous functions (`pg_read_file`, `pg_sleep`, `dblink`, …) are rejected with `400`.
- Runs in a `READ ONLY` transaction with `statement_timeout` (`QUERY_TIMEOUT_MS`, default 10000; `408` on timeout)
  and a row cap (`QUERY_MAX_ROWS`, default 1000; `truncated: true` when hit).
- Masking follows each column's origin table and column. Columns with no traceable origin (expressions,
  aggregates, aliases of computed values) and columns not yet scanned are fully redacted.
- Each column in `columns` reports `appliedRule`, `masked`, `unmasked` and `redacted`.
- Audited as `data.query.masked` or `data.query.partial_unmask` with the SQL, its hash, tables and row count.
- Use a read-only database role for the replica connection. The read-only transaction is a second line of defense.

## Policy

- `GET|PUT /api/projects/:id/policy/rules` `{ items: [{ subjectKind, subjectValue, scopeKind, scopeValue, effect, maskRule?, priority? }] }`
- `GET|PUT /api/projects/:id/policy/classifiers` `{ items: [{ matchKind, pattern, classification, confidence? }] }`

`PUT` replaces the full list and requires a project approver. Both are audited (`policy.update`,
`classifier.update`) and included in the evidence pack.

Rule fields:

| Field | Values |
| --- | --- |
| `subjectKind` | `email`, `group`, `domain`, `everyone`, `service` |
| `scopeKind` / `scopeValue` | `classification` (`email`), `table` (`public.customers`), `column` (`public.customers.email`) |
| `effect` | `mask` (needs `maskRule`), `allow_unmask` (clear without a grant), `deny` (always redacted, grants ignored) |

Resolution per column and person: most specific scope wins (column, then table, then classification),
then higher `priority`, then the safer effect (`deny` over `mask` over `allow_unmask`). With no matching
rule, the column's own mask setting applies.

Custom classifiers are case-insensitive regexes checked before the built-in detectors on the next scan.
`column_name` tests the column name. `value` needs at least 60% of sampled values to match.

## Requests

- `GET /api/requests/:id`
- `POST /api/requests/:id/approve` `{ "decision": "approve" | "deny" }`

## Slack skeleton

- `POST /api/slack/commands`
- `POST /api/slack/events`

## Masking rules

| Classification | Default mask |
| --- | --- |
| email | `a***@original-domain` |
| name | `A***` (per token) |
| phone | `***-***-` + last 4 |
| address | street redacted, trailing token kept |
| date of birth | `****-**-YYYY` |
| SIN / account number | `****` + last 4 |

Per-column overrides: `partial` (classification default), `hash` (SHA-256 prefix), `token` (`tok_…`), or a specific style.

Unmask duration is capped at 24 hours. Expired grants are revoked by the API worker.
