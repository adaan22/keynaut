# Pricing: SuperBase for Data Access

The founder had not set a price. These figures are what to test. They are not a published list price, and the panel is simulated.

## The price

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

## The ladder

Two rungs, both inside the range. There is no third rung: the product does not yet have a second replica, hosting, or SSO to charge more for.

| Rung | Price | What they get | Why step up |
| --- | --- | --- | --- |
| Bargain test | $15,000 per year | The same software, email only, no install session | The median "bargain" answer. Needs about 6.4 active companies to cover the $8,000 draw. |
| Indifference test | $24,000 per year | Same software, plus the founder on the install until the first evidence PDF, plus the 14-day result in `offer.md` | Near the IPP. Needs 4 active companies. This is the price in the offer. |

## The opening offer

Not a discount. The first five companies this quarter get the founder on the install, and if the evidence PDF is not done within 14 days of a reachable replica, the contract ends and the amount paid is returned. Five is the cap because one person is doing the installs (`cfo-sources.md` capacity note). It ends when the fifth company signs, or 90 days after the price is published, whichever is first. There is no "was $X" price. $24,000 would be the first price charged.

## What to test with real buyers

Two prices, same page, same offer, split by who sees it:

1. $15,000 per year.
2. $24,000 per year.

Send each price to a separate list of security or compliance leads at Postgres fintechs. Success is a paid yes, not a survey. The simulated panel's 0% buy rate means a price test can only tell you which number fails less. It cannot create demand the panel did not show.

## Price objections, as written

From `panel/results.md`. Research, not ad copy.

1. "There is no price, so this is not a real offer. I look up the AWS Marketplace fee and the public contract before I take a call." (P010)
2. "There is no annual fee, so I will not sign a one-year design-partner contract." (P018)
3. The larger pattern was not the number. Fifteen of twenty passed on trust or habit: no SSO, no reviews, and a ticket queue they already survive audits with. A published $24,000 does not answer those.
