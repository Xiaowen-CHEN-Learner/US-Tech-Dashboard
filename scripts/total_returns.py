"""Refresh adjusted daily closes sampled on the dashboard's existing month ends."""
import argparse
from datetime import date, datetime, timedelta, timezone
import json
import os
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1] / "data"
BENCHMARK = "^SP500TR"


def snapshot(cache=None):
    dates = [row[0] for row in json.loads((ROOT / "market.json").read_text())]
    companies = json.loads((ROOT / "universe.json").read_text())
    tickers = [c["ticker"] for c in companies] + [BENCHMARK]
    series = {}
    raw_closes = {}
    for symbol in tickers + ["GOOG"]:
        code = quote(symbol, safe="")
        if cache:
            raw = json.loads((cache / f"levels-{code}.json").read_text())
        else:
            start = (date.fromisoformat(dates[0]) - date(1970, 1, 1)).days * 86400
            finish = (date.fromisoformat(dates[-1]) + timedelta(days=1) - date(1970, 1, 1)).days * 86400
            url = f"https://query1.finance.yahoo.com/v8/finance/chart/{code}?period1={start}&period2={finish}&interval=1d"
            request = Request(url, headers={"User-Agent": "Mozilla/5.0 US-Tech-Monitor"})
            with urlopen(request, timeout=45) as response:
                raw = json.load(response)
        info = raw["chart"]["result"][0]
        if info["meta"]["symbol"] != symbol or info["meta"]["currency"] != "USD":
            raise ValueError(f"Unexpected series for {symbol}")
        days = [datetime.fromtimestamp(t, timezone.utc).date().isoformat() for t in info["timestamp"]]
        adjusted = dict(zip(days, info["indicators"]["adjclose"][0]["adjclose"], strict=True))
        if symbol in tickers:
            series[symbol] = [round(adjusted[d], 6) for d in dates]
        closes = dict(zip(days, info["indicators"]["quote"][0]["close"], strict=True))
        raw_closes[symbol] = round(closes[dates[-1]], 2)
    return {"dates": dates, "levels": series, "benchmark": BENCHMARK, "closingPrices": raw_closes}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", type=Path)
    args = parser.parse_args()
    output = ROOT / "total_returns.json"
    data = snapshot(args.input_dir)
    temp = output.with_suffix(".tmp")
    temp.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    os.replace(temp, output)
