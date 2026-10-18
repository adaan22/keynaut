# Operations

How Fourteen-Day Replica runs on the first day a company pays. The country of the company was not set. Where a permit depends on the country, the link is the place to confirm it. This is not legal advice.

## The day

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

## Suppliers

| Need | Who | Public price | What to do |
| --- | --- | --- | --- |
| The software | This repo, run by the buyer | No license fee inside the product | They already have it if they are installing from the repo. A paid contract is separate. |
| Card or invoice collection | [Stripe](https://stripe.com/pricing) | The page read on 11 Oct 2026 showed euro card rates (1.5% + €0.25 for EEA domestic) and no monthly fee on standard pricing. US card rate was not on that page. | Get the rate for the country you incorporate in. Until then, `numbers.json` uses $0 processing and assumes a wire. |
| Code host | [GitHub pricing](https://github.com/pricing) | Not copied here. Confirm the plan you need. | A quote if the free tier is not enough. |
| Pilot contract | A lawyer in the country you incorporate | No quote | Open question. Not in the $96,000 cash figure. |
| Insurance | A broker | No quote | Open question. Cyber and professional liability, before the first replica. |
| Founder time | The founder | $8,000 per month draw is an **estimate** | See `cfo-sources.md`. |

No variable cost in the model changed from a supplier quote. The $500 refund reserve is an estimate, not an invoice.

## People

One person, the founder.

| Week | Hours | Work |
| --- | --- | --- |
| Before anyone pays | 10 | The page, the security note, 20 emails. No draw required for this. |
| A paid install week | 15 | Rehearsal, the call, the missed-column list, the PDF, day-14 check. |
| A quiet month (panel ramp) | 0 on customers | Do not staff a rota for customers who have not paid. |

Wage: no wage was quoted. The $8,000 draw is not a payroll calculation. Employer taxes, on top of a wage, depend on the country. An accountant has to add them. They are not in `numbers.json`.

Capacity used in the model: about 4 hours a month per live company after install, about 60 hours available, about 15 companies. That is an estimate. Five simultaneous first installs is the offer cap because the first week is 15 hours each, not 4.

## Routines

**Open a new company.** 1. Invoice, or do not start. 2. Send the storage note if they do not already have it. 3. Book 90 minutes. 4. They create the replica user. You never ask for the primary password. 5. Scan. 6. One approval. 7. PDF. 8. Write the miss list.

**The service.** 1. They request in the product. 2. The approver decides in the product. 3. You are not on that path unless the install is unfinished. Slack is a skeleton. Do not tell them to approve in Slack.

**A complaint.** 1. Write their sentence down. 2. If it is "the PDF is late," check the date. If day 14 has passed, refund. 3. If it is "you masked the wrong column," fix the rule with them and write it in the miss list. 4. Do not argue them into staying.

**Close the day.** 1. Grant expired or not. 2. Audit line present or not. 3. Note for tomorrow.

**Weekly.** 1. Count live companies, invoices, and refunds. 2. If refunds are running hotter than 25%, stop selling and change the guarantee before the next signature. 3. Re-run the CFO tool with the real claim rate.

## Tools

The smallest set.

| Tool | Why | Price |
| --- | --- | --- |
| The product itself (API, web, CLI, Postgres metadata) | It is the operation. | Their hosting, not yours. |
| Email | The 20 notes and the refund. | Whatever the founder already pays. Not quoted. |
| A bank account in the company's name | The $24,000 has to land somewhere that is not a personal account once a company exists. | Bank fees not quoted. |
| Stripe, only if they will not wire | Card pay. | See above. Not in the model until the country is chosen. |
| A spreadsheet | Live companies, day-14 dates, refunds. | None. |

No point of sale. No scheduling product until two installs overlap.

## Licences, permits, insurance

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

## Risks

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
