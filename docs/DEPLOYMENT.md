# Deploying

## Run it

```bash
docker compose -f infra/docker/docker-compose.yml up --build
```

That is the **local** setup: development sign-in, sample keys, plain HTTP. Do not expose it.

## Production

Set `NODE_ENV=production`. The API then refuses to start until all of these are true:

| Setting | Requirement |
|---|---|
| `ENCRYPTION_KEY`, `SESSION_SECRET` | Your own, from `openssl rand -hex 32` |
| `SSO_DEV_ENABLED` | `false` |
| `SSO_GOOGLE_*`, `SSO_OKTA_*` or `SSO_AZURE_*` | At least one provider; Azure needs your own tenant ID |
| `ALLOWED_EMAIL_DOMAINS` | For example `yourcompany.com` |
| `COOKIE_SECURE` | `true`, behind HTTPS |

Also set `PUBLIC_API_URL`, `PUBLIC_WEB_URL`, `CORS_ORIGIN`, and `SLACK_WEBHOOK_URL` for alerts.
Back up the metadata database and keep `ENCRYPTION_KEY` with it: without the key, stored logins are unreadable.

## Comparisons

- The API host needs Python 3.11 and `apps/worker/requirements.txt`. The API image includes both.
  Comparisons and schedules do not work on serverless hosting such as Vercel.
- Memory grows with row count: a measured 1,000,000-row, 4-column table used about 3 GB and 40 seconds.
  The defaults allow 500,000 rows (`RECONCILE_MAX_ROWS`) and 2 comparisons at once (`RECONCILE_CONCURRENCY`).
- Use read-only database users. Custom SQL is checked for writes, but the database permission is the real guard.
- Primary key values are stored with mismatch history. Other row values are not stored.
- Connections and comparisons are visible only to the person who created them.
- Any signed-in user can point a connection at any host the API can reach. Restrict its outbound network.

## Keeping query costs down

- Give each comparison a "last updated" column. Runs then read rows changed since the last run (looking back an
  extra `RECONCILE_OVERLAP_MINUTES`, default 60), plus suspects waiting out their grace window.
- A full check runs every 24 hours by default. Only it notices deleted rows, rows whose column is empty or was
  not updated, and fixes that did not touch the column.
- In BigQuery, partition tables by that column. Looking up a row that only one side changed can still scan the
  whole table, so clustering on the key helps too.
- BigQuery and Snowflake comparisons run at most hourly with that column, and daily without it.
- `RECONCILE_BQ_MAX_GB` (default 100) makes BigQuery refuse any single query above that size. It is a limit per
  query, not per day. Also set a custom quota in your Google Cloud project.

## Database encryption

`verify-full` checks the server certificate. For Cloud SQL, RDS and similar, paste the provider's CA
certificate into the connection. The older masking feature also verifies certificates now;
`SOURCE_TLS_INSECURE=true` turns that off.
