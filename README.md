# U.S. Tech Monitor

**[Open the live dashboard](https://xiaowen-chen-learner.github.io/US-Tech-Dashboard/)**

When these seven companies report higher sales, how much of the increase comes from each one? I compare Apple, Microsoft, NVIDIA, Alphabet, Amazon, Meta and Broadcom using their worldwide results. The growth chart gives each company’s quarter-end date because their fiscal calendars differ. The site follows the design of my [TIC industry dashboard](https://github.com/Xiaowen-CHEN-Learner/TIC-Dashboard).

## Explore

- **Overview** compares growth, operating margins and trailing revenue. Filter the company monitor by theme, click a ticker to drill down or export the latest quarterly comparison to CSV.
- **Market performance** compares Nasdaq-100 and S&P 500 price returns. A separate chart compares stock and basket total returns with the S&P 500 Total Return Index over one, three or five years. Hover, touch or use the chart’s arrow keys to inspect month-end values. The table gives the underlying observations.
- **Company financials** contains five fiscal years and 13 reported quarters per company. Switch the charts between revenue and operating margin. The statement tables link each period to its SEC evidence.
- **[Product comparison](https://xiaowen-chen-learner.github.io/US-Tech-Dashboard/#products)** puts competing offerings side by side across six markets. Select a company to find its markets, open vendor evidence under each column, or hide shared specifications. Product selections and review dates live in `data/products.json`.
- **Earnings & news** includes dated releases, selected industry developments, a confirmed event calendar and questions for the next report. Filter by company or type.
- **Sources & method** documents coverage, fiscal calendars, calculated metrics and benchmark construction.

The first edition is dated December 4, 2026. Benchmark data ends on November 30, 2026. Each company’s figures carry their reporting date. News and calendar entries reflect what was published by the edition date.

## Local use

No dependencies or API keys are required to view the saved data.

    python3 scripts/check.py
    python3 -m http.server 8000

Then open http://localhost:8000. GitHub Pages serves the root of the main branch.

## Updating the snapshot

The website reads the JSON files in `data/`. The checks run on every push to main and every pull request. Public pages use saved data so an upstream outage does not interrupt the dashboard.

- Run `python3 scripts/refresh.py market` to collect 61 consecutive month-end observations of NASDAQ100 and SP500 from FRED. Both series use the same trading date. Chart levels rebase to 100, and price returns exclude dividends.
- Run `DATA_USER_AGENT="Research desk (your monitored contact email)" python3 scripts/refresh.py financials` from a network permitted to access SEC EDGAR. An alternative is to save the seven official companyfacts JSON documents in one folder as TICKER.json, then run `python3 scripts/refresh.py financials --input-dir /path/to/facts`. The CIKs are in `data/universe.json`.
- If an earnings release precedes its XBRL figures, add the reported quarter and an official SEC exhibit link to `data/earnings_supplement.json`. A matching filing takes precedence on refresh. Inspect differences and the income definition when a company changes its presentation.
- Check the source release before updating `data/briefing.json`, including the edition date, release links, guidance and confirmed calendar dates.
- Run `python3 scripts/check.py` and `node --check app.js` before committing the refreshed snapshots. After a push to main, GitHub Pages publishes the changes.

Financial statement inputs are in USD millions. Consolidated results follow the selected GAAP tag. A fourth quarter marked with an asterisk is calculated as the full year minus the first nine months. Minor reconciliation differences can arise from rounding.

## Buying decisions and company economics

Each product market opens with a buyer scenario. Evidence labels distinguish measured results, vendor disclosures and unavailable results. The inference worksheet prices a full serving system at matched quality, batch size and latency using the reader’s own quote and throughput. Product comparisons link to quarterly reported segments, including AWS for Trainium. Company financials reconcile the segments and corporate allocations to consolidated totals for the same period.

The overview shows all seven changes in quarterly revenue dollars versus the same quarter a year earlier. The company table places comparable FCF yield and cash capex intensity beside revenue growth. The underlying statement sources, cash period and shares by class are in `data/economics.json`. Refresh these inputs from filings when updating the edition. Cash capex uses gross purchases, including intangibles where NVIDIA combines them. Amazon’s reported net-capex definition is reconciled on its company page. For equity value, use reported common shares by class and unadjusted month-end prices, with Class B valued at Class A for Alphabet and Meta. Check for share splits between share-count and valuation dates.

Market performance includes stock and basket total returns for one, three and five years. Windows start with equal dollars per company and rebalance to 1/7 after March, June, September and December month ends. The USD S&P 500 Total Return Index provides the benchmark. After updating the FRED dates, run `python3 scripts/total_returns.py` to rebuild `data/total_returns.json` from Yahoo Finance adjusted closes. The calculation requires all eight series on every displayed date. GOOG closing prices are also retained for Alphabet’s Class C valuation. Before publishing, refresh equity inputs, validate the snapshot and check that all reporting and valuation dates agree.
