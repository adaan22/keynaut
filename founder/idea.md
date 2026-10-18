# SuperBase for Data Access

- What it is: A self-hosted platform that connects to a production Postgres database through a read replica, classifies sensitive columns, masks them by default, and grants time-limited unmask only after an approval, with an audit trail a reviewer can export.
- Who it is for: Security, data, and engineering leads at fintech and accounting-technology companies of about 50 to 500 people that already run Postgres.
- What it sells, at what price: Software the customer runs themselves (API, web dashboard, CLI, Docker Compose). A public price has not been set. The current build is a design-partner pilot: connect a replica, scan, mask, request unmask (maximum 24 hours), approve, and export evidence as JSON, CSV, or PDF.
- Where and how: Online and self-hosted. The buyer installs it next to their own Postgres. There is no hosted multi-tenant product in the current build. First database supported is Postgres only.
- Budget and constraints: No startup budget, headcount, or launch date was set. Scope already decided: no SQL Server, no Snowflake or BigQuery, no SSO or SCIM in this version. Sensitive customer rows stay in the customer's database; SuperBase stores classifications, encrypted connection secrets, grants, and audit events in its own Postgres.
