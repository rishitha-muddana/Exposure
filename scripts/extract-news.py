"""Build temporary examples locally. Run before train-outlook.ts, see docs/OUTLOOK.md."""
import bisect
import csv
import datetime as dt
import io
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile

root = Path(sys.argv[1])
names = dict(amazon="amzn", tesla="tsla", nvidia="nvda", microsoft="msft",
             broadcom="avgo", netflix="nflx", facebook="meta", apple="aapl")
company = re.compile(r"\b(" + "|".join(names) + r")\b")
market_report = re.compile(r"\b(shares?|stocks?|market|trading|ticker|movers|midday|intraday|pre-?market|after hours|dow jones|nasdaq|s&p|highs?|lows?|watchlist|price target)\b")
earliest = "2012-01-01"


def read(archive, path=None):
    with archive.open(path or archive.namelist()[0]) as file:
        yield from csv.DictReader(io.TextIOWrapper(file, encoding="utf-8-sig"))


def collect():
    headlines = set()
    for src in ("headlines", "partners"):
        with ZipFile(root / (src + ".zip")) as archive:
            for row in read(archive):
                day = (row.get("date") or "")[:10]
                if day < earliest:
                    continue
                title = (row.get("title") or row.get("headline") or "").lower()
                matches = set(company.findall(title))
                if len(matches) != 1 or market_report.search(title):
                    continue
                symbol = names[matches.pop()]
                if symbol == "avgo" and day < "2016-02-01":
                    continue
                try:
                    dt.date.fromisoformat(day)
                except ValueError:
                    continue
                headlines.add((day, symbol, " ".join(re.findall(r"[a-z0-9]+", title))))
    return sorted(headlines)


def prices():
    history = {}
    with ZipFile(root / "prices.zip") as archive:
        for symbol in names.values():
            old = "FB" if symbol == "meta" else symbol.upper()
            quotes = {}
            for row in read(archive, "stocks/" + old + ".csv"):
                if row["Date"] >= "2011-12-15" and row["Adj Close"] not in ("", "null"):
                    quotes[row["Date"]] = float(row["Adj Close"])
            history[symbol] = sorted(quotes), quotes
    return history


def align():
    headlines = collect()
    history = prices()
    seen = {}
    for day, symbol, title in headlines:
        dates, adjusted = history[symbol]
        i = bisect.bisect_right(dates, day)
        if not 0 < i < len(dates):
            continue
        prior, target = dates[i - 1:i + 1]
        if (dt.date.fromisoformat(target) - dt.date.fromisoformat(prior)).days > 6:
            continue
        last = seen.get(title)
        seen[title] = dt.date.fromisoformat(day)
        if last and (seen[title] - last).days <= 3:
            continue
        # Never use the return on the publication date. Both archives have imprecise times.
        bp = round(10000 * (adjusted[target] / adjusted[prior] - 1))
        yield symbol, int(target.replace("-", "")), title, bp


with (root / "pairs.json").open("w") as output:
    json.dump(list(align()), output, separators=(",", ":"))

