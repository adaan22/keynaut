# Where the numbers come from

Every figure in `numbers.json` is either a panel-derived test price, a public page, or an estimate. Estimates are marked. Nothing here is a quote the founder received.

| Input | Value | Kind | Source |
| --- | --- | --- | --- |
| Unit | client-month | definition | One paying company, one Postgres replica, for one month. The annual test price is this times 12. |
| Price | $2,000 per client-month ($24,000 per year) | test price, not a published price | Near the panel's indifference price of $24,788.75 per year in `pricing-curve.md` (20 simulated buyers, seed 11026). The founder had not set a price. |
| Variable costs | $0 in the first run | choice | No country was given, so a card rate was not assumed. Stripe's public page on 11 Oct 2026 showed euro card rates (for example 1.5% + €0.25 for EEA domestic cards) and said standard pricing has no monthly fee: https://stripe.com/pricing. A wire or invoice with no processor is $0 here. Card fees would be extra and are not in the model. |
| Founder draw | $8,000 per month | **estimate** | No wage, rent, or city was given. $8,000 is a single operator's draw so the break-even is visible. It is not a market salary and not a quote. An accountant replaces it. |
| Startup | $0 | open | Incorporation, a lawyer's review of the pilot contract, a domain, and insurance were not quoted. They are not guessed. Cash in the model is only the operating hole from the draw. |
| Ramp | 0 client-months a day for all 12 months | from the panel | 0 of 20 simulated buyers would buy, and first-month purchases were 0 (`panel/results.md`). The ramp follows that. It is not a forecast of real demand. It is the panel, which the skill says to treat as an upper bound, applied here as zero. |
| Capacity | 0.5 client-months a day (15 active companies) | **estimate** | One founder, about 4 hours a month per company, about 60 hours available. Not measured. |
| Sales tax | not in the price | note | Revenue in the model is before tax. Which tax applies depends on the country. Not advice. |

The panel's buy rate is 0%. A ramp with customers in it would contradict that panel. The break-even line in `cfo.md` is the volume that would cover the draw if the price held. It is not a plan the panel supports.
