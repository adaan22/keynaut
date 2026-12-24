# SuperBase for Data Access

Self-hosted control plane for a **single Postgres read replica**. SuperBase classifies sensitive columns, **masks them by default**, issues time-limited unmask grants (24 hours max), and exports an audit-ready evidence pack.

This is not a hosted multi-tenant SaaS. It is not a warehouse connector. Postgres only. One replica per project.

## What's in this monorepo

```
superbase/
├── apps/api          Fastify + TypeScript API
├── apps/web          Next.js + Tailwind dashboard
├── apps/cli          Commander CLI
├── packages/shared   Shared types
├── packages/config   Shared tsconfig
├── infra/docker      Dockerfiles + compose
└── docs              Architecture, API, development
```

The previous Flowilis app remains at the git repository root and is not imported here. See `docs/REPO_ANALYSIS.md`.

## Run locally (Docker)

```bash
cd keynaut
docker compose up --build
```

Then open http://localhost:3000

Sign in with **local development SSO** (name + work email). That creates a real user record. Audit events use that name and email.

A sample Postgres replica is published on port `5433` (`replica` / `replica`, database `production`, tables `customers` + `invoices`). The first-run wizard walks you through connecting it, scanning, and choosing approvers.

Set `SEED_DEMO=true` if you want a pre-connected **Acme Ledger** project instead of the empty-state wizard.

### Configure company SSO

Leave `SSO_DEV_ENABLED=true` only on laptops. For a design-partner install, set at least one real provider and turn local SSO off.

**Google Workspace**

1. Create an OAuth client (Web) in Google Cloud.
2. Authorized redirect URI: `http://localhost:3001/api/auth/sso/google/callback` (or your `PUBLIC_API_URL`).
3. Set `SSO_GOOGLE_CLIENT_ID` and `SSO_GOOGLE_CLIENT_SECRET`. Optional: `SSO_GOOGLE_HOSTED_DOMAIN`.

**Okta**

1. Create an OIDC web app.
2. Redirect URI: `{PUBLIC_API_URL}/api/auth/sso/okta/callback`
3. Set `SSO_OKTA_ISSUER` (authorization-server issuer URL), `SSO_OKTA_CLIENT_ID`, `SSO_OKTA_CLIENT_SECRET`.

**Microsoft Entra ID**

1. Register a web app in Entra ID.
2. Redirect URI: `{PUBLIC_API_URL}/api/auth/sso/azure/callback`
3. Set `SSO_AZURE_TENANT_ID`, `SSO_AZURE_CLIENT_ID`, `SSO_AZURE_CLIENT_SECRET`.

The login page only shows providers that have credentials.

### Connect a Postgres read replica

Use a **read-only** role on a replica. SuperBase only runs `SELECT`.

```sql
CREATE ROLE superbase_reader LOGIN PASSWORD '…';
GRANT CONNECT ON DATABASE production TO superbase_reader;
GRANT USAGE ON SCHEMA public TO superbase_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO superbase_reader;
```

1. Complete the setup wizard (or **New project**).
2. Enter host, port, user, password, and database. Use **Test connection**.
3. From Docker, the API reaches host-published ports via `host.docker.internal`.
4. **Scan schema** queues a background job (`pending` → `running` → `completed` or `failed`, with retries).

Classifications: email, name, phone, address, date of birth, account number, Canadian SIN. Each column has a mask rule (`partial`, `hash`, `token`, or a specific style).

### Request and approve unmask

1. Open a table's masked view.
2. **Request unmask** — columns, duration (maximum **24 hours**), and a reason such as `INC-1234`.
3. An approver (configured in setup) opens **Approvals** or runs `superbase approve-request --id <id>`.
4. When the grant expires, a background job marks it `expired`, revokes it, and writes `unmask.revoke`.

### Export evidence

On **Audit**, filter by user, table, and date, then export **JSON**, **CSV**, or **PDF**. The pack includes data inventory, access log, policy summary, and approval history.

## CLI

```bash
npx tsx apps/cli/src/index.ts login
# or, for local development without a browser:
npx tsx apps/cli/src/index.ts login --dev --email ada@acme.com --name "Ada Lovelace"
npx tsx apps/cli/src/index.ts connect postgres --url postgres://replica:replica@localhost:5433/production
npx tsx apps/cli/src/index.ts status
npx tsx apps/cli/src/index.ts scan
npx tsx apps/cli/src/index.ts list-tables
npx tsx apps/cli/src/index.ts request-access --table customers --columns email --duration 2h --reason "INC-1234"
npx tsx apps/cli/src/index.ts list-requests
npx tsx apps/cli/src/index.ts approve-request --id <request-id>
npx tsx apps/cli/src/index.ts audit --actor ada@acme.com --table customers
npx tsx apps/cli/src/index.ts export-evidence --format pdf --out evidence.pdf
```

`superbase login` starts a device-code flow. Approve it in the web UI while signed in with SSO. The CLI stores a short-lived token (not a human-impersonation header).

`SERVICE_TOKEN` is a separate automation credential. It is labeled as a service account and cannot approve unmask requests.

## Environment

See `.env.example`. Important variables:

- `DATABASE_URL` — SuperBase metadata Postgres
- `ENCRYPTION_KEY` — 32-byte hex key for connection secrets
- `SESSION_SECRET` — web session cookie
- `SSO_*` — Google / Okta / Azure
- `SERVICE_TOKEN` — optional automation token
- `LOG_LEVEL` — Fastify log level (`info` by default)

## Docs

- [Architecture](docs/ARCHITECTURE.md)
- [API](docs/API.md)
- [Development](docs/DEVELOPMENT.md)

## Compare data across databases

**Connections** stores database logins; **Compare** matches two tables (or two custom SELECTs) row by row.
The comparison runs in `apps/worker`, a wrapper over Google's
[Data Validation Tool](https://github.com/GoogleCloudPlatform/professional-services-data-validator) (Apache-2.0).
Postgres and MySQL/MariaDB have been run end to end. The other connectors are untested.

Outside Docker the worker needs Python 3.11 (3.13 fails to install):

```bash
python3.11 -m venv .venv-worker
.venv-worker/bin/pip install -r apps/worker/requirements.txt
RECONCILE_PYTHON="$PWD/.venv-worker/bin/python" npm run dev
```

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) before running this anywhere but your own machine.
