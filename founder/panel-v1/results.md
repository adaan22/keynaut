# Buyer panel: SuperBase for Data Access

**0 buy · 20 pass** (0% buy) out of 20 simulated buyers. Seed 11026, so the same cards can be dealt again.

These are simulated buyers, not customers. Use this to find objections and weak spots, then confirm the big ones with real people before you spend.

## By segment

| group | buyers | buy rate |
| --- | ---: | ---: |
| Head of data or engineering | 7 | 0%  (thin) |
| Security or compliance lead | 8 | 0% |
| Founder or CTO at the smaller end | 5 | 0%  (thin) |

## By buying behaviour

| group | buyers | buy rate |
| --- | ---: | ---: |
| Loyal to the current ticket queue | 3 | 0%  (thin) |
| Compares the AWS Marketplace price | 3 | 0%  (thin) |
| Will not buy without a security review | 4 | 0%  (thin) |
| Reads the reviews first | 3 | 0%  (thin) |
| Already talking to a bigger vendor | 3 | 0%  (thin) |
| Wants analysts unblocked this week | 4 | 0%  (thin) |

## By income

| group | buyers | buy rate |
| --- | ---: | ---: |
| $217,000 and up | 7 | 0%  (thin) |
| $190,000 to $217,000 | 7 | 0%  (thin) |
| under $190,000 | 6 | 0%  (thin) |

## Why they pass

| reason | buyers | in their words |
| --- | ---: | --- |
| trust | 8 | "I am not installing an unknown stack next to production. I send a security questionnaire and this stops on the first page: no company identity, no hosting, no subprocessors, and login is a token I set instead of our SSO." (P003) · "I start with the reviews, and there are none, so I have nothing to trust. I am not going to learn the failure mode by signing on as the design partner for our replica." (P005) |
| habit | 7 | "Production access already goes through a ticket or a shared login, and that is the story I will take into the bank review. I am not standing up a second approval path for one replica in the same quarter." (P001) · "Our tickets for this access are ugly and they already get us through the customer security questionnaire. I am not installing something next to Postgres or signing a design-partner contract this quarter for a process that is good enough." (P002) |
| price | 2 | "There is no price, so this is not a real offer. I look up the AWS Marketplace fee and the public contract before I take a call, and I will not sign a one-year design-partner contract this quarter on a number I have not seen." (P010) · "There is no annual fee, so I will not sign a one-year design-partner contract. My analysts are waiting on a column this week, and a blank offer does not get them unblocked." (P018) |
| need | 2 | "Someone on my team is waiting on a column this week, and a one-year install that only talks to Postgres leaves that wait in place the moment we add another database. We are going to outgrow Postgres-only, so I will not make grants, masks, and the audit file depend on this replica." (P011) · "I get through the customer security questionnaire every quarter with the access story we already have, and a six-figure platform already does column masking if a customer ever makes that the question. A design-partner year on one replica does not fill a hole I have this quarter." (P015) |
| convenience | 1 | "My analysts ask for a column and wait, and a grant that ends in a day is the only part of this that matches that. I would have to install it and keep it running, and I do not have a person for another security tool." (P004) |

## Why they buy

| reason | buyers | in their words |
| --- | ---: | --- |

## What would flip a no

- If the request and the approval stayed in the ticket queue I already use, so nobody new had to own it.
- If a customer rejected our questionnaire because tickets are not a column inventory and an access log, and this was a normal annual contract on AWS Marketplace with our SSO and a public contract I can read before anyone calls, I would buy it for the one replica.
- A named company that answers identity, hosting, and subprocessors on my questionnaire, and replaces the shared token with our SSO.
- Host it and sign it in with our SSO, so nobody on my team has to run it, and let me read the complaints from two fintechs my size before I pay.
- A pattern of reviews from security leads at fintechs my size, complaints included, that made this the better buy than the six-figure platform for one Postgres replica.
- If the grant stayed in the ticket queue I already use and there was nothing new to install next to the database.
- If the vendor already on my short list walked away and this logged in through our company SSO, I would sign for the one replica.
- If the platform I am already evaluating cannot land before the review, and login is our company single sign-on.
- Company single sign-on so every request and approval is a named person, plus a questionnaire that states hosting and every subprocessor in plain language.
- Publish the one-year fee and the contract on AWS Marketplace for one replica, at a number I can compare before anyone calls me.
- If the column grant and the audit export covered the databases we add when we outgrow Postgres-only, I would sign this quarter and clear the request that is waiting.
- If the analyst who asked this morning had those columns today, and the log showed their own company login, I would pay for the year.

20 buyers gave all four price answers. Run founder-pricing's van_westendorp.py on the answers folder.
