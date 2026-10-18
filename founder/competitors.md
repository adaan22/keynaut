# Competitors: SuperBase for Data Access

Read on 11 October 2026 from public pages. Prices are copied from those pages. Where a vendor does not publish a dollar amount, that is stated. No rating is filled in unless the page itself gives one.

## Who is there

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

## Price range

For an annual contract a buyer can see without a sales call, on the four direct access products, the listed figures are $5,000 (P0, 100 users, 12 months), $58,800 (Apono, 12 × $4,900 for 100 users), $70,000 (Satori Base), $96,000 (Immuta, 960 Units), and $150,000 (Satori Business).

- Lowest: **$5,000**
- Median: **$70,000**
- Highest: **$150,000**

These are not the same unit. P0's other listed dimension is $50 per user per month. Immuta's GSA connector price, as copied by [DataTrail](https://datatrail.ai/blog/immuta-pricing) from the US schedule it read on 14 September 2026, is $98,740.55 per year per connector plus $493.70 per Access User. Cyera's $50,000 floor is for up to 25TB of discovery, a different job. Do not treat the median as a price SuperBase should copy.

## Positioning map

Axes that matter to a 50-to-500-person Postgres buyer: **how much of the estate the product covers** (one database versus cloud, warehouses, and agents) and **how much of the work the buyer still does** (self-installed scripts versus a vendor platform with a sales cycle).

- High coverage, vendor does the work: Immuta, Satori, Cyera. Six-figure or quote-only. Aimed at banks, pharma, and multi-platform estates. Immuta's homepage names JPMorgan, General Motors, Roche, and others.
- High coverage of access paths, still a vendor platform: Apono (200+ integrations, PostgreSQL included) and P0 (cloud, SaaS, databases, Slack). Published contracts start lower than Immuta on the pages above, and still assume an identity provider and a rollout.
- Low coverage, buyer does the work: Postgres views and a ticket queue. Price is staff time. No timer, no evidence PDF, no default classification.

SuperBase, as built, sits with the last group on coverage (Postgres only, self-hosted Docker, no SSO) and claims the first group's outcome (masked columns, a timed unmask, an evidence pack). That seat is empty in this map only if the buyer refuses both a six-figure platform and a homegrown view. It is not empty if they will accept Apono or P0 for the access half and skip column masking.

## Complaints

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

## The gap

Nobody in the public pages above sells a **self-hosted, Postgres-only** loop whose whole product is: classify a short list of sensitive columns, mask them, unmask for at most 24 hours after a named approval, and hand over a PDF evidence pack, at a price a 50-person company can see on a website.

What they do sell:

- Immuta and Satori already do masking, requests, and audit, for a broader estate, at a published floor of $70,000 to $96,000 a year.
- Apono and P0 already do just-in-time Postgres access with Slack and automatic revoke. Apono's PostgreSQL page says it discovers instances, tables, schemas, and roles. It does not, on that page, say it classifies column values and masks them before a query returns.
- Postgres already hides columns in a view, with no product to buy and no evidence pack.

The gap that the evidence supports is narrow: **column masking plus a short approval plus an export, for a team that will not buy Immuta and will not maintain views.** It is not "nobody does data access." If the buyer will buy Apono or P0, the gap shrinks to masking and the evidence PDF. If they will buy Immuta, the gap shrinks to price, Postgres-only scope, and install effort. Those are not ten-times product gaps. They are a smaller package.

## The threat

Apono or P0 can add column masking, or Immuta can publish a Postgres-only package with a list price. Both already have Slack, identity, and an audit trail. A copy of SuperBase's current loop (scan, mask, 24-hour grant, PDF) does not require their distribution, but they already have the buyer. The faster copy is a feature on a product the buyer already evaluated, not a new startup.

Market size for "50-to-500-person fintech and accounting-technology companies on Postgres" was not found in these pages. It stays an open question. Do not treat the logos on Immuta's homepage as that market. Those are large enterprises.
