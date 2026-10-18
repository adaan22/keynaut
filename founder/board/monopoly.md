# Monopoly lens
Score: 3 | Vote: PASS

## What is strong
The starting market is already a small box: fintech and accounting-technology companies of about 50 to 500 people that use Postgres. Postgres is the only database in scope. That is the shape a monopoly argument needs, a narrow place to own before any expansion.

The job the software does is one closed loop. It reads a replica, classifies a fixed list of sensitive fields, masks those columns by default, unmasks only with a reason and an approval, expires every grant within 24 hours, and exports an evidence pack of the inventory, access log, policy summary, and approval history. The customer installs it in their own environment. Customer row data stays in the customer's database. SuperBase keeps classifications, grants, and audit events.

A local version of that loop already runs: project, encrypted replica connection, background scan, masked rows, request and approval, time remaining, audit filter, and evidence export, under Docker Compose.

## What would kill it (the top 3, most dangerous first)
1. Nothing in the brief is a durable advantage, so a copycat is unblocked. There is no network: each customer runs a separate install, row data is never pooled, and no cross-customer learning is described. There is no brand. Economies of scale are not shown. The engineering, as written, is an incremental assembly of known controls: schema scan, default masking, approval, expiry, audit, export. The line "days, not months" is the product brief's promise, with no measured result against the next way a buyer does this. The only stickiness named is the audit history stored in SuperBase's own metadata database. A second team can ship the same Postgres loop. Proprietary technology, know-how on the order of ten times better, network effects, scale, and brand are the four supports of a business that keeps its profits. This brief establishes none of them.

2. There is no way to reach buyers, so the small market cannot be owned. The brief states there is no sales motion, no ad budget, and no channel. There is no price, no contract, and no design-partner fee. No customer is named, so no share of the beachhead exists. A working install with no path to the first customers does not become a dominant share of anything. What one customer costs to acquire is unknown.

3. The path after the beachhead is closed, and a ten-year hold is unsupported. SQL Server, Snowflake, and BigQuery are out of scope by decision, so the brief contains no expansion once Postgres is covered. The named buyer has about 50 to 500 people, while identity today is a local actor header or a simple token. No timing reason is given for why this category is open now. Whether a database vendor or an existing access product already sits in front of this buyer, and whether this remains a separate product in ten years, is not in the brief.

## The questions I would ask the founder
1. How many companies are in the box you intend to own: fintech and accounting-technology firms of about 50 to 500 people, on Postgres, still granting production access by hand? Market size is not in the brief. `/founder-consumer` answers it.
2. Who else sells production masking, time-limited approval, and an evidence pack to that same buyer, and at what price? Competitors and their prices are not in the brief. `/founder-competitors` answers it.
3. On which single dimension is this about ten times better than that next option, and which customer already got to safe production access in days?
4. What do you know that a copycat does not, and what stops that copycat in month six?
5. How do the first 100 customers arrive? What does one of them cost to acquire, what does hosting cost, and what would a buyer pay? None of those figures are in the brief. `/founder-cfo` answers acquisition cost and hosting cost. `/founder-consumer` answers what a buyer would pay.
6. Why does this position still hold in ten years with Postgres as the only database and with identity as it is specified today? `/founder-competitors` answers who already sits next to this buyer.

Team size, budget, city, and launch date are absent. This score does not use them. It scores the business as written.

## If FUND IF: the conditions
The vote is PASS. This round has no funding conditions. A later memo would need a counted beachhead, a competitor map that shows a real ten-times gap, a defense a copycat cannot cross in month six, and a concrete way the first customers arrive at a cost that leaves a profit. Those facts are missing here.
