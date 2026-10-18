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
| trust | 11 | "I would send the security questionnaire and stop. I cannot tell who you are, where the classifications and the audit are hosted, or which subprocessors touch them, and I am not installing an unknown stack next to a production replica." (P003) · "I read the complaints before I believe a page like this, and there is nothing to read, because you are still on the first five installs. I am not putting column access to customer data on a token login I cannot check against anyone else's experience." (P005) |
| habit | 5 | "Production access already goes through a ticket or a shared login, and that is the process I will walk into the bank review with. I am not standing up a second grant path, on a token, for one replica." (P001) · "Our current tickets are ugly and they already get us through the customer security questionnaire every quarter. I am not paying $24,000 to host a founder install on one replica for a process that is good enough." (P002) |
| timing | 3 | "I already have Immuta, Apono, P0, or Satori on a short list or in a renewal, and that is the purchase I am in the middle of. I am not signing a separate $24,000 year for one replica while that is still open." (P007) · "We're going to outgrow Postgres-only, and $24,000 for a year on one replica lands right as that happens. My analysts ask for a column and wait, and a grant that dies in 24 hours keeps that wait in place." (P011) |
| convenience | 1 | "Analysts ask me for a column and wait, and a grant that closes itself in a day is the only part of this that fits that week. You and I would install it, I would still host it, and I do not have a person to run another security tool." (P004) |

## Why they buy

| reason | buyers | in their words |
| --- | ---: | --- |

## What would flip a no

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
