# SuperBase for Data Access · Business plan

**Verdict: Not yet**

- ✓ Each client-month earns $1500.00 before fixed costs (75% contribution).
- ✗ Year 1 operating LOSS: $96,000.
- ✓ Break-even is 1 client-months a day against a capacity of 0.5.
- ✗ 0 of 20 simulated buyers buy (0%, the bar is 25%).

| key number | |
| --- | ---: |
| Price | $2000.00 a client-month |
| Profit margin at plan | -inf% per client-month |
| Break-even | 1 client-months a day |
| Year 1 operating profit | $-96,000 |
| Startup spend | $0 |
| Cash needed before it pays for itself | $96,000 |
| Startup money earned back | not in year 1 |
| Buyer panel | 0 buy · 20 pass |

## The idea

- What it is: A self-hosted platform that connects to a production Postgres database through a read replica, classifies sensitive columns, masks them by default, and grants time-limited unmask only after an approval, with an audit trail a reviewer can export.
- Who it is for: Security, data, and engineering leads at fintech and accounting-technology companies of about 50 to 500 people that already run Postgres.
- What it sells, at what price: Software the customer runs themselves (API, web dashboard, CLI, Docker Compose). A public price has not been set. The current build is a design-partner pilot: connect a replica, scan, mask, request unmask (maximum 24 hours), approve, and export evidence as JSON, CSV, or PDF.
- Where and how: Online and self-hosted. The buyer installs it next to their own Postgres. There is no hosted multi-tenant product in the current build. First database supported is Postgres only.
- Budget and constraints: No startup budget, headcount, or launch date was set. Scope already decided: no SQL Server, no Snowflake or BigQuery, no SSO or SCIM in this version. Sensitive customer rows stay in the customer's database; SuperBase stores classifications, encrypted connection secrets, grants, and audit events in its own Postgres.

## Summary

SuperBase for Data Access is software a fintech or accounting-technology company would install next to its own Postgres. It masks sensitive columns, opens them for at most 24 hours after an approval, and exports a PDF of who saw what. The buyer on the page is the person who can pay for a security tool at a company of about 50 to 500 people.

**Verdict: Not yet.** Year 1 loses $96,000. Break-even is 5.33 active companies at $2,000 a month after the refund reserve, and the plan has zero companies. The panel buy rate is 0% (0 of 20), under the 25% bar. Contribution per client-month is $1,500, so the unit itself is not the failure.

The board and the panel agree that a token login and a self-install will not be trusted, and that there is no proof anyone will pay. They disagree on the remedy. Two board members would fund a narrower pilot if identity, a real customer, and a price were fixed. The Monopoly lens voted pass, because nothing here is hard to copy. The panel was offered the price, the founder on the install, and a 14-day refund, and still refused, 0 for 20, both times.

The biggest risk is taking an $8,000 monthly draw against a ramp of zero. Do not take it. The test in the launch plan is one paid company at $24,000 by 10 November 2026. If that company does not exist, the change is the product's identity and install, via the offer and the board's conditions, not another rewrite of the page.

Cash to survive a year of the draw with no customers is $96,000, and that figure leaves out legal and insurance because they were not quoted. The first test costs the founder's time and a page.

This week: publish the $24,000 price and the storage note, or decide not to sell until login is the company's own single sign-on. Do not do both in the same sentence.

## What the board said

Vote: **1 PASS, 2 FUND IF**. Average score: **4.0** (Offers 4, Monopoly 3, Product 5).

### Risks more than one member raised

1. **Nothing proves a buyer will believe it or pay for it.** Offers and Monopoly both say the local Docker loop is not a customer result. There is no price, no design-partner fee, no measured "days, not months," and no named company in the 50-to-500-person fintech or accounting-technology segment. Likelihood of the outcome is unproven.
2. **There is no way to reach the first customers.** Offers and Monopoly both flag the missing sales motion, channel, and budget. A working install does not create a share of the beachhead.
3. **The record of who saw data is only as strong as a header or token.** Offers and Product both treat the local actor identity as a reason a fintech buyer will not trust the audit log or the evidence pack. SSO and SCIM are out of scope today; both members still treat that gap as a condition, not a footnote.
4. **The buyer does the hard work.** Offers and Product both say the customer installs Docker, supplies a replica, names the actor, and finds an approver. The promised first experience and the actual first five minutes are not the same.

Monopoly goes further and votes PASS: no ten-times advantage, no network, no brand, no scale, and Postgres-only by decision, so a copycat is unblocked and the path after the beachhead is closed. Offers would also flip to PASS if the only remaining advantage is a lower price, or if the pain turns out to be mild. Product would not ship to this buyer until the name on an approval is an identity the company already recognizes.

### Conditions (checklist for the rest of the pack)

- [ ] Name the buyer by role, and show the pain is urgent, the buyer can pay, the companies are reachable, and the market is growing. `/founder-competitors` for who is already there and public prices. `/founder-consumer` for urgency and willingness to pay.
- [ ] Count the beachhead: fintech and accounting-technology firms of about 50 to 500 people, on Postgres, still granting production access by hand. Do not invent the count. If it cannot be sourced, leave it open.
- [ ] Put one real result on a customer replica in that segment: connect, scan, masked rows, an approved unmask that expires, and an evidence pack that company will use. Record what the scan missed. The demo database does not satisfy this.
- [ ] Publish a price only after `/founder-consumer` and `/founder-cfo`, checked against public competitor prices. If the only advantage is being cheaper, Offers flips to PASS.
- [ ] State a guarantee tied to a measured time from install to masked access plus an evidence pack, and model the cost of that guarantee.
- [ ] Close the identity gap enough that the name on a request, an approval, and an evidence pack is one the company already recognizes. A client-set header does not meet this.
- [ ] Pick the one thing (approved unmask, or the evidence pack) and cut or subordinate the surfaces that sentence does not need. Finish one approver path on the surface the approver will actually use.
- [ ] Name one dimension that is about ten times better than the next option a buyer already has, and what stops a copycat in month six. Monopoly will not fund without that.
- [ ] Show how the first customers arrive and what one costs, at a price that still leaves a profit. `/founder-cfo`.

### The strongest version the board can see

The strongest version is smaller than the current pitch. It is not "safe production data access" as a category. It is one job for one role: a security or compliance lead at a Postgres fintech who needs an evidence pack of who saw which sensitive columns, with those columns masked unless a named approver opened them for a few hours. The product would install against one replica, use an identity the company already has, and be sold as a paid pilot with a dated result. That is a different product than the one in the brief, which still splits attention across a dashboard, a CLI, a Slack skeleton, and three export formats, and which has no price and no customer. Monopoly does not see a durable company in that narrower version either, until something a copycat cannot match is named.

## The competition

Read on 11 October 2026 from public pages. Prices are copied from those pages. Where a vendor does not publish a dollar amount, that is stated. No rating is filled in unless the page itself gives one.

### Who is there

Sorted by how directly they do the same job: connect to data, mask or withhold sensitive columns, grant access for a while, and leave an audit.

| Name | Type | Comparable price | Positioning (their words) | Rating |
| --- | --- | --- | --- | --- |
| Immuta | Direct | $96,000 / 12 months for 960 Units on [AWS Marketplace](https://aws.amazon.com/marketplace/pp/prodview-nddvfz3vrg5uu). Unit definition is not on that listing. | "Immuta is the authorization layer for data access." [immuta.com](https://www.immuta.com/) | 4.2 from 20 ratings on the [AWS reviews page](https://aws.amazon.com/marketplace/reviews/reviews-list/prodview-nddvfz3vrg5uu) (1 AWS, 19 external from G2 and PeerSpot) |
| Apono | Direct | $4,900 per month for 100 users, plus $49 per extra user per month, on [AWS Marketplace](https://aws.amazon.com/marketplace/pp/prodview-pdzfdachtmd2g). A year of the 100-user commit is $58,800 before extras. | "Apono replaces standing permissions with Just-in-Time and Just-Enough access for humans, service accounts and AI agents." [apono.io](https://www.apono.io/jit-and-jep/) | Not published on the pages read |
| P0 Security | Direct | [AWS Marketplace](https://aws.amazon.com/marketplace/pp/prodview-hb6bzivbumas6): $5,000 per 12 months for 100 users, or $50 per user per month. The listing says you use one structure or the other. | "Runtime access control for every identity." [p0.dev](https://p0.dev/) | Not published on the pages read |
| Satori | Direct | [AWS Marketplace](https://aws.amazon.com/marketplace/pp/prodview-ct5dnxuep2joy): Base $70,000 / 12 months; Business $150,000 / 12 months. [Vendr](https://www.vendr.com/buyer-guides/satori-cyber) says its transaction data averages about $95,000 a year, up to $230,000. | "Satori is a cloud-native data security platform…" [satoricyber.com/pricing](https://satoricyber.com/pricing/) | 4.6 from 17 ratings on [Gartner Peer Insights](https://www.gartner.com/reviews/product/satori-data-security-platform) |
| Cyera | Indirect | Custom quote on [cyera.com/pricing](https://www.cyera.com/pricing). [AWS](https://aws.amazon.com/marketplace/pp/prodview-mc6f4tbu6otj4): $50,000 / $100,000 / $250,000 per year by terabytes scanned, not by access seat. | "Building the Trust Layer for the Agentic Era." [cyera.com](https://www.cyera.com/) | Not published on the pages read |
| Postgres views and grants | Substitute | No license fee. [Docs](https://www.postgresql.org/docs/current/rules-privileges.html). | "Views can be used to hide the contents of certain columns." | Not a rated product |
| Manual tickets and shared credentials | Substitute | No product price. | The process buyers say they had before a platform. | Not a rated product |

Full rows are in `competitors.csv`.

### Price range

For an annual contract a buyer can see without a sales call, on the four direct access products, the listed figures are $5,000 (P0, 100 users, 12 months), $58,800 (Apono, 12 × $4,900 for 100 users), $70,000 (Satori Base), $96,000 (Immuta, 960 Units), and $150,000 (Satori Business).

- Lowest: **$5,000**
- Median: **$70,000**
- Highest: **$150,000**

These are not the same unit. P0's other listed dimension is $50 per user per month. Immuta's GSA connector price, as copied by [DataTrail](https://datatrail.ai/blog/immuta-pricing) from the US schedule it read on 14 September 2026, is $98,740.55 per year per connector plus $493.70 per Access User. Cyera's $50,000 floor is for up to 25TB of discovery, a different job. Do not treat the median as a price SuperBase should copy.

### Positioning map

Axes that matter to a 50-to-500-person Postgres buyer: **how much of the estate the product covers** (one database versus cloud, warehouses, and agents) and **how much of the work the buyer still does** (self-installed scripts versus a vendor platform with a sales cycle).

- High coverage, vendor does the work: Immuta, Satori, Cyera. Six-figure or quote-only. Aimed at banks, pharma, and multi-platform estates. Immuta's homepage names JPMorgan, General Motors, Roche, and others.
- High coverage of access paths, still a vendor platform: Apono (200+ integrations, PostgreSQL included) and P0 (cloud, SaaS, databases, Slack). Published contracts start lower than Immuta on the pages above, and still assume an identity provider and a rollout.
- Low coverage, buyer does the work: Postgres views and a ticket queue. Price is staff time. No timer, no evidence PDF, no default classification.

SuperBase, as built, sits with the last group on coverage (Postgres only, self-hosted Docker, no SSO) and claims the first group's outcome (masked columns, a timed unmask, an evidence pack). That seat is empty in this map only if the buyer refuses both a six-figure platform and a homegrown view. It is not empty if they will accept Apono or P0 for the access half and skip column masking.

### Complaints

Themes from public reviews. Quotes are copied. They are research, not lines to reuse in ads.

1. **Setup is a project, not an afternoon.** Two reviews on the Immuta AWS page, plus Immuta's own 2022 SaaS implementation guide (planning 1 week, integration 1 week, policy implementation 2 weeks, UAT 1 week: [PDF](https://www.immuta.com/wp-content/uploads/2022/10/Implementation-Guide-SaaS.pdf)).
   - "The initial setup and policy design can be complex and require a learning curve." [AWS reviews](https://aws.amazon.com/marketplace/reviews/reviews-list/prodview-nddvfz3vrg5uu), Dibyajyoti Rath, 17 Dec 2025.
   - "The deployment process took approximately fifteen days to complete." Same page.
   - "The implementation process with Immuta was quite challenging, primarily due to issues related to database handling and the syncing of user groups." Same page.
   Count is three reviews plus the vendor's own guide. Not thin.

2. **The price feels high.** Two reviews, so this theme is **thin**.
   - "The cost can be high compared to basic solutions." Same Immuta page, Rath.
   - "Immuta's pricing is expensive." Same page.

3. **Support during a migration.** One review, **thin**.
   - "We have had some challenges with their support when we were migrating to the cloud version. We we had some issues, and it took us several attempts to get a proper responses as part of that migration." Same page.

4. **The thing they replaced was manual and slow.** One review, **thin**, but it is the substitute.
   - "Before Immuta, we used manual access control and homegrown scripts to manage data access. We switched because the old solution was time-consuming, error-prone, and hard to scale. Managing row-level or column-level security manually was very difficult, and audits were a full task." Same page, Rath.

Satori's own pricing page quotes customers praising speed of deploy. Those are vendor-selected. They are not counted here as complaints. Gartner pages were not quoted line by line; the rating above is the aggregate on the page linked.

### The gap

Nobody in the public pages above sells a **self-hosted, Postgres-only** loop whose whole product is: classify a short list of sensitive columns, mask them, unmask for at most 24 hours after a named approval, and hand over a PDF evidence pack, at a price a 50-person company can see on a website.

What they do sell:

- Immuta and Satori already do masking, requests, and audit, for a broader estate, at a published floor of $70,000 to $96,000 a year.
- Apono and P0 already do just-in-time Postgres access with Slack and automatic revoke. Apono's PostgreSQL page says it discovers instances, tables, schemas, and roles. It does not, on that page, say it classifies column values and masks them before a query returns.
- Postgres already hides columns in a view, with no product to buy and no evidence pack.

The gap that the evidence supports is narrow: **column masking plus a short approval plus an export, for a team that will not buy Immuta and will not maintain views.** It is not "nobody does data access." If the buyer will buy Apono or P0, the gap shrinks to masking and the evidence PDF. If they will buy Immuta, the gap shrinks to price, Postgres-only scope, and install effort. Those are not ten-times product gaps. They are a smaller package.

### The threat

Apono or P0 can add column masking, or Immuta can publish a Postgres-only package with a list price. Both already have Slack, identity, and an audit trail. A copy of SuperBase's current loop (scan, mask, 24-hour grant, PDF) does not require their distribution, but they already have the buyer. The faster copy is a feature on a product the buyer already evaluated, not a new startup.

Market size for "50-to-500-person fintech and accounting-technology companies on Postgres" was not found in these pages. It stays an open question. Do not treat the logos on Immuta's homepage as that market. Those are large enterprises.

## The buyer panel

**0 buy · 20 pass** (0% buy) out of 20 simulated buyers. Seed 11026, so the same cards can be dealt again.

These are simulated buyers, not customers. Use this to find objections and weak spots, then confirm the big ones with real people before you spend.

### By segment

| group | buyers | buy rate |
| --- | ---: | ---: |
| Head of data or engineering | 7 | 0%  (thin) |
| Security or compliance lead | 8 | 0% |
| Founder or CTO at the smaller end | 5 | 0%  (thin) |

### By buying behaviour

| group | buyers | buy rate |
| --- | ---: | ---: |
| Loyal to the current ticket queue | 3 | 0%  (thin) |
| Compares the AWS Marketplace price | 3 | 0%  (thin) |
| Will not buy without a security review | 4 | 0%  (thin) |
| Reads the reviews first | 3 | 0%  (thin) |
| Already talking to a bigger vendor | 3 | 0%  (thin) |
| Wants analysts unblocked this week | 4 | 0%  (thin) |

### By income

| group | buyers | buy rate |
| --- | ---: | ---: |
| $217,000 and up | 7 | 0%  (thin) |
| $190,000 to $217,000 | 7 | 0%  (thin) |
| under $190,000 | 6 | 0%  (thin) |

### Why they pass

| reason | buyers | in their words |
| --- | ---: | --- |
| trust | 11 | "I would send the security questionnaire and stop. I cannot tell who you are, where the classifications and the audit are hosted, or which subprocessors touch them, and I am not installing an unknown stack next to a production replica." (P003) · "I read the complaints before I believe a page like this, and there is nothing to read, because you are still on the first five installs. I am not putting column access to customer data on a token login I cannot check against anyone else's experience." (P005) |
| habit | 5 | "Production access already goes through a ticket or a shared login, and that is the process I will walk into the bank review with. I am not standing up a second grant path, on a token, for one replica." (P001) · "Our current tickets are ugly and they already get us through the customer security questionnaire every quarter. I am not paying $24,000 to host a founder install on one replica for a process that is good enough." (P002) |
| timing | 3 | "I already have Immuta, Apono, P0, or Satori on a short list or in a renewal, and that is the purchase I am in the middle of. I am not signing a separate $24,000 year for one replica while that is still open." (P007) · "We're going to outgrow Postgres-only, and $24,000 for a year on one replica lands right as that happens. My analysts ask for a column and wait, and a grant that dies in 24 hours keeps that wait in place." (P011) |
| convenience | 1 | "Analysts ask me for a column and wait, and a grant that closes itself in a day is the only part of this that fits that week. You and I would install it, I would still host it, and I do not have a person to run another security tool." (P004) |

### Why they buy

| reason | buyers | in their words |
| --- | ---: | --- |

### What would flip a no

- If the ask and the approval stayed in the ticket queue we already use, so nobody on my team had to own it.
- If a customer rejected our questionnaire because tickets are not a column inventory and an access log, and this was a normal annual contract on AWS Marketplace with our SSO and a public contract I can read before anyone calls, I would buy it for the one replica.
- A questionnaire I can sign: legal entity, where the control plane is hosted, every subprocessor, and login through our SSO.
- Host it behind our single sign-on so nobody here has to run it, and show me the complaints from two companies my size before I pay.
- A run of reviews from security leads at companies my size, complaints included, that say they skipped the six-figure platform and an auditor still took the PDF.
- If the request stayed in the ticket queue we already use, login was our company single sign-on, and I did not have to install anything beside the database.
- If the vendor already on my short list walked away, I would sign for the one replica.
- If the platform I am already evaluating cannot land before the review, and login is our company single sign-on.
- Company single sign-on so every log line is an employee, and a questionnaire that names the legal entity, the hosting, and every subprocessor.
- Single sign-on on every request and approval, and masking only on columns we have classified ourselves.
- The same masking and the same PDF on the databases we move to after Postgres.
- If they got the column the same day and kept it until that piece of work was finished.

20 buyers gave all four price answers. Run founder-pricing's van_westendorp.py on the answers folder.

## Pricing

The founder had not set a price. These figures are what to test. They are not a published list price, and the panel is simulated.

### The price

**Test $24,000 per year** for one company, one Postgres replica, self-hosted. That is $2,000 per client-month in `numbers.json`.

Why that number:

- It sits inside the panel's acceptable range of **$10,038.75 to $49,849** per year (`pricing-curve.md`, 20 answers, 0 dropped).
- It is $211 below the indifference price (IPP) of **$24,788.75**, where as many buyers called it a bargain as called it expensive.
- The least-resistance price (OPP) is **$10,260**, only $221 above the "too cheap" line (PMC **$10,038.75**). A sticker at $10,260 would be tested as "is this too cheap to trust," not as the main price.
- Median answers: too cheap $5,000, a bargain $15,000, getting expensive $35,000, too expensive $75,000.
- Against public contracts (`competitors.md`): below Satori Base at $70,000 per year and Immuta at $96,000 per 12 months for 960 Units, and above P0's $5,000 per 12 months for 100 users. Those products are not the same unit. $24,000 is a smaller package (one replica, you host it), not a discount on Immuta.

Margin from `unit_economics.py` at this price, with variable cost $0 and an estimated $8,000 per month founder draw:

| Annual test price | Monthly | Contribution per client-month | Break-even (active companies) | Year 1 at the panel ramp |
| --- | ---: | ---: | ---: | --- |
| $10,260 (OPP) | $855 | $855 | 9.4 | −$96,000 |
| $15,000 (median bargain) | $1,250 | $1,250 | 6.4 | −$96,000 |
| **$24,000** | **$2,000** | **$2,000** | **4.0** | **−$96,000** |
| $49,849 (PME) | $4,154 | $4,154 | 1.9 | −$96,000 |

Break-even companies = break-even client-months per day × 30, rounded to one decimal. At $24,000 that is 0.1333 × 30 = 4, before any refund reserve. After the offer's refund reserve ($500 per client-month, a 25% claim-rate estimate), contribution falls to $1,500 and break-even rises to **5.33** active companies. See `cfo.md`. Year 1 is a loss at every price because the ramp is 0: **0 of 20 simulated buyers would buy**, so no volume was put in the plan. The margin at a plan of zero customers is not a percentage. Cash to cover the draw for a year with no customers is **$96,000**, before any unquoted legal or insurance cost.

### The ladder

Two rungs, both inside the range. There is no third rung: the product does not yet have a second replica, hosting, or SSO to charge more for.

| Rung | Price | What they get | Why step up |
| --- | --- | --- | --- |
| Bargain test | $15,000 per year | The same software, email only, no install session | The median "bargain" answer. Needs about 6.4 active companies to cover the $8,000 draw. |
| Indifference test | $24,000 per year | Same software, plus the founder on the install until the first evidence PDF, plus the 14-day result in `offer.md` | Near the IPP. Needs 4 active companies. This is the price in the offer. |

### The opening offer

Not a discount. The first five companies this quarter get the founder on the install, and if the evidence PDF is not done within 14 days of a reachable replica, the contract ends and the amount paid is returned. Five is the cap because one person is doing the installs (`cfo-sources.md` capacity note). It ends when the fifth company signs, or 90 days after the price is published, whichever is first. There is no "was $X" price. $24,000 would be the first price charged.

### What to test with real buyers

Two prices, same page, same offer, split by who sees it:

1. $15,000 per year.
2. $24,000 per year.

Send each price to a separate list of security or compliance leads at Postgres fintechs. Success is a paid yes, not a survey. The simulated panel's 0% buy rate means a price test can only tell you which number fails less. It cannot create demand the panel did not show.

### Price objections, as written

From `panel/results.md`. Research, not ad copy.

1. "There is no price, so this is not a real offer. I look up the AWS Marketplace fee and the public contract before I take a call." (P010)
2. "There is no annual fee, so I will not sign a one-year design-partner contract." (P018)
3. The larger pattern was not the number. Fifteen of twenty passed on trust or habit: no SSO, no reviews, and a ticket queue they already survive audits with. A published $24,000 does not answer those.

## The offer

The first pitch had no price. This offer adds a price, an install done with the founder, a written note of what is stored, a refund if the PDF is not done in 14 days, and a cap of five companies. It does not add single sign-on, hosting, or a second database. Those were the things buyers said would change their minds, and they are not built.

### The problems, in the buyer's words

From the first panel (`panel-v1/results.md`) and the competitor reviews (`competitors.md`).

1. There is no price, so this is not a real offer.
2. I look up the AWS Marketplace fee before I take a call.
3. I will not trust an audit log if the user is whoever set a header.
4. I am not installing an unknown stack next to production.
5. I send a security questionnaire and this stops on the first page.
6. There are no reviews, so I have nothing to trust.
7. Production access already goes through a ticket or a shared login.
8. Our tickets are ugly and they already get us through the questionnaire.
9. I am not standing up a second approval path this quarter.
10. A six-figure platform already does this.
11. I am already talking to Immuta, Apono, P0, or Satori.
12. We are going to outgrow Postgres-only.
13. Classification will miss a column or block the team.
14. I do not have a person to run another security tool.
15. A grant that ends in a day may not match the work.
16. Immuta customers say setup takes days to weeks and a learning curve.
17. Immuta customers say the price is high. That theme is thin (two reviews).
18. The thing they replaced was manual scripts, and audits were a full task.
19. I need the evidence to name a person my company already knows.
20. If the analyst who asked this morning does not get the column today, I will not pay for the year.

### What was kept

Scored value to the buyer (1–5) and cost to deliver (1–5). Kept only what the current product can do.

| Problem | Solution | Value | Cost | Keep |
| --- | --- | ---: | ---: | --- |
| No price | $24,000 per year, one replica, published on the page | 5 | 1 | Yes |
| No install help | Founder on the install until the first PDF | 4 | 3 | Yes. Time is the founder's. Not a new hire. |
| Questionnaire is blank | One page: rows stay in your database; SuperBase stores classifications, an encrypted connection, grants, and the audit. No SSO. No subprocessors for row data. | 4 | 1 | Yes. It tells the truth, including the gaps. |
| Fear it never finishes | If the PDF is not done within 14 days of a reachable replica, the contract ends and the amount paid is returned | 4 | 4 | Yes. Modeled below. |
| Too many installs for one person | First five companies this quarter, then the offer stops | 2 | 1 | Yes. Real limit. |
| No SSO | Promise SSO | 5 | 5 | No. Not built. |
| Do not make me host it | Promise hosting | 5 | 5 | No. Not built. |
| Stay in my ticket tool | Promise Jira or ServiceNow | 4 | 5 | No. Not built. |
| Cover the next database | Promise Snowflake | 4 | 5 | No. Out of scope by decision. |
| Show me reviews | Invent reviews | 5 | — | No. |

### The stack

- **Core.** For $24,000 a year, one Postgres replica is masked by default, a column can be opened for at most 24 hours after a second person approves, and you get a PDF of the inventory, the access log, and the approvals.
- **Bonus.** The founder sits the install with you until that PDF exists.
- **Bonus.** The one-page storage note, sent before signature.
- **Guarantee.** Fourteen days from a reachable read replica. Miss it, and the fee paid comes back. At a **25% claim rate (estimate, no history)**, expected refunds are $6,000 per contract, entered as **$500 per client-month**. Contribution after that is **$1,500**. Break-even rises from 4 active companies to **5.33**. If the real claim rate is 100%, the year is given back and the draw is still owed. Do not promise a rate you have not seen.
- **Scarcity.** Five companies, or 90 days after the price is published, whichever is first. One person does the installs. Not a fake countdown.
- **Name.** Fourteen-Day Replica. The company name is separate (`brand.md`).

### Value equation, 1 to 10

| Element | First pitch | This offer | What moved it |
| --- | ---: | ---: | --- |
| Dream outcome | 7 | 7 | Same outcome. The PDF and the mask were already in the pitch. |
| Perceived likelihood | 2 | 4 | A price, a dated refund, and a storage note. Still no customer result and no SSO. |
| Time to the result | 4 | 6 | Fourteen days is now a promise with a refund, not a slogan. |
| Effort and sacrifice (10 means little effort) | 2 | 4 | The founder joins the install. The buyer still hosts it and still uses a token. |

### Retest

Same 20 buyers, same seed **11026**. First pitch: **0 buy · 20 pass**. This offer: **0 buy · 20 pass**.

The price objection dropped. The first panel had 2 passes coded as price. The retest has 0. Trust went from 8 to 11. Habit went from 7 to 5. Three passes were coded as timing (already in another purchase, or about to leave Postgres).

Nothing in the buy rate moved. The skill's rule applies: the problem is the product and the market, not the wording of the offer. Buyers still asked for single sign-on, hosting, the ticket queue they already use, and reviews from companies their size. Those were refused here because they are not deliverable. Adding them to the sentence without building them would be a false offer.

Simulated buyers. The 0% is an upper bound only in the sense that models lean agreeable, and they still refused. Confirm with real people before any draw. Do not use their sentences as testimonials.

## The numbers

### CFO's note

- **The margin.** At the test price of $2,000 per client-month, contribution is **$1,500** (75%) after a $500 expected-refund reserve. The profit margin at the plan volume is not a usable percentage: the plan is **0** client-months a day, and the tool prints **-inf%**. Year 1 operating profit is **−$96,000**.
- **The line to watch.** The founder draw of $8,000 a month, together with a ramp of zero. Price −10%, volume −20%, and unit costs +15% all still print **−$96,000** for year 1, because there are no sales for those levers to touch. A separate run with the draw cut to $4,000 (same ramp) prints **−$48,000** and cash of **$48,000**. A separate run with the draw at $0 prints **$0** profit and **$0** cash. A separate run with six active companies every month prints **$12,000** year-1 profit, an **8%** margin, **$0** cash needed, and payback in month 1. That last run is not the plan. The panel bought zero times.
- **Cash.** **$96,000** before the business pays for itself, which is twelve months of the draw and nothing else. Incorporation, insurance, and a lawyer are not in that figure. They were not quoted.
- **Three ways to improve the result, from runs of the tool.**
  1. Do not take the $8,000 draw until a customer pays. At a $0 draw and the panel ramp, year 1 is $0 and cash needed is $0.
  2. Cut the draw in half, to $4,000. Year 1 becomes −$48,000. The loss moves by the same $48,000.
  3. Six paying companies, held all year, at this price and this refund reserve: year 1 profit $12,000. The panel does not support putting those six in the ramp.
- **Board conditions about money.** Not met. There is a test price, and four companies no longer covers the draw once the refund reserve is in: break-even is 0.1778 client-months a day, which is **5.33** active companies (the tool rounds that up and prints "1 client-months a day"). There is no measured cost to acquire a customer. The guarantee is modeled at a 25% claim rate, which is an estimate, not a history. Monopoly's condition (a price that leaves a profit after the cost of reaching customers) is not met, because year 1 loses $96,000.

The tool's table below rounds break-even up to 1 client-month a day. Use **0.1778 per day**, from the same calculation, which is 5.33 active companies. Revenue is before tax. An accountant should check the structure, payroll, and tax before any money moves. This is not financial, tax, or legal advice.

Every number below comes from the input file. Nothing is looked up or guessed.

### One client-month

| line | per client-month |
| --- | ---: |
| Price | $2,000.00 |
| Expected refunds at a 25% claim rate (estimate) on the $24,000 year, spread over 12 months | -$500.00 |
| **Contribution** (what each client-month leaves to pay the fixed costs) | **$1,500.00** (75%) |

### The margin that matters

Fixed costs: $8,000 a month (Founder draw (estimate; no wage was quoted) $8,000).

- **Break-even: 1 client-months a day.** Below that you lose money every month.
- **Profit margin at your plan** (0 a day): **-inf%** of every sale, after every cost.
- Capacity: 0.5 a day.

### Year 1, month by month

| month | client-months a day | revenue | profit | cumulative (after $0 startup) |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | $0 | -$8,000 | -$8,000 |
| 2 | 0 | $0 | -$8,000 | -$16,000 |
| 3 | 0 | $0 | -$8,000 | -$24,000 |
| 4 | 0 | $0 | -$8,000 | -$32,000 |
| 5 | 0 | $0 | -$8,000 | -$40,000 |
| 6 | 0 | $0 | -$8,000 | -$48,000 |
| 7 | 0 | $0 | -$8,000 | -$56,000 |
| 8 | 0 | $0 | -$8,000 | -$64,000 |
| 9 | 0 | $0 | -$8,000 | -$72,000 |
| 10 | 0 | $0 | -$8,000 | -$80,000 |
| 11 | 0 | $0 | -$8,000 | -$88,000 |
| 12 | 0 | $0 | -$8,000 | -$96,000 |

- **Year 1 operating profit: -$96,000** on $0 of revenue.
- After the $0 startup spend: -$96,000.
- Startup money earned back: not within year 1.
- Cash you need before it pays for itself: **$96,000**.

### What if

| scenario | margin at plan | break-even a day | year 1 profit |
| --- | ---: | ---: | ---: |
| Base plan | -inf% | 1 | -$96,000 |
| Price -10% | -inf% | 1 | -$96,000 |
| Volume -20% | -inf% | 1 | -$96,000 |
| Unit costs +15% | -inf% | 1 | -$96,000 |

### Red flags

- Year 1 loses money on operations (-$96,000).
- The startup spend is not earned back within year 1.

## Marketing

No segment on the panel bought. Security leads, engineering leads, and founders all came back at 0% (`panel/results.md`, seed 11026, offer retest). There is no "segment that buys most." The campaign below does not invent one, and it does not spend to acquire a customer the panel valued at zero purchases.

### Positioning

Three lines. None of them is a claim a buyer has confirmed.

1. For a security lead at a Postgres fintech who is tired of a ticket that cannot name the column, Fourteen-Day Replica is the install that masks those columns and hands back a PDF in 14 days, unlike a six-figure platform and unlike a view you maintain yourself.
2. For an engineering lead whose analyst is waiting on a column, Fourteen-Day Replica is the 24-hour approval on one replica, unlike a shared login.
3. For a founder who will not take a sales cycle, Fourteen-Day Replica is a $24,000 year with the founder on the install, unlike Immuta, Satori, Apono, or P0.

**Use none of them in public until a company has finished the 14 days.** Line 1 is the closest to the gap in `competitors.md` (masking plus a short approval plus a PDF, for a team that will not buy Immuta and will not maintain views). The panel still refused it, mostly on trust: token login, self-host, no reviews. Line 1 over-claims if it is printed before that trust exists.

### Channels

Do these two. Do not buy ads.

| Channel | Why | Cost | How you know |
| --- | --- | --- | --- |
| Direct note to a security or compliance lead at a Postgres company of about 50 to 500 people | That is the person in `customer.json`. The panel's flip conditions were a questionnaire, SSO, and a contract they can read. A note can carry the questionnaire. An ad cannot. | Your time. $0 media. | A reply that asks for the security page, or a no that names the reason. |
| A single web page with the $24,000 price, the 14-day terms, and the storage note | P010 would not talk without a price. The page is the price. | A domain if you do not have one. Not quoted. | A paid invoice. A visit is not a result. |

Not doing, and why:

- Paid search and paid social. The most the panel says you can pay for a customer is **$0**, because first-month purchases were 0. Contribution on a paying client-month is $1,500 (`cfo.md`), which is $18,000 over a year if they stay and the refund reserve holds. That ceiling applies only after someone pays. It is not a budget.
- Instagram, TikTok, local creators. This buyer does not discover a database control on those surfaces in anything the pack found.
- A launch-week discount. `pricing.md` has no discount. A lower price was the thing Offers said would make this a commodity.

### The 30 days

There is no public launch date. These dates are the test in `launch.md`, from 13 October 2026 through 10 November 2026. If nobody pays, stop. Do not continue the calendar.

| Day | Date | What goes out |
| --- | --- | --- |
| −14 | Mon 13 Oct | Page is up: $24,000, 14-day terms, storage note, five-company cap. No ads. |
| −13 | Tue 14 Oct | List 20 companies that match the customer line. Names from people you can actually email. |
| −12 | Wed 15 Oct | Send 5 notes. Hook 1. |
| −11 | Thu 16 Oct | Send 5 notes. Hook 2. |
| −10 | Fri 17 Oct | Read replies. Write down the objection in their words. |
| −9 to −7 | 18–20 Oct | No send. Fix the security note if a reply asked a question the note does not answer. |
| −6 | Wed 21 Oct | Send 5 notes. Hook 3. |
| −5 | Thu 22 Oct | Send 5 notes. Hook 4. |
| −4 | Fri 23 Oct | Stop sending if you have a call. Take the call. |
| −3 to −1 | 24–26 Oct | Office hours for one install rehearsal on the demo replica. Not a customer claim. |
| 0 | Tue 27 Oct | If a company has agreed to pay, start their 14 days. If not, this is not a launch day. Publish nothing that says you launched. |
| +1 to +16 | 28 Oct–12 Nov | One install, or silence. A weekly note to yourself: replies, calls, invoices. |

The "launch week offer" is the Fourteen-Day Replica at $24,000, ending at five companies or 11 January 2027 (90 days after 13 October), whichever is first. It is not a sale price.

#### Ten hooks

For a note or a page headline. Not for an ad. Panel sentences are research and are not quoted as customers.

1. The price is $24,000 for one Postgres replica for a year. (Answers the missing price.)
2. If the evidence PDF is not done in 14 days, you are not charged. (The guarantee.)
3. Your rows stay in your database. (The storage note.)
4. Columns that look like names, emails, and account numbers start masked. (The product.)
5. A column opens for at most 24 hours, and only after a second person approves. (The grant.)
6. You host it. Login is a token, not your company SSO. That is on the page, not in a follow-up. (Trust, said plainly.)
7. The first five installs are done with the founder. Then the offer stops. (Real cap.)
8. This does not replace Immuta. It is one replica and a PDF. (The gap, without pretending to be the platform.)
9. A ticket queue can stay. This does not connect to it yet. (Habit, without a false promise.)
10. Postgres only. If you are leaving Postgres this year, do not buy this. (Timing.)

When there is nothing new to say: show the storage note, the refund sentence, and the list of what is not included. Do not post a customer story you do not have.

### Budget and the numbers to watch

Budget: **$0** for media. The draw in `numbers.json` is not a marketing budget. Taking it before a paid company is the $96,000 hole in `cfo.md`.

Most you can pay to win a customer, from the panel's purchases (0) times contribution: **$0**. From a paying year, ignoring the panel: 12 × $1,500 = **$18,000** of contribution before the draw. Do not spend that in advance.

Watch weekly:

| Number | Change something when |
| --- | --- |
| Replies that ask a question the page does not answer | The same question twice. Add it to the storage note. |
| Calls held | Still zero after the 20 notes. Stop, and change the product (SSO or "do not sell"), not the headline. |
| Invoices paid | Zero on 10 November 2026. Do not start the draw. Do not buy ads. |

Not legal or advertising advice. Do not claim a SOC 2 report, a customer logo, or a day-count you have not measured.

## Brand

The working name SuperBase should not be the customer-facing name. Checked on 11 October 2026, from public pages, not from a lawyer:

- [superbase.com](https://www.superbase.com/) is Superbase Software Ltd, a database product ("Pioneers in Database Management Systems"). Their shop lists Superbase NG from £0 to £400.
- [superbase.co](https://superbase.co/) is Superbase Creative, a design studio in Boise, using a ™ mark on the page.
- A public index, not the USPTO itself, reports word mark SUPERBASE registered 21 July 2020 to Superbase Limited Company, Boise: registration 6107501 (serial 88755082) for video and multimedia production, and registration 6107503 (serial 88755088) for graphic design services. Confirm both on the [USPTO trademark search](https://tmsearch.uspto.gov/). Classes are not software-for-banks. A lawyer says whether that still blocks you.
- [supabase.com](https://supabase.com/) is the hosted Postgres company. One letter away. Their own post says they looked at superbase.com and did not get it: [supabase.com/blog/supabase-dot-com](https://supabase.com/blog/supabase-dot-com).

Nothing below is registered. A trademark lawyer confirms it. Domains and handles for the candidates were not purchased and were not all looked up. Check before you care about one.

### Ten names

| Name | What it says out loud | On a 32px icon | Risk |
| --- | --- | --- | --- |
| SuperBase | The current repo name. Sounds like a database. | Two syllables, generic. | Taken, in several places, including a database company and a near-name of Supabase. |
| Fourteen-Day Replica | The offer, not a company. Clear, long. | Does not fit an icon. | Fine as the offer name. Weak as the company. |
| Grantline | A line you cross to open a column, then the line closes. | A short rule. | May collide with other "grant" products. Unchecked. |
| Mask Ledger | The mask and the record. Plain. | A ledger line. | "Ledger" is crowded in fintech. |
| Column Warrant | Permission for a column, in writing. | A stamp. | Sounds legal. You would have to mean it. |
| Kept Column | The column stays masked unless opened. | A hidden cell. | Soft. Easy to misspell as "kept." |
| Rowreason | Every open column has a reason. | A small R. | Invented. Easy to mishear as "raw reason." |
| Unmask Desk | Where the request is approved. | A desk. | "Unmask" is the scary word. Some buyers want the mask, not the unmask. |
| Clearhold | Hold the data clear of the person who asked. | Two words run together. | Vague. |
| Pii Pause | Personal data stays paused. | Pause mark. | Jargon. "PII" is not how every buyer talks. |
| Replica Receipt | You get a receipt for the replica. | A slip. | Long. Sounds like a payment receipt. |

### Shortlist

1. **Grantline.** Closest to the one job the board asked for: a named grant that ends. Check USPTO class 42 (software), CIPO, EUIPO, and UKIPO, plus grantline.com and the handle @grantline.
2. **Column Warrant.** Closest to the evidence pack. Check the same registers. The word "warrant" may be a regulated term in some places. Ask the lawyer.
3. **Mask Ledger.** Closest to the audit. Check the same registers. Avoid if a payments company already sits on it.

Official searches the founder runs:

- United States: [https://tmsearch.uspto.gov/](https://tmsearch.uspto.gov/) — class 42, computer software for database security.
- Canada: [CIPO trademark search](https://ised-isde.canada.ca/cipo/trademark-search/srch) — the product classifies Canadian social insurance numbers, so Canada matters even if the company is elsewhere.
- European Union: [https://euipo.europa.eu/eSearch/](https://euipo.europa.eu/eSearch/)
- United Kingdom: [https://www.gov.uk/search-for-trademark](https://www.gov.uk/search-for-trademark)

Handles to check by hand: Instagram, X, LinkedIn, YouTube, GitHub. This buyer is on email and LinkedIn more than TikTok. GitHub matters because the install is software.

Do not use a name close to Immuta, Apono, P0, Satori, Cyera, or Supabase.

### Promise, tagline, voice

**Promise.** You can see which sensitive columns were opened, by whom, for how long, and you can hand that to a reviewer. Rows stay in your database.

Taglines:

1. The column stays masked until someone approves it.
2. A PDF of who saw what, within 14 days, or you do not pay.
3. One Postgres replica. Masked unless opened.

Use 2 only if the guarantee is real. Use 1 as the default. It does not mention a day-count.

**Voice.** Plain, specific, unwilling.

- Plain. Do: "Login is a token you set." Don't: "enterprise-grade identity."
- Specific. Do: "24 hours, then it closes." Don't: "just-in-time access for the modern stack."
- Unwilling. Do: "Postgres only. No SSO yet." Don't: "and so much more."

Before, from the first pitch: "The decision in front of you is whether you would sign a one-year design-partner contract this quarter."

After: "One Postgres replica, $24,000 for the year. If the PDF is not done in 14 days, you do not pay."

### The look

A brief, not a finished logo.

- **Ink** `#1C1917` for text. Job: the record, the table, the PDF.
- **Paper** `#F7F5F2` for the page. Job: a document, not a dashboard toy.
- **Stamp** `#9F1239` for the one warning (masked, expired, refund). Job: the thing that must not be missed.

Contrast: `#1C1917` on `#F7F5F2` is dark on light and clears WCAG AA for body text. `#F7F5F2` text on `#9F1239` does not. Never put the paper colour as type on the stamp. Use ink on stamp, or stamp as a small mark beside ink text.

- **Type.** [Source Serif 4](https://fonts.google.com/specimen/Source+Serif+4) for the promise. [Source Sans 3](https://fonts.google.com/specimen/Source+Sans+3) for the product UI and the PDF. Both are open, from Google Fonts, SIL Open Font License. No paid face.

- **Logo.** A wordmark in Source Serif. It has to read at 32px and at the top of the PDF. No shield, no lock, no mascot. Do not draw a database cylinder. Concepts are not a logo until a designer finishes one. None were generated here.

### First five touchpoints

1. **The page.** Price, 14-day sentence, storage note, and the list of what is missing (SSO, hosting, a second database).
2. **The install call.** The founder shares a screen. The buyer sees their own columns masked. No slide deck first.
3. **The receipt.** An invoice for $24,000 that restates the refund. Not a "was" price.
4. **The first PDF.** Inventory, access log, approvals. This is the brand the reviewer sees. If the PDF is ugly, the product is ugly.
5. **The reply when it fails.** If day 14 passes without the PDF, the refund note goes out the same day. That reply is the guarantee. A slow reply breaks it.

Positioning this matches: the document, not the platform. See `marketing.md`. Do not look like Immuta. Their page is a wide enterprise story. This one is a one-page contract.

## Operations

How Fourteen-Day Replica runs on the first day a company pays. The country of the company was not set. Where a permit depends on the country, the link is the place to confirm it. This is not legal advice.

### The day

Customer-visible steps are marked.

1. Read the security note the buyer was sent. Confirm the replica host, the port, and who approves.
2. Open the install call. (Customer sees this.)
3. They run Docker Compose in their network. You do not take a copy of their rows.
4. Connect the read replica. The password is stored encrypted in their SuperBase database.
5. Start the scan. Wait until it finishes or fails. If it fails, read the job error and retry. Do not tell them it worked.
6. Open the inventory with them. Write down columns the scan missed and columns it marked that they say are not sensitive. (Customer sees this.)
7. Have a second person approve one unmask. Confirm it expires. (Customer sees this.)
8. Export the PDF. Send it in the same call if it is ready. (Customer sees this.)
9. Write the day-14 date on the invoice notes.
10. Close the call. The next day, check the grant expired and the audit line exists.
11. On day 14, either they have the PDF or you send the refund.

### Suppliers

| Need | Who | Public price | What to do |
| --- | --- | --- | --- |
| The software | This repo, run by the buyer | No license fee inside the product | They already have it if they are installing from the repo. A paid contract is separate. |
| Card or invoice collection | [Stripe](https://stripe.com/pricing) | The page read on 11 Oct 2026 showed euro card rates (1.5% + €0.25 for EEA domestic) and no monthly fee on standard pricing. US card rate was not on that page. | Get the rate for the country you incorporate in. Until then, `numbers.json` uses $0 processing and assumes a wire. |
| Code host | [GitHub pricing](https://github.com/pricing) | Not copied here. Confirm the plan you need. | A quote if the free tier is not enough. |
| Pilot contract | A lawyer in the country you incorporate | No quote | Open question. Not in the $96,000 cash figure. |
| Insurance | A broker | No quote | Open question. Cyber and professional liability, before the first replica. |
| Founder time | The founder | $8,000 per month draw is an **estimate** | See `cfo-sources.md`. |

No variable cost in the model changed from a supplier quote. The $500 refund reserve is an estimate, not an invoice.

### People

One person, the founder.

| Week | Hours | Work |
| --- | --- | --- |
| Before anyone pays | 10 | The page, the security note, 20 emails. No draw required for this. |
| A paid install week | 15 | Rehearsal, the call, the missed-column list, the PDF, day-14 check. |
| A quiet month (panel ramp) | 0 on customers | Do not staff a rota for customers who have not paid. |

Wage: no wage was quoted. The $8,000 draw is not a payroll calculation. Employer taxes, on top of a wage, depend on the country. An accountant has to add them. They are not in `numbers.json`.

Capacity used in the model: about 4 hours a month per live company after install, about 60 hours available, about 15 companies. That is an estimate. Five simultaneous first installs is the offer cap because the first week is 15 hours each, not 4.

### Routines

**Open a new company.** 1. Invoice, or do not start. 2. Send the storage note if they do not already have it. 3. Book 90 minutes. 4. They create the replica user. You never ask for the primary password. 5. Scan. 6. One approval. 7. PDF. 8. Write the miss list.

**The service.** 1. They request in the product. 2. The approver decides in the product. 3. You are not on that path unless the install is unfinished. Slack is a skeleton. Do not tell them to approve in Slack.

**A complaint.** 1. Write their sentence down. 2. If it is "the PDF is late," check the date. If day 14 has passed, refund. 3. If it is "you masked the wrong column," fix the rule with them and write it in the miss list. 4. Do not argue them into staying.

**Close the day.** 1. Grant expired or not. 2. Audit line present or not. 3. Note for tomorrow.

**Weekly.** 1. Count live companies, invoices, and refunds. 2. If refunds are running hotter than 25%, stop selling and change the guarantee before the next signature. 3. Re-run the CFO tool with the real claim rate.

### Tools

The smallest set.

| Tool | Why | Price |
| --- | --- | --- |
| The product itself (API, web, CLI, Postgres metadata) | It is the operation. | Their hosting, not yours. |
| Email | The 20 notes and the refund. | Whatever the founder already pays. Not quoted. |
| A bank account in the company's name | The $24,000 has to land somewhere that is not a personal account once a company exists. | Bank fees not quoted. |
| Stripe, only if they will not wire | Card pay. | See above. Not in the model until the country is chosen. |
| A spreadsheet | Live companies, day-14 dates, refunds. | None. |

No point of sale. No scheduling product until two installs overlap.

### Licences, permits, insurance

Location was not decided. Confirm every line with the authority. Not legal advice.

| Item | Where to confirm |
| --- | --- |
| If Canada: federal corporation, or a province | [Corporations Canada](https://ised-isde.canada.ca/site/corporations-canada/en) |
| If Canada: business number and GST/HST | [Canada Revenue Agency](https://www.canada.ca/en/revenue-agency.html) |
| If the United States: state LLC or corporation | The secretary of state for the state you pick. No state was picked. |
| If the United States: EIN | [IRS EIN](https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number) |
| Privacy obligations if you store audit data about their employees | A privacy lawyer in that country. You store grants and audit events, not their customer rows. That is still personal data about the approver. |
| Trademark | The searches in `brand.md`. |
| Insurance | A broker. Before the first production replica. |

No food permit, no sign permit, no city licence for a shop. Those do not apply.

### Risks

| Risk | Likelihood | Damage | Plan |
| --- | --- | --- | --- |
| Nobody pays (the panel's result) | High, until a real test says otherwise | The year is the draw, $96,000, if you take it | Do not take the draw until invoice one. Kill line in `launch.md`. |
| The scan misses a column they care about | Unknown. Not measured. | They do not trust the mask. Refund. | Write the miss on the first call. Do not claim a detection rate. |
| Token login fails their questionnaire | High. It was the top panel objection. | No sale, or a sale you should not have taken | The storage note says it. If they need SSO, do not sign. |
| Refund rate above 25% | Unknown | Contribution falls. At 100% the $24,000 comes back. | Stop new sales. Re-run `unit_economics.py` with the real rate. |
| Founder is the only person who can install | Certain at the start | A sick week misses a day-14 | Cap at five. Do not book two installs in one week. |
| Buyer has no read replica | Medium | You cannot start the 14 days | The guarantee clock starts at a reachable replica, not at signature. Say that in the invoice. |
| Docker or the network blocks the install | Medium. The product has already needed host networking work in development. | Day 14 fails | Rehearse once on a clean machine before the first paid call. |
| A copy from Apono, P0, or Immuta | Medium over a year | The gap closes | Do not spend as if the gap is durable. See `competitors.md`. |
| superbase.com confusion | Certain if you keep the name | Support mail and trust go to the wrong company | Use a name from `brand.md` after the searches. |
| You store more than you said | Low if the build holds | The storage note becomes false | Read what the metadata database actually keeps before the note is sent. |

No supplier price replaced a number in `numbers.json`. The CFO does not need a re-run for a new quote. The refund rate, the draw, and any future lawyer's bill do.

## Launch plan

Do not open. Run one paid test first. The panel, twice, was 0 buy out of 20 (seed 11026). The $8,000 monthly draw is the large cost in `numbers.json`. It stays off until the test clears.

### The test

**What.** A page with the price and a wire or invoice, plus twenty personal notes to security or compliance leads at Postgres companies of about 50 to 500 people. Not ads. Not a free pilot.

**Price on the page.** $24,000 for one year, one replica. Fourteen-Day Replica terms from `offer.md`.

**Success line, written before the test.** At least **one company pays $24,000** by **10 November 2026**. A reply, a call, or a "looks interesting" does not count.

**Against the panel.** The panel's buy rate was 0%. One paid company in twenty notes would already be ahead of the panel. Zero paid companies means trust the buyers you wrote to, not a third simulated panel. Go back to the product (single sign-on, or a decision not to sell), not to a new headline.

**What you do not sign before the test.** A lease, an insurance binder you cannot cancel, a lawyer's full formation package, or the founder draw. The page and the twenty notes are the spend.

### Countdown

Today is 11 October 2026. There is no public launch date. The dates below are the test. A public open, if the test hits, is the following Monday after the PDF exists: that date is not knowable yet. Earliest sketch, only if someone pays in the week of 27 October and the PDF lands inside 14 days: **16 November 2026**. If the test misses, that date is cancelled.

| Week | Deadline | Owner | Work |
| --- | --- | --- | --- |
| 13–17 Oct | Fri 17 Oct | Founder | Page with price, terms, storage note. Twenty names. First ten notes sent. |
| 20–24 Oct | Fri 24 Oct | Founder | Second ten notes. One rehearsal install on the demo database. |
| 27–31 Oct | Fri 31 Oct | Founder | If someone has paid, their 14 days start. If not, no announcement. |
| 3–7 Nov | Fri 7 Nov | Founder | Mid-test: count invoices. Still zero means the last week is for listening, not for a discount. |
| 10 Nov | Tue 10 Nov | Founder | Success line. One paid company, or stop. |

Critical path: the storage note has to be true before the first email, and the rehearsal install has to work before the first paid call. If either slips, move the success date by the same number of days. Do not shorten the 14-day promise to catch up.

Legal and money: do not incorporate as a step on this path unless a buyer requires an entity to pay. If they do, that buyer is the reason, and the links in `ops.md` are the checklist. Brand: do not print SuperBase on the page. Use "Fourteen-Day Replica" until a name in `brand.md` clears the searches. Marketing: the calendar in `marketing.md` is this same window. Team: one person. No hire. Soft open: the rehearsal on the demo replica is the only friends-and-family. It is not a customer.

### If a company pays: the first install day

Not a public launch hour. A call.

| Time | Who | What |
| --- | --- | --- |
| Before | Founder | Invoice paid. Replica address in hand. Approver named. Clock start written down. |
| 0:00 | Both | Storage note read aloud. Token login said out loud. |
| 0:15 | Buyer | Replica user created. Not the primary password. |
| 0:30 | Both | Compose up. Connection saved. |
| 0:45 | Both | Scan started. |
| When it finishes | Both | Miss list. One approval. PDF. |
| If the scan is still running at the end of the hour | Founder | Book the next morning. The clock does not pause for silence. It pauses only if the replica is unreachable, and you write that down. |
| Day 14 | Founder | PDF in their hands, or the refund the same day. |

If the call breaks: say so, write the time, and do not tell them the guarantee is met. The risk register in `ops.md` covers a failed scan, a missing replica, and a sick week. One install at a time.

### The first 30 days after a paid company

Only starts when the success line is met. Until then, the only weekly number is invoices, and the trigger is zero.

| Day | Question | Change if |
| --- | --- | --- |
| 7 | Is the PDF done? Did the grant expire? What did the scan miss? | PDF missing and the replica was reachable. You are inside the refund. Say so. |
| 14 | Did they pay and keep it, or did you refund? | Refund. Stop the next sale until you know why. Re-run the CFO with the real claim rate. |
| 30 | Would they introduce a second company? Did an auditor use the PDF? | No, and no second conversation. Do not hire. Do not add a database. |

Weekly operating number, once there is a customer: active companies against **5.33**, the break-even in `cfo.md`. Under that, with the $8,000 draw turned on, the month loses money. Marketing number: replies and invoices, from `marketing.md`. A second company is not required for the test. It is required before the draw is safe.

_The panel is simulated buyers and the numbers are projections from your inputs. Confirm demand with real customers and costs with real quotes before you spend. Not financial, legal or tax advice._
