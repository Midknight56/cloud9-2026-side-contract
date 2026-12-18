import re
from collections import Counter, defaultdict


CELLS = ("blue-first", "blue-second", "red-first", "red-second")
_CELL_INDEX = {cell: index for index, cell in enumerate(CELLS)}


def event_details(name):
    match = re.match(r"^(.*?)\s+-\s+(.*?)\s+(\d{4})$", name.strip())
    if match:
        league, split, year = match.groups()
        return {"name": name, "league": league, "year": int(year), "split": split}
    year_match = re.search(r"(\d{4})$", name.strip())
    year = int(year_match.group(1)) if year_match else 0
    league = name.split(" - ", 1)[0].strip()
    split = name[len(league) :].strip(" -")
    return {"name": name, "league": league, "year": year, "split": split}


def _draft_info(game):
    first_action = next((action for action in game["actions"] if action[1] == "pick"), None)
    if first_action is None:
        raise ValueError("A complete draft has no pick action")
    first_team_id = first_action[0]
    team_by_id = {team["id"]: team for team in game["teams"]}
    if first_team_id not in team_by_id:
        raise ValueError(f"Draft action references unknown team {first_team_id}")
    return team_by_id[first_team_id]["side"], first_team_id, team_by_id


def _cell(game, team_id, first_side):
    team = next((team for team in game["teams"] if team["id"] == team_id), None)
    if team is None:
        return None
    first_or_second = "first" if team["side"] == first_side else "second"
    return f"{team['side']}-{first_or_second}"


def _ordered_games(series_item):
    return sorted(
        series_item["games"],
        key=lambda game: (0, game["number"]) if game["number"] is not None else (1, game.get("start_time") or ""),
    )


def build_facts(series, team_index, champion_index):
    first_pick_counts = Counter()
    cell_counts = Counter()
    cell_wins = Counter()
    after_counts = Counter()
    after_wins = Counter()
    panel_data = {}
    champion_names = {index: name for name, index in champion_index.items()}

    for series_item in series:
        event = event_details(series_item["event"])
        league_year = (event["league"], event["year"])
        prior_series_picks = set()
        ordered_games = _ordered_games(series_item)
        for game in ordered_games:
            first_side, first_team_id, team_by_id = _draft_info(game)
            first_pick_counts[(*league_year, first_side)] += 1
            current_seen = set()
            first_pick_index = next(index for index, action in enumerate(game["actions"]) if action[1] == "pick")
            first_champion = game["actions"][first_pick_index][2]
            current_seen.update(champion for _, _, champion in game["actions"][:first_pick_index])
            for team_info in game["teams"]:
                team_name = team_info["name"]
                team_id = team_info["id"]
                cell = _cell(game, team_id, first_side)
                cell_counts[(*league_year, cell)] += 1
                if game["winner"] == team_id:
                    cell_wins[(*league_year, cell)] += 1
                if event["year"] == 2026:
                    key = (event["league"], event["year"], team_name)
                    panel = panel_data.setdefault(
                        key,
                        {
                            "team": team_index[team_name],
                            "league": event["league"],
                            "year": event["year"],
                            "games": 0,
                            "cells": {name: {"games": 0, "wins": 0} for name in CELLS},
                            "afterLoss": {name: 0 for name in CELLS},
                            "afterWin": {name: 0 for name in CELLS},
                            "firstPicks": Counter(),
                            "firstPickOpen": Counter(),
                            "firstPickGames": 0,
                            "firstBans": Counter(),
                            "record": defaultdict(Counter),
                        },
                    )
                    panel["games"] += 1
                    panel["cells"][cell]["games"] += 1
                    if game["winner"] == team_id:
                        panel["cells"][cell]["wins"] += 1

            if event["year"] == 2026:
                first_team_name = team_by_id[first_team_id]["name"]
                first_panel_key = (event["league"], event["year"], first_team_name)
                panel = panel_data[first_panel_key]
                panel["firstPickGames"] += 1
                panel["firstPicks"][first_champion] += 1
                if first_champion not in prior_series_picks and first_champion not in current_seen:
                    panel["firstPickOpen"][first_champion] += 1

            team_bans = defaultdict(list)
            team_picks = defaultdict(set)
            for team_id, kind, champion in game["actions"]:
                if event["year"] == 2026 and kind == "pick" and champion not in team_picks[team_id]:
                    team_picks[team_id].add(champion)
                    team_name = team_by_id[team_id]["name"]
                    panel = panel_data[(event["league"], event["year"], team_name)]
                    record = panel["record"][champion]
                    record["picks"] += 1
                    if game["winner"] == team_id:
                        record["wins"] += 1
                if kind == "ban":
                    team_bans[team_id].append(champion)
            if event["year"] == 2026:
                for team_id, bans in team_bans.items():
                    team_name = team_by_id[team_id]["name"]
                    panel = panel_data[(event["league"], event["year"], team_name)]
                    panel["firstBans"].update(bans[:3])
                    for champion in bans:
                        panel["record"][champion]["bannedBy"] += 1
                    for champion in bans[:3]:
                        panel["record"][champion]["firstThreeBans"] += 1

                    opponent = next(team for team in game["teams"] if team["id"] != team_id)
                    opposing_panel = panel_data[(event["league"], event["year"], opponent["name"])]
                    for champion in bans:
                        opposing_panel["record"][champion]["bannedAgainst"] += 1

            prior_series_picks.update(champion for _, kind, champion in game["actions"] if kind == "pick")

        by_number = {game["number"]: game for game in ordered_games if game["number"] is not None}
        for number in sorted(by_number):
            previous = by_number[number]
            following = by_number.get(number + 1)
            if following is None or previous["winner"] is None:
                continue
            event = event_details(series_item["event"])
            next_first_side, _, _ = _draft_info(following)
            for team_info in previous["teams"]:
                outcome = "win" if team_info["id"] == previous["winner"] else "loss"
                next_team = next((team for team in following["teams"] if team["id"] == team_info["id"]), None)
                if next_team is None:
                    continue
                cell = _cell(following, team_info["id"], next_first_side)
                after_counts[(event["league"], event["year"], outcome, cell)] += 1
                if following["winner"] == team_info["id"]:
                    after_wins[(event["league"], event["year"], outcome, cell)] += 1
                if event["year"] == 2026:
                    key = (event["league"], event["year"], team_info["name"])
                    panel = panel_data.get(key)
                    if panel is not None:
                        panel["afterWin" if outcome == "win" else "afterLoss"][cell] += 1

    first_pick_side = [
        {"league": league, "year": year, "blue": first_pick_counts[(league, year, "blue")], "red": first_pick_counts[(league, year, "red")]}
        for league, year in sorted({(key[0], key[1]) for key in first_pick_counts})
    ]
    win_by_cell = [
        {
            "league": league,
            "year": year,
            "cell": cell,
            "games": cell_counts[(league, year, cell)],
            "wins": cell_wins[(league, year, cell)],
        }
        for league, year, cell in sorted(cell_counts, key=lambda item: (item[0], item[1], _CELL_INDEX[item[2]]))
    ]
    after_result = [
        {"league": league, "year": year, "after": after, "cell": cell, "games": games,
         "wins": after_wins[(league, year, after, cell)]}
        for (league, year, after, cell), games in sorted(
            after_counts.items(), key=lambda item: (item[0][0], item[0][1], item[0][2], _CELL_INDEX[item[0][3]])
        )
    ]

    panels = []
    for key, panel in sorted(panel_data.items(), key=lambda item: (item[0][0], item[0][1], item[1]["team"])):
        first_picks = [
            {
                "champion": champion_index[name],
                "picks": count,
                "open": panel["firstPickOpen"][name],
                "games": panel["firstPickGames"],
            }
            for name, count in panel["firstPicks"].items()
            if panel["firstPickOpen"][name] > 0
        ]
        first_picks.sort(key=lambda entry: (-entry["picks"], champion_names[entry["champion"]]))
        first_bans = [
            {"champion": champion_index[name], "times": count}
            for name, count in panel["firstBans"].items()
        ]
        first_bans.sort(key=lambda entry: (-entry["times"], champion_names[entry["champion"]]))
        record = [
            {
                "champion": champion_index[name],
                "games": panel["games"],
                "picks": counts["picks"],
                "wins": counts["wins"],
                "bannedBy": counts["bannedBy"],
                "bannedAgainst": counts["bannedAgainst"],
                "firstThreeBans": counts["firstThreeBans"],
            }
            for name, counts in panel["record"].items()
            if any(counts.values())
        ]
        record.sort(key=lambda entry: (-entry["picks"], -entry["bannedAgainst"], champion_names[entry["champion"]]))
        panels.append(
            {
                "team": panel["team"],
                "league": panel["league"],
                "year": panel["year"],
                "games": panel["games"],
                "cells": panel["cells"],
                "afterLoss": panel["afterLoss"],
                "afterWin": panel["afterWin"],
                "firstPicks": first_picks,
                "firstBans": first_bans,
                "record": record,
            }
        )
    return {"firstPickSide": first_pick_side, "winByCell": win_by_cell, "afterResult": after_result}, panels