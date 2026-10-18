# Offers lens
Score: 4 | Vote: FUND IF

## What is strong

The buyer is named narrowly enough to test: fintech and accounting-technology companies of about 50 to 500 people that use Postgres. The sensitive fields the product classifies are the ones that make production access painful in that segment: names, emails, phone numbers, addresses, dates of birth, account numbers, and Canadian social insurance numbers.

The dream outcome is concrete. The stated promise is zero to safe production data access in days, not months. The path is a read replica, sensitive columns masked by default, a time-limited unmask of specific columns with a reason, an approver who approves or denies, automatic revoke at a maximum of 24 hours, an audit log, and an evidence pack (JSON, CSV, or PDF) covering the data inventory, access log, policy summary, and approval history.

A working local loop already does that path: create a project, connect a Postgres replica with the password encrypted at rest, scan in the background with retries, view masked rows, request and approve an unmask, see time remaining, filter the audit log, and export evidence. Docker Compose runs the API, the web app, SuperBase's own metadata database, and a demo source database. Customer row data stays in the customer's database. SuperBase stores classifications, grants, and audit events. That is a stack aimed at the problems on the way to the outcome (find the columns, hide them, grant them briefly, record it, export it). Expiry, the audit log, and the three export formats are cheap to keep delivering once the install exists.

On the four parts of value this lens uses, dream outcome is the strong one. Time is aimed the right way: the promise is days, and a grant cannot last past 24 hours. Neither number has been measured on a customer.

## What would kill it (the top 3, most dangerous first)

1. The market has not cleared the four tests this lens requires, and a weak market kills the offer no matter how sharp the workflow is. The pain is described and the product is built around it. Nothing in the brief shows that pain is massive or urgent, that these buyers will spend, that they are easy to find and reach, or that the market is growing. There is no sales motion, ad budget, or channel. The brief never names the role that feels the pain and can pay. Market size and whether the market is growing are open questions for /founder-competitors. Whether the pain is urgent, and what a buyer would pay, are open questions for /founder-consumer.

2. Perceived likelihood is too low for a buyer to treat the promise as real, and the identity model makes the evidence weaker. The current product is a pilot build. The only completed run described is a local loop, so a buyer has no result from a company in the segment. Identity today is a local actor header or a simple token. Single sign-on and SCIM are out of scope. The audit log and the evidence pack record whoever that header or token names. How often classification misses a sensitive column is not stated. A buyer asked to believe "safe production data access" has those gaps in front of them.

3. Effort and sacrifice sit with the buyer, and there is no offer that takes the risk off them. They install and run it themselves: an API, a web dashboard, a command-line tool, and Docker Compose, in their own environment, against a read replica they must already have. Slack is a notification and slash-command skeleton. Postgres is the first database; SQL Server, Snowflake, and BigQuery are out of scope, so any buyer with those systems still carries them. No public price, contract, seat price, or design-partner fee has been set, so there is nothing to say yes to. No guarantee is stated. The "days, not months" claim is unmeasured. An offer that later wins only by being cheaper is a commodity under this lens. Competitor prices are an open question for /founder-competitors. Cost to acquire a customer, hosting cost, and what a buyer would pay are open questions for /founder-cfo, with willingness to pay also for /founder-consumer.

## The questions I would ask the founder

1. Who, by title, inside a fintech or accounting-technology company of about 50 to 500 people, has this pain and the authority to pay? What have they already spent, or what breaks, when production access to those columns is unmanaged?
2. Why would that person believe it works? Which company in that segment has run this on a real read replica, and what did the evidence pack change for them?
3. How many days from a fresh install to masked rows plus an exported evidence pack, and what must the buyer still supply (a read replica, Docker Compose, an identity header or token, an approver)?
4. What is the guarantee if they do not get that result in the promised time?
5. What is the price, and would the same buyer still choose this if that price were doubled? Price, cost to acquire a customer, and hosting cost are open; /founder-cfo answers them. What a buyer would pay is open; /founder-consumer answers it. Competitor prices are open; /founder-competitors answers them.
6. How large is the set of Postgres fintech and accounting-technology companies in the 50-to-500 band, and is that market growing? /founder-competitors. Canadian social insurance numbers are in the classifier; is the buyer Canada-specific, and does that change how reachable they are?

## If FUND IF: the conditions

1. Score the market in writing before any spend. Name the buyer by role. Show the pain is urgent, the buyer has money for this, the companies are reachable, and the market is growing. Use /founder-competitors for market size, growth, and competitor prices. Use /founder-consumer for whether the pain is urgent and what they would pay. If the pain is mild, or these buyers cannot be reached, the vote becomes PASS.

2. Raise likelihood with one result inside the stated segment. A fintech or accounting-technology company of about 50 to 500 people, on Postgres, completes connect, scan, masked access, an approved unmask that expires on its own, and an evidence pack that company will use. The working local loop is the starting point. It does not satisfy this condition.

3. Put a real offer on the table. Publish a price only after /founder-cfo and /founder-consumer, checked against competitor prices from /founder-competitors. Tie a guarantee to a measured time from install to masked access plus an evidence pack. Bring identity and install effort in line with what that same buyer will trust and finish: the evidence of who saw a column has to rest on something stronger than a local actor header or a simple token, and the buyer has to be able to reach the first result without carrying the whole install alone. Single sign-on and SCIM are a decided out-of-scope today; the offer still has to close that trust gap. If the only advantage left is a lower price, the vote becomes PASS.
