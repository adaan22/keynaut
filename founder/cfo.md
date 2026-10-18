# Unit economics: SuperBase for Data Access

## CFO's note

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

## One client-month

| line | per client-month |
| --- | ---: |
| Price | $2,000.00 |
| Expected refunds at a 25% claim rate (estimate) on the $24,000 year, spread over 12 months | -$500.00 |
| **Contribution** (what each client-month leaves to pay the fixed costs) | **$1,500.00** (75%) |

## The margin that matters

Fixed costs: $8,000 a month (Founder draw (estimate; no wage was quoted) $8,000).

- **Break-even: 1 client-months a day.** Below that you lose money every month.
- **Profit margin at your plan** (0 a day): **-inf%** of every sale, after every cost.
- Capacity: 0.5 a day.

## Year 1, month by month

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

## What if

| scenario | margin at plan | break-even a day | year 1 profit |
| --- | ---: | ---: | ---: |
| Base plan | -inf% | 1 | -$96,000 |
| Price -10% | -inf% | 1 | -$96,000 |
| Volume -20% | -inf% | 1 | -$96,000 |
| Unit costs +15% | -inf% | 1 | -$96,000 |

## Red flags

- Year 1 loses money on operations (-$96,000).
- The startup spend is not earned back within year 1.
