<p><img src="web/public/keynaut-mark-light.png" alt="" width="56" /></p>

# Keynaut

Compare the same data across databases: add your connections, choose the tables, and see what is missing or different.

```bash
docker compose up --build
```

Open http://localhost:3000, sign in with any name and email (local only), then:

1. **Connections**: add a database, then tick the tables you care about.
2. **Compare**: pick a table on each side, the key columns and the columns to compare.

To try it with the sample database, connect with host `host.docker.internal`, port `5433`, user `replica`,
password `replica`, database `production`, encryption `disable`. Compare `public.invoices` with
`warehouse.invoices`: one invoice is missing and one differs. Use `host.docker.internal` for a database on your own
computer too.

Postgres and MySQL/MariaDB have been run. Oracle, SQL Server, BigQuery and Snowflake are untested, and SAP is not
supported here. Before running this anywhere but your own machine, read [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
More detail is in [apps/README.md](apps/README.md).

---

# The SAP, Postgres and BigQuery engine

A separate, earlier engine that runs one pipeline defined in a config file.

Cross-system data reconciliation and state integrity. Keynaut compares the same records across an ERP (SAP), an application database (Postgres) and a warehouse (BigQuery), waits out normal propagation delay, and reports the drift that stays.

It runs as two planes, so raw data can stay inside the customer network:

```
customer network                                   control plane
┌──────────────────────────────┐   HTTPS, out only   ┌───────────────────────┐
│ worker (Python + DuckDB)     │ ──────────────────> │ api (FastAPI)         │
│  read-only SAP / PG / BQ     │  counts, watermarks │  Postgres metadata    │
│  quarantine state (SQLite)   │  confirmed diffs    │  alerts, replay       │
│  /metrics :9090              │                     │ web (React)           │
└──────────────────────────────┘                     └───────────────────────┘
```

## Run the demo

```bash
docker compose -f docker-compose.engine.yml up --build
```

Open http://localhost:3000. The stack seeds 10,000 orders into three mock systems and runs the worker once:

| Orders | Seeded case | At t=0 |
| --- | --- | --- |
| 9,940 | identical everywhere | matched |
| 25 | changed in Postgres 3 minutes ago | held, no alert |
| 15 | missing from BigQuery | quarantined |
| 10 | cancelled in SAP, completed in Postgres | **confirmed, CRITICAL** |
| 10 | amount differs in BigQuery | quarantined |

Then simulate 25 minutes passing, with the in-flight changes arriving downstream:

```bash
./scripts/demo_advance.sh
```

The 25 in-flight orders close as `RESOLVED_LATE_ARRIVAL`. The other 35 are confirmed with a root-cause tag.

To start over:

```bash
docker compose -f docker-compose.engine.yml down -v
```

The advance step moves only the worker's clock, so after it, times shown for worker events run 25 minutes ahead.

## Tests

```bash
python -m venv .venv && . .venv/bin/activate && pip install -r requirements-dev.txt && pytest
```

```bash
cd web && npm ci && npm run build
```

## Configuration

A pipeline is one YAML file: [configs/sap_pg_bq_orders.yaml](configs/sap_pg_bq_orders.yaml). Point the worker at it with `PIPELINE_CONFIG`.

| Variable | Used by | Meaning |
| --- | --- | --- |
| `SAP_DSN`, `PG_REPLICA_DSN`, `BQ_DSN` | worker | Read-only sources. `BQ_DSN=bigquery://<project>` uses BigQuery; a Postgres DSN is the local stand-in. |
| `CONTROL_PLANE_URL`, `INGEST_TOKEN` | worker, api | Where to report, and the shared bearer token. |
| `STATE_DB` | worker | Quarantine state file. Keep it on a durable volume. |
| `PRIVACY_MODE`, `PRIVACY_SECRET` | worker | Overrides the YAML mode. The secret keys the digests and never leaves the worker. |
| `DATABASE_URL` | api | Metadata database. |
| `CUSTOMER_RESYNC_WEBHOOK_URL` | api | Receives re-sync requests. |
| `ALERT_WEBHOOK_URL` | api | Slack-compatible incoming webhook. |

### Privacy modes

| Mode | Keys sent | Field values sent |
| --- | --- | --- |
| `full` | plain | plain |
| `plaintext_keys_only` | plain | HMAC-SHA256 digests |
| `mask_values` | plain | hidden |
| `hash_only` | HMAC digests | digests |

The sample YAML says `plaintext_keys_only`. **The Docker demo overrides it to `full`** because its data is synthetic. To see the private view, start fresh with:

```bash
PRIVACY_MODE=plaintext_keys_only docker compose -f docker-compose.engine.yml up --build
```

In `hash_only` mode a re-sync request carries the digest, so your webhook needs its own way to map it back.

## Engine rules

1. Cutoff = oldest source watermark minus the safety buffer. A record changed after the cutoff is held.
2. A divergent record is quarantined, and confirmed once it has been seen twice and outlived its grace period.
3. A `directional_overrides` match shortens the grace period and raises severity. If the change is already older than that period, it is confirmed on first sight.
4. A source lagging past `max_lag_sla_seconds` raises `PIPELINE_LAG_BREACH`, and newer records are not confirmed.
5. A matching record closes quietly (`RESOLVED_LATE_ARRIVAL`) or as `RESOLVED` if it had been confirmed.

### Where this differs from the original spec

- Extract queries are not cut off per source. Doing so makes a just-changed record look missing from the other systems. The cutoff is applied after the three-way join.
- Any key seen in one window, or still open, is looked up in all three sources.
- Value drift is detected between any two sources, not only SAP and Postgres.
- Digests are keyed (HMAC), because plain SHA-256 of an amount or a status is easy to guess.

## Known limits (v0)

- **No user authentication.** Anyone who can reach the dashboard can read diffs, acknowledge and request re-syncs, and the name recorded is whatever they type. Compose binds to localhost only. Add authentication and TLS before sharing it.
- The BigQuery and SAP OData connectors have not been run against real services.
- The watermark is the newest row timestamp, so a source with no recent writes looks stalled.
- Incremental runs do not notice a change or delete that leaves `updated_at` untouched on a record that was in agreement. Run `python -m worker.main run --full` periodically.
- Each run holds the extracted window in memory, and the first run reads everything.
- The API creates its tables at startup and has no migrations.

## Layout

```
configs/   pipeline specs
worker/    data plane: connectors, engine, exporter
api/       control plane
web/       dashboard
scripts/   demo seed, webhook sink, time advance
founder/   research and planning notes from the earlier Keynaut prototype
```

