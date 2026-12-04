"""Check the datasets that drive the published tables and charts."""
import json
import math
from datetime import date, timedelta
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
def read(name):
    return json.loads((DATA / f"{name}.json").read_text())
def require(condition, message):
    if not condition:
        raise ValueError(message)
def day(s):
    return date.fromisoformat(s)

universe = [c["ticker"] for c in read("universe")]
filings = read("financials")
require(len(universe) == len(set(universe)) == 7 and set(filings) == set(universe), "Coverage mismatch")
for ticker, history in filings.items():
    years, q = history["years"], history["quarters"]
    require(len(years) == 5 and len(q) == 13, f"Short history for {ticker}")
    for group in (years, q):
        for row in group:
            require(row["rev"] > 0 and all(math.isfinite(row[k]) for k in ("rev","op","net")), f"Invalid amount for {ticker}")
            require(row["sources"] and all(s.startswith("https://www.sec.gov/Archives/") for s in row["sources"]), f"Missing SEC evidence for {ticker}")
            require(day(row["end"]) > day(row["start"]), f"Invalid dates for {ticker}")
        for previous, following in zip(group,group[1:]):
            require(day(following["start"]) - day(previous["end"]) == timedelta(days=1), f"Period gap for {ticker}")
    for annual in years:
        periods = [r for r in q if annual["start"] <= r["start"] and r["end"] <= annual["end"]]
        if len(periods) == 4:
            for key in ("rev","op","net"):
                # Filers round individual quarters and full years to millions.
                require(abs(sum(r[key] for r in periods)-annual[key]) <= 2.5, f"{ticker} {annual['period']} {key} does not reconcile")
    for now, past in zip(q[4:],q):
        require(now["period"][:2] == past["period"][:2] and int(now["period"][-4:]) == int(past["period"][-4:])+1, f"Missing YoY comparison for {ticker}")

market = read("market")
require(len(market) == 61, "Expected five years of month ends including starting close")
for r in market:
    require(all(math.isfinite(v) and v > 0 for v in r[1:]) and day(r[0]).day >= 25, "Invalid benchmark close")
for a,b in zip(market, market[1:]):
    a,b = day(a[0]),day(b[0])
    require((b.year-a.year)*12 + b.month-a.month == 1, "Missing market month")

brief = read("briefing")
require(brief["items"] == sorted(brief["items"],key=lambda i:i["date"],reverse=True),"News must be newest first")
for item in brief["items"]:
    require(day(item["date"]) <= day(brief["asOf"]) and item["url"].startswith("https://"), "Invalid news source or date")
    require(item["tickers"] and set(item["tickers"]) <= set(universe), "Unknown news ticker")
for ticker in universe:
    require(any(ticker in i["tickers"] and i["type"] == "Earnings" for i in brief["items"]), f"Missing earnings release for {ticker}")
for event in brief["events"]:
    require(event["ticker"] in universe and event["url"].startswith("https://"), "Invalid event")
print(f"Validated {len(universe)} companies, 35 annual results, 91 quarters, {len(market)} benchmark observations and {len(brief['items'])} news items.")

catalog = read("products")
day(catalog["asOf"])
market_ids = [group["id"] for group in catalog["markets"]]
require(market_ids and len(market_ids) == len(set(market_ids)), "Duplicate or missing product market")
covered = set()
product_count = 0
for group in catalog["markets"]:
    fields, products = group["fields"], group["products"]
    tickers = {p["ticker"] for p in products}
    require(len(products) == len(tickers) >= 2 and tickers <= set(universe), f"Invalid competitors in {group['id']}")
    require(fields and len(fields) == len(set(fields)), f"Invalid criteria in {group['id']}")
    for product in products:
        values = product["values"]
        require(len(values) == len(fields) and all(v.strip() for v in values), f"Incomplete comparison for {product['name']}")
        require(product["sources"] and all(label and url.startswith("https://") for label, url in product["sources"]), f"Missing source for {product['name']}")
    covered.update(tickers)
    product_count += len(products)
require(covered == set(universe), "Product coverage is missing a dashboard company")
print(f"Validated {product_count} product entries across {len(market_ids)} markets.")

returns = read("total_returns")
require(returns["dates"] == [r[0] for r in market], "Total-return and index dates must match")
require(set(returns["levels"]) == set(universe) | {"^SP500TR"} and returns["benchmark"] == "^SP500TR", "Missing total-return series")
for ticker, levels in returns["levels"].items():
    require(len(levels) == len(market) and all(math.isfinite(v) and v > 0 for v in levels), f"Invalid adjusted closes for {ticker}")
economics = read("economics")
require(set(economics) == set(universe), "Incomplete company economics")
for ticker, entry in economics.items():
    seg, cash, equity = (entry[k] for k in ("segments", "cash", "equity"))
    quarters = filings[ticker]["quarters"]
    quarter = next(q for q in quarters if q["end"] == seg["end"])
    for k in ("rev", "op"):
        require(abs(sum(r[k] for r in seg["rows"]) - quarter[k]) <= 1, f"{ticker} segment {k} reconciliation")
    require(cash["end"] == quarters[-1]["end"] and cash["start"] == quarters[-4]["start"], f"{ticker} cash window")
    require(cash["capex"] > 0 and math.isfinite(cash["ocf"]), f"{ticker} cash amounts")
    require(day(equity["shareDate"]) <= day(returns["dates"][-1]), f"{ticker} forward-looking share count")
    for share in equity["shares"]:
        require(share["millions"] > 0 and returns["closingPrices"][share["priceTicker"]] > 0, f"{ticker} equity valuation")
    require(cash["sources"] and seg["sources"] and equity["source"].startswith("https://"), f"{ticker} missing evidence")
for group in catalog["markets"]:
    require(all(group["scenario"].get(k) for k in ("title", "brief", "metric")), f"Missing buyer scenario in {group['id']}")
    for p in group["products"]:
        units = {r["name"] for r in economics[p["ticker"]]["segments"]["rows"]}
        require(p["business"] in units | {"Retail segments", "Geographic segments"}, f"Unknown business for {p['name']}")
        require(p["evidence"] in {"Independently measured", "Vendor-reported", "Unavailable"} and p["result"], f"Missing result for {p['name']}")
print("Validated seven segment reconciliations, seven cash-flow windows, eight total-return series and six buyer scenarios.")
