# Product lens
Score: 5 | Vote: FUND IF

## What is strong

The product already has one continuous loop, and that loop is built: create a project, connect a Postgres replica, scan in the background, see masked rows, request an unmask with a reason, approve it, watch the time remaining, filter the audit log, export an evidence pack. A buyer can be shown the experience instead of a description of it.

The cuts that matter are already made. The first database is Postgres. SQL Server, Snowflake, and BigQuery are out. Customer rows are not copied in; SuperBase keeps classifications, grants, and audit events, and the replica password is encrypted at rest. Grants expire at a maximum of 24 hours and are revoked automatically, so the masked state returns without someone remembering.

The promise fits in one sentence: zero to safe production data access in days, not months. The mechanism matches that sentence. Sensitive columns start masked, a short unmask is an explicit act, and the act leaves a record.

## What would kill it (the top 3, most dangerous first)

1. The record of who did what is the product, and identity is a local actor header or a simple token. There is no single sign-on. An approval, an audit log, and an evidence pack are only as true as the name on them. For a fintech or accounting-technology company, that name is the part they will inspect. Care spent on encryption at rest and on not copying rows does not survive a client-supplied actor.

2. The promised moment and the first five minutes are not the same experience. The sentence says a company reaches safe production access in days. What exists is a self-installed Docker Compose stack — API, dashboard, command-line tool, SuperBase's own database, and a demo source database — plus a Slack notification and slash-command skeleton. The handoffs the real day depends on are unfinished: install it yourself, point it at a replica, say who you are, and get an approver to notice. There is no price, contract, or channel, so the experience also has no beginning and no receipt. The local loop can be excellent and the customer's loop can still break at every seam.

3. It has not finished saying no. Two jobs sit side by side: a person getting a short look at a masked column, and an auditor leaving with an evidence pack in JSON, CSV, or PDF. Those jobs are spread across an API, a web dashboard, a command-line tool, and a Slack skeleton. The one thing that must be brilliant is not chosen, so none of the surfaces has to be. The pitch collapses back into a paragraph.

## The questions I would ask the founder

What is the one thing, in one sentence: the approved unmask, or the evidence pack?

What do the first five minutes feel like for someone at a 50-to-500-person company who has never seen the demo database, and when do they first see their own rows masked?

What would you cut before the next user: the command-line tool, the Slack skeleton, two of the three export formats, or one of the two jobs?

When a requester asks and an approver decides, what does the approver actually see if they are not already in the dashboard?

Who is the person named in the audit log, and what makes that name true if the client can set the actor?

The scan classifies common sensitive fields. Nobody has said how often it misses a column a buyer cares about, or how often it masks one they need. That rate is an open question. What has to be true of the scan before a buyer trusts the mask?

## If FUND IF: the conditions

Write the one sentence and cut or subordinate every surface that sentence does not need. The next build has one primary experience.

Do not put this in front of the stated buyer while the person on a request, an approval, and an evidence pack is whoever can set a header. The name in the record has to be an identity the company already recognizes. No specific sign-on product is required here; a header does not meet the condition.

Finish one approver path from request to decision to expiry on the surface the approver will actually use. A Slack skeleton is not that path.

Run the same loop against one real customer Postgres replica, not only the demo source database, and record what the scan missed. Do not invent a target rate. Measure it, and do not claim the mask is trustworthy until that number exists.
