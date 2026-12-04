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
