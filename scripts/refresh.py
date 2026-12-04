"""Build auditable, offline JSON snapshots from SEC filings and FRED closes."""
import argparse
import csv
import io
import json
import os
import time
from datetime import date, timedelta
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
TAGS = {
    "rev": ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"],
    "op": ["OperatingIncomeLoss"],
    "net": ["NetIncomeLoss", "ProfitLoss"],
}
def fetch(url):
    for attempt in range(3):
        try:
            headers = {"User-Agent": os.environ.get("DATA_USER_AGENT", "US-Tech-Dashboard research (github.com/Xiaowen-CHEN-Learner/US-Tech-Dashboard)")}
            with urlopen(Request(url, headers=headers), timeout=30) as response:
                return response.read().decode("utf-8-sig")
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)

def save(name, obj):
    target = DATA / name
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, separators=(",", ":")) + "\n")
    tmp.replace(target)

def records(facts, cik):
    # Restrict to USD duration facts. Pick a consistent tag before taking the
    # newest filing for a given pair of dates (including comparative revisions).
    periods = {}
    for metric, tags in TAGS.items():
        choices = {}
        for rank, tag in enumerate(tags):
            for f in facts.get(tag, {}).get("units", {}).get("USD", []):
                if not f.get("start") or f["form"].split("/")[0] not in ("10-K", "10-Q") or f["end"] < "2018":
                    continue
                span = (f["start"], f["end"])
                priority = (-rank, f["filed"], f["accn"])
                if span not in choices or choices[span][0] < priority:
                    choices[span] = (priority, f)
        for (start, end), (_, f) in choices.items():
            row = periods.setdefault((start, end), {"start":start,"end":end,"sources":set()})
            row[metric] = round(f["val"] / 1_000_000, 4)
            acc = f["accn"]
            row["sources"].add(f"https://www.sec.gov/Archives/edgar/data/{cik}/{acc.replace('-', '')}/{acc}-index.htm")
    valid = [r for r in periods.values() if all(k in r for k in TAGS)]
    def length(r):
        return (date.fromisoformat(r["end"]) - date.fromisoformat(r["start"])).days + 1
    annual = sorted((r for r in valid if 350 <= length(r) <= 378), key=lambda r:r["end"])
    quarters = {r["end"]:r for r in valid if 78 <= length(r) <= 105}
    nine = {r["start"]:r for r in valid if 260 <= length(r) <= 285}
    for year in annual:
        first = nine.get(year["start"])
        if year["end"] in quarters or not first:
            continue
        start = date.fromisoformat(first["end"]) + timedelta(days=1)
        row = {"start":str(start),"end":year["end"],"derived":True,"sources":year["sources"]|first["sources"]}
        if 78 <= length(row) <= 105:
            row.update({key:round(year[key] - first[key], 4) for key in TAGS})
            quarters[year["end"]] = row
    recent = sorted(quarters.values(), key=lambda r:r["end"])[-13:]
    if len(annual) < 5 or len(recent) < 9:
        raise ValueError(f"Incomplete filing history for CIK {cik}")
    for year in annual:
        year["period"] = "FY " + year["end"][:4]
    for quarter in recent:
        end = date.fromisoformat(quarter["end"])
        closest = min((date.fromisoformat(y["end"]) for y in annual), key=lambda d:abs((d - end).days))
        ordinal = closest.year * 4 + 3 + round((end - closest).days / 91.3125)
        quarter["period"] = f"Q{ordinal % 4 + 1} FY{ordinal // 4}"
    result = {"years":annual[-5:],"quarters":recent}
    for group in result.values():
        for row in group:
            row["sources"] = sorted(row["sources"])
    return result

def financials(input_dir=None):
    result = {}
    supplements = json.loads((DATA / "earnings_supplement.json").read_text())
    for co in json.loads((DATA / "universe.json").read_text()):
        cik = co["cik"]
        if input_dir:
            raw = json.loads((input_dir / f"{co['ticker']}.json").read_text())
        else:
            raw = json.loads(fetch(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010}.json"))
        result[co["ticker"]] = records(raw["facts"]["us-gaap"], cik)
        history = result[co["ticker"]]
        quarters = {r["end"]: r for r in history["quarters"]}
        for item in supplements.get(co["ticker"], []):
            quarters.setdefault(item["end"], item)
        history["quarters"] = [quarters[k] for k in sorted(quarters)[-13:]]
        print(co["ticker"], result[co["ticker"]]["quarters"][-1]["end"], flush=True)
        time.sleep(.3)
    save("financials.json", result)

def market():
    start = date.today().replace(day=1) - timedelta(days=365 * 6)
    ids = "NASDAQ100,SP500"
    body = fetch(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={ids}&cosd={start}")
    rows = {}
    for row in csv.DictReader(io.StringIO(body)):
        day = row.get("observation_date") or row.get("DATE")
        if not day or day[:7] >= date.today().isoformat()[:7]:
            continue
        try:
            ndx, spx = float(row["NASDAQ100"]), float(row["SP500"])
        except (ValueError, TypeError):
            continue
        if min(ndx, spx) > 0:
            rows[day[:7]] = [day, ndx, spx]
    points = [rows[m] for m in sorted(rows)][-61:]
    if len(points) != 61:
        raise ValueError("Need 61 matched month ends")
    for prev, now in zip(points,points[1:]):
        p, n = date.fromisoformat(prev[0]), date.fromisoformat(now[0])
        if (n.year-p.year)*12+n.month-p.month != 1:
            raise ValueError("Nonconsecutive market months")
    save("market.json", points)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("dataset", choices=("financials","market"))
    parser.add_argument("--input-dir", type=Path, help="Folder with SEC companyfacts documents named TICKER.json")
    args = parser.parse_args()
    if args.dataset == "financials":
        financials(args.input_dir)
    else:
        market()
