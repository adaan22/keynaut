# Offer: Fourteen-Day Replica

The first pitch had no price. This offer adds a price, an install done with the founder, a written note of what is stored, a refund if the PDF is not done in 14 days, and a cap of five companies. It does not add single sign-on, hosting, or a second database. Those were the things buyers said would change their minds, and they are not built.

## The problems, in the buyer's words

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

## What was kept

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

## The stack

- **Core.** For $24,000 a year, one Postgres replica is masked by default, a column can be opened for at most 24 hours after a second person approves, and you get a PDF of the inventory, the access log, and the approvals.
- **Bonus.** The founder sits the install with you until that PDF exists.
- **Bonus.** The one-page storage note, sent before signature.
- **Guarantee.** Fourteen days from a reachable read replica. Miss it, and the fee paid comes back. At a **25% claim rate (estimate, no history)**, expected refunds are $6,000 per contract, entered as **$500 per client-month**. Contribution after that is **$1,500**. Break-even rises from 4 active companies to **5.33**. If the real claim rate is 100%, the year is given back and the draw is still owed. Do not promise a rate you have not seen.
- **Scarcity.** Five companies, or 90 days after the price is published, whichever is first. One person does the installs. Not a fake countdown.
- **Name.** Fourteen-Day Replica. The company name is separate (`brand.md`).

## Value equation, 1 to 10

| Element | First pitch | This offer | What moved it |
| --- | ---: | ---: | --- |
| Dream outcome | 7 | 7 | Same outcome. The PDF and the mask were already in the pitch. |
| Perceived likelihood | 2 | 4 | A price, a dated refund, and a storage note. Still no customer result and no SSO. |
| Time to the result | 4 | 6 | Fourteen days is now a promise with a refund, not a slogan. |
| Effort and sacrifice (10 means little effort) | 2 | 4 | The founder joins the install. The buyer still hosts it and still uses a token. |

## Retest

Same 20 buyers, same seed **11026**. First pitch: **0 buy · 20 pass**. This offer: **0 buy · 20 pass**.

The price objection dropped. The first panel had 2 passes coded as price. The retest has 0. Trust went from 8 to 11. Habit went from 7 to 5. Three passes were coded as timing (already in another purchase, or about to leave Postgres).

Nothing in the buy rate moved. The skill's rule applies: the problem is the product and the market, not the wording of the offer. Buyers still asked for single sign-on, hosting, the ticket queue they already use, and reviews from companies their size. Those were refused here because they are not deliverable. Adding them to the sentence without building them would be a false offer.

Simulated buyers. The 0% is an upper bound only in the sense that models lean agreeable, and they still refused. Confirm with real people before any draw. Do not use their sentences as testimonials.
