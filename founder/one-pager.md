# Fourteen-Day Replica

**Verdict: Not yet.** From `compile.py`, not from a rewrite. Two checks fail: year 1 operating loss of $96,000, and 0 of 20 simulated buyers (the bar is 25%).

## Problem

A fintech or accounting-technology company on Postgres lets people see production columns through a ticket or a shared login. The audit cannot name the column, the mask, or the hour it was open.

## Customer

The person who can buy a security tool at a company of about 50 to 500 people that already runs Postgres.

## Offer and price

Fourteen-Day Replica. One Postgres replica, masked by default, a column open for at most 24 hours after a second person approves, a PDF of the inventory and the access log. $24,000 for the year ($2,000.00 a client-month in the plan). If the PDF is not done within 14 days of a reachable replica, the amount paid is returned. The buyer hosts it. Login is a token, not their company single sign-on. First five companies.

## Numbers

Same figures as the compiled plan:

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

The break-even line is the compiler rounding 0.1778 client-months a day up to 1. That 0.1778 is 5.33 active companies, which is under the capacity of 0.5 a day (15 companies), so the capacity check passes. The year still loses $96,000 because the ramp is zero. Each client-month earns $1,500.00 before the draw.

## Evidence

- Panel, twice, seed 11026: 0 buy · 20 pass. A price and a refund removed the "no price" objection and did not create a buyer. Top remaining reason: they will not install an unknown stack, and they will not trust a token as the name on the audit.
- Competitor gap: public contracts for Immuta, Satori, Apono, and P0 start at $5,000 and run through $150,000 a year, for broader products. Nobody on those pages sells this exact Postgres-only PDF loop. That is a narrow gap, and those vendors can add it.
- Real test: not run. Success line is one paid company by 10 November 2026.

## What the money is for

Nothing, until that company pays. The $96,000 is twelve months of an $8,000 draw with zero customers. It is an estimate, not a quote. Legal and insurance are extra and unquoted.

## The ask

Do not fund the draw. Fund a week of the founder's time to put the price and the storage note on a page and write twenty notes. If no invoice exists on 10 November 2026, stop.

The panel is simulated. The numbers are projections from those inputs. Real customers and real quotes confirm them. Not financial, legal, or tax advice.
