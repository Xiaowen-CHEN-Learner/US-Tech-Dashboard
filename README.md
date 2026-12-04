# U.S. Tech Monitor

**[Open the live dashboard](https://xiaowen-chen-learner.github.io/US-Tech-Dashboard/)**

A research desk for seven U.S.-headquartered tech companies. The design follows the [TIC industry dashboard](https://github.com/Xiaowen-CHEN-Learner/TIC-Dashboard). Apple, Microsoft, NVIDIA, Alphabet, Amazon, Meta and Broadcom span consumer hardware, cloud infrastructure, digital platforms and chips. Financials are consolidated worldwide results.

## Explore

- **Overview** compares growth, operating margins and trailing revenue. Filter the company monitor by theme, click a ticker to drill down or export the latest quarterly comparison to CSV.
- **Market performance** compares the Nasdaq-100 with the S&P 500 over one, three or five years. Hover, touch or use the chart’s arrow keys to inspect month-end values. The table gives the underlying observations.
- **Company financials** contains five fiscal years and 13 reported quarters per company. Switch the charts between revenue and operating margin. The statement tables link each period to its SEC evidence.
- **[Product comparison](https://xiaowen-chen-learner.github.io/US-Tech-Dashboard/#products)** puts competing offerings side by side across six markets. Select a company to find its markets, open vendor evidence under each column, or hide shared specifications. Product selections and review dates live in `data/products.json`.
- **Earnings & news** includes dated releases, selected industry developments, a confirmed event calendar and questions for the next report. Filter by company or type.
- **Sources & method** documents coverage, fiscal calendars, calculated metrics and benchmark construction.

The initial research edition is December 4, 2026. Benchmark data runs through November 30, 2026. Company dates appear beside each reported period. News and calendar entries are curated snapshots.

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
