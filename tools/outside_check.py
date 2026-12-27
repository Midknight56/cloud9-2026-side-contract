"""Check every LCS and LEC game of 2026 against the public Leaguepedia record and write docs/OUTSIDE-CHECK.md.

Run: python tools/outside_check.py   (needs a network connection; reads public-data/league.json)
Public record: Leaguepedia table PicksAndBansS7 through its Cargo API.
That record lists the picks, bans, sides and winner. It does not say which team had the first pick,
so the first pick side is checked another way: see the note in the report.
"""

import datetime
import hashlib
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ENDPOINT = "https://lol.fandom.com/api.php"
COLUMNS = ["Team1", "Team2", "SwitchedSides", "Winner", "OverviewPage"] + [
    f"Team{t}{kind}{n}" for t in (1, 2) for kind in ("Ban", "Pick") for n in range(1, 6)
]


def norm(name):
    text = re.sub(r"[^a-z0-9]", "", str(name).lower())
    return "nunu" if text.startswith("nunu") else text


def ask(url):
    for wait in range(1, 9):
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as reply:
            body = json.load(reply)
        if "cargoquery" in body:
            return [item["title"] for item in body["cargoquery"]]
        time.sleep(40 * wait)  # the wiki limits request rates
    raise RuntimeError("Public record refused: " + json.dumps(body)[:200])


def public_rows(league):
    cache = ROOT / "test-results" / f"leaguepedia-{league}-2026.json"
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    rows = []
    while True:
        query = {
            "action": "cargoquery", "format": "json", "tables": "PicksAndBansS7",
            "fields": ",".join(COLUMNS), "where": f"OverviewPage LIKE '{league}/2026%'",
            "limit": "500", "offset": str(len(rows)),
        }
        batch = ask(ENDPOINT + "?" + urllib.parse.urlencode(query))
        rows.extend(batch)
        if len(batch) < 500:
            break
    cache.parent.mkdir(exist_ok=True)
    cache.write_text(json.dumps(rows), encoding="utf-8")
    return rows


def real_games(league_data):
    names = league_data["teams"]
    champs = [c["name"] for c in league_data["champions"]]
    for series in league_data["series"]:
        event = league_data["events"][series["e"]]
        if event["year"] != 2026 or event["league"] not in ("LCS", "LEC") or "Promotion" in event["split"]:
            continue
        for game in series["g"]:
            bans = {"b": [], "r": []}
            picks = {"b": [], "r": []}
            for side, kind, champ in game["a"]:
                (picks if kind else bans)[side].append(champs[champ])
            yield {
                "label": f'{series["d"]} {names[game["b"]]} vs {names[game["r"]]} game {game["n"]}',
                "bans": bans, "picks": picks,
                "winner": "b" if game["w"] == game["b"] else "r" if game["w"] == game["r"] else "?",
            }


def signature(game):
    return frozenset(norm(c) for side in "br" for c in game["bans"][side] + game["picks"][side])


def compare(game, row):
    blue, red = ("2", "1") if row.get("SwitchedSides") == "1" else ("1", "2")  # "1": Team1 played red
    wiki = {
        "blue bans in order": [norm(row[f"Team{blue}Ban{n}"]) for n in range(1, 6)],
        "red bans in order": [norm(row[f"Team{red}Ban{n}"]) for n in range(1, 6)],
        "blue picks": sorted(norm(row[f"Team{blue}Pick{n}"]) for n in range(1, 6)),
        "red picks": sorted(norm(row[f"Team{red}Pick{n}"]) for n in range(1, 6)),
        "winner": "b" if row["Winner"] == blue else "r",
    }
    ours = {
        "blue bans in order": [norm(c) for c in game["bans"]["b"]],
        "red bans in order": [norm(c) for c in game["bans"]["r"]],
        "blue picks": sorted(norm(c) for c in game["picks"]["b"]),
        "red picks": sorted(norm(c) for c in game["picks"]["r"]),
        "winner": game["winner"],
    }
    return [k for k in wiki if wiki[k] == ours[k]], [k for k in wiki if wiki[k] != ours[k]]


def main():
    league_data = json.loads((ROOT / "public-data" / "league.json").read_text(encoding="utf-8"))
    index = {}
    for league in ("LCS", "LEC"):
        for row in public_rows(league):
            index[frozenset(norm(row[f"Team{t}{k}{n}"]) for t in (1, 2) for k in ("Ban", "Pick") for n in range(1, 6) if row.get(f"Team{t}{k}{n}"))] = row
    chosen = sorted(real_games(league_data), key=lambda g: hashlib.sha256(g["label"].encode()).hexdigest())
    table, faults, perfect = [], [], 0
    events, equal = Counter(), Counter()
    for game in chosen:
        row = index.get(signature(game))
        if row is None:
            faults.append(f'- {game["label"]}: not in the public record')
            continue
        good, bad = compare(game, row)
        perfect += not bad
        events[row["OverviewPage"]] += 1
        equal[row["OverviewPage"]] += not bad
        if bad:
            faults.append(f'- {game["label"]}: differs in {", ".join(bad)}')
        if len(table) == 10:
            continue
        link = "https://lol.fandom.com/wiki/" + urllib.parse.quote(row["OverviewPage"].replace(" ", "_"), safe="/_")
        verdict = "all 5 equal" if not bad else "differs in " + ", ".join(bad)
        table.append(f'| {game["label"]} | [{row["OverviewPage"]}]({link}) | {verdict} | {len(good)} of 5 |')
    read_on = datetime.date.fromtimestamp((ROOT / "test-results" / "leaguepedia-LCS-2026.json").stat().st_mtime).isoformat()
    report = [
        "# Outside check",
        "",
        "Source: the public Leaguepedia record, table PicksAndBansS7, read through https://lol.fandom.com/api.php. Other people wrote it.",
        "",
        "Which games: every LCS and LEC 2026 game in `public-data/league.json` (LCS Promotion left out, the wiki pages used here do not cover it). None skipped.",
        "A game passes when 5 things are equal: the five bans of each side in order, the five picks of each side, and the winner. The sides come from the wiki's own SwitchedSides field.",
        "",
        f"Result: {perfect} of {len(chosen)} games equal on all 5.",
        "",
        "Not checked here: which team held the first pick. The public record does not list it. This tool takes it from the order of the bans and picks in the feed, and the rulebooks name the holder (see RULES-SOURCE.md).",
        "",
        "| Event in the public record | Games compared | Equal on all 5 |",
        "| --- | --- | --- |",
        *[f"| {event} | {events[event]} | {equal[event]} |" for event in sorted(events)],
        "",
        "Games that differ: " + ("none." if not faults else ""),
        *faults,
        "",
        "Ten of them with a link, so you can look by hand (the first ten by the SHA-256 of the game label):",
        "",
        "| Game in this tool | Public record | Result | Equal |",
        "| --- | --- | --- | --- |",
        *table,
        "",
        f"The public record was read on {read_on}. Repeat with `python tools/outside_check.py`.",
    ]
    (ROOT / "docs" / "OUTSIDE-CHECK.md").write_text("\n".join(report) + "\n", encoding="utf-8")
    print(f"{perfect} of {len(chosen)} equal on all 5")
    return 0 if chosen and perfect == len(chosen) else 1


if __name__ == "__main__":
    sys.exit(main())
