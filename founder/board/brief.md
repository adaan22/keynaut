# Board brief: SuperBase for Data Access

Read this file only. Do not assume facts that are not written here.

## The business

SuperBase for Data Access is a self-hosted platform for fintech and accounting-technology companies of about 50 to 500 people that use Postgres.

It connects to a production database through a read replica. It scans the schema and classifies common sensitive fields (names, emails, phone numbers, addresses, dates of birth, account numbers, Canadian social insurance numbers). Those columns are masked by default. A person can request a time-limited unmask of specific columns, with a reason. An approver approves or denies. Grants expire (maximum 24 hours) and are revoked automatically. The product writes an audit log and can export an evidence pack (JSON, CSV, or PDF) covering the data inventory, access log, policy summary, and approval history.

The customer installs it themselves: an API, a web dashboard, a command-line tool, and Docker Compose. There is a Slack notification and slash-command skeleton. Identity today is a local actor header or a simple token, not single sign-on.

## What is sold, and the price

Software the buyer runs in their own environment. No public price has been set. No contract, seat price, or design-partner fee has been decided. The current product is a pilot build, not a launched company.

## How a customer gets it

There is no sales motion, ad budget, or channel yet. The stated promise, from the product brief, is: go from zero to safe production data access in days, not months.

## What is already built

A working local loop: create a project, connect a Postgres replica (password encrypted at rest), scan in the background with retries, view masked rows, request and approve unmask, see time remaining, filter the audit log, export evidence. Docker Compose runs the API, the web app, SuperBase's own metadata database, and a demo source database.

## Constraints already decided

- First database is Postgres. SQL Server, Snowflake, and BigQuery are out of scope.
- No SSO or SCIM yet.
- No startup budget, team size, city, or launch date was given.
- Customer row data is not copied into SuperBase. Classifications, grants, and audit events are.

## What is not known

Market size, competitor prices, cost to acquire a customer, hosting cost, and what a buyer would pay. Do not invent those. Name them as open questions if your lens needs them.
