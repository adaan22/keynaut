# SuperBase architecture

SuperBase is a self-hosted control plane in front of a **Postgres read replica**. It never writes to the source database. It does not host customer row data.

```
Analyst browser / CLI
        │
        ▼
  Next.js dashboard (:3000)     CLI (`superbase`)
        │                              │
        │ SSO cookie                   │ device-code token
        └──────────┬───────────────────┘
                   ▼
           Fastify API (:3001)
                   │
     ┌─────────────┴──────────────┐
     ▼                            ▼
 Metadata Postgres          Source replica
 (users, projects,          (read-only SELECT
  inventory, grants,         of classified tables)
  audit)
```

## Components

- **`apps/api`** — Fastify + `pg`. Owns SSO, classification, masking, JIT grants, and evidence export.
- **`apps/web`** — Next.js App Router dashboard. Uses an HttpOnly session cookie after SSO.
- **`apps/cli`** — Commander CLI. Stores a short-lived token from the SSO device-code flow in `~/.superbase/config.json`.
- **`packages/shared`** — Shared TypeScript types and duration parsing.
- **Metadata DB** — SuperBase's own Postgres. Connection passwords are stored with AES-256-GCM.
- **Source DB** — Customer Postgres replica. Queried with parameterized filters; table/column identifiers are allow-listed then quoted.

## Where data lives

| Data | Store | Notes |
| --- | --- | --- |
| Customer rows (names, emails, SINs, …) | Customer Postgres **read replica** | Never copied into SuperBase. Reads are `SELECT … LIMIT 100` at view time. |
| Replica password | Metadata Postgres | AES-256-GCM ciphertext only. |
| Classifications, mask rules, scan jobs | Metadata Postgres | Schema + samples used during scan are not retained; only column labels and a scan summary are. |
| SSO users | Metadata Postgres | email, name, subject, provider, org/domain, groups. |
| Unmask requests, grants, audit events | Metadata Postgres | Who (user id + name + email), what, when, why, and who approved. |

## Identity model

```
Google / Okta / Entra ID  ──►  OIDC authorization code + PKCE
Local development SSO     ──►  same user upsert path (SSO_DEV_ENABLED only)
        │
        ▼
users (email, name, subject, provider, org_domain, groups)
        │
        ├── web session cookie (HttpOnly)
        ├── CLI token after device-code approval (short-lived)
        └── SERVICE_TOKEN (automation only, kind=service)
        │
        ▼
audit_events.user_id / actor_name / actor_email
unmask_requests.requested_by / approved_by
```

Human actions require an SSO user. The old `X-Actor` header and email/token login are not accepted for people. `SERVICE_TOKEN` is a separate machine identity and cannot approve unmask requests.

## Data flow

```
SSO login
    │
    ▼
setup wizard (resumeable)
    │
    ▼
connect replica
    │  password encrypted, SELECT 1
    ▼
queue scan job (pending)
    │  worker claims job (running), retries on failure
    ▼
classify columns  ──►  inventory + scan summary in metadata DB
    │
    ▼
masked SELECT     ──►  audit: data.read.masked  (SSO user)
    │
    ▼
request unmask (≤ 24h, reason)
    │
    ▼
approver (SSO user/group/domain)  ──►  audit: who approved + why
    │
    ▼
time-boxed grant  ──►  partial unmask until expires_at
    │
    ▼
background revoke ──►  audit: unmask.revoke
    │
    ▼
evidence export   ──►  JSON / CSV / PDF
                       inventory + access log + policy + approval history
```

## Data-access policy

1. Every classified column is **masked by default**. Mask rules are configurable per column (`partial`, `hash`, `token`, or a specific style).
2. Unmask requires a request (`reason` + duration + columns). Duration cannot exceed 24 hours.
3. Approval writes an `access_grants` row and an audit event naming the approver and the reason.
4. A background worker expires grants and writes `unmask.revoke`.
5. Scans run as background jobs (`pending`, `running`, `completed`, `failed`) with retries.

## Security basics

- Secrets via environment variables.
- Source passwords encrypted at rest (`ENCRYPTION_KEY`).
- Web login uses a secure session cookie.
- OIDC client secrets stay in env vars.
- Parameterized SQL for metadata; identifier quoting for source `SELECT`s.
- No SCIM. No multi-tenant hosted control plane. No additional database engines.

## Slack skeleton

- Outbound: `SLACK_WEBHOOK_URL` on request create/approve.
- Inbound: `POST /api/slack/commands` and `POST /api/slack/events` (URL verification).
