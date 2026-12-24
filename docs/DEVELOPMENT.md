# Development

## Prerequisites

- Node.js 20+
- npm 10+
- Docker (recommended) or a local Postgres 16

## Docker (recommended)

From `keynaut/`:

```bash
docker compose up --build
```

- Web: http://localhost:3000
- API: http://localhost:3001
- Metadata Postgres: localhost:5432 (`superbase` / `superbase`)
- Demo source replica: localhost:5433 (`replica` / `replica`, db `production`)

Sign in with local development SSO, then complete the wizard against `host.docker.internal:5433`.

`SEED_DEMO=true` creates **Acme Ledger (demo)** already connected to `source-db` and marks setup complete.

API and web containers expose health checks (`/health` and the Next.js root). Logs use the json-file driver with a 10MB rotation. Set `LOG_LEVEL` (`info` by default) to change Fastify verbosity. A worker inside the API process picks up scan jobs and revokes expired grants every `WORKER_INTERVAL_MS` (default 2000).

## Local (no full stack in Docker)

```bash
cd keynaut
cp .env.example .env
docker compose up postgres source-db -d
npm install
npm run dev
```

API reads `DATABASE_URL`, `ENCRYPTION_KEY`, and `SESSION_SECRET` from the environment.

## CLI

```bash
cd keynaut
npx tsx apps/cli/src/index.ts login --dev --email ada@acme.com --name "Ada Lovelace"
npx tsx apps/cli/src/index.ts connect postgres --url postgres://replica:replica@localhost:5433/production
npx tsx apps/cli/src/index.ts scan
npx tsx apps/cli/src/index.ts list-tables
npx tsx apps/cli/src/index.ts request-access --table customers --columns email --duration 2h --reason "INC-1234"
npx tsx apps/cli/src/index.ts list-requests
npx tsx apps/cli/src/index.ts approve-request --id <id>
npx tsx apps/cli/src/index.ts export-evidence --format pdf --out evidence.pdf
```

`superbase login` (without `--dev`) prints a device code. Approve it at http://localhost:3000/device after SSO.

## Tests / typecheck

```bash
npm test
npm run typecheck
```

Unit tests cover masking and approver matching. There is no live IdP in CI — OIDC providers are exercised against `openid-client` with env-configured issuers.

## Encryption key

```bash
openssl rand -hex 32
```

## How to add a PII type

1. Add the label to `CLASSIFICATIONS` in `packages/shared/src/index.ts`.
2. Add a default mask in `defaultMaskRule` and a sentence in `MASKING_RULES`.
3. Add name/value detectors in `apps/api/src/pii/classify.ts`.
4. Add a mask implementation in `apps/api/src/pii/mask.ts` if the style is new.
5. Add a unit test in `apps/api/src/pii/mask.test.ts` or a classify test.
6. Re-scan an existing project — classification is rewritten on each completed scan.

## How to add an SSO provider

1. Add env vars in `apps/api/src/config.ts` and `.env.example`.
2. Register the issuer in `apps/api/src/services/oidc.ts` (`discovery`, `enabledProviders`, `providerLabel`).
3. Add the provider id to `SSO_PROVIDERS` in `packages/shared`.
4. Map claims (`email`, `name`, `sub`, optional `groups` / hosted domain) in `completeAuthorization`.
5. Document the redirect URI: `{PUBLIC_API_URL}/api/auth/sso/<provider>/callback`.
6. The login page reads `/api/auth/providers` and shows a button when the provider is enabled.

Do not add a second way for humans to impersonate each other. CLI access must go through SSO (device code) or the local-dev helper that still creates a `users` row.
