import csv
import os
import re
import sys
from collections import defaultdict
from pathlib import Path

import orjson

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from prepare.facts import build_facts, event_details
from prepare.reader import load_series
from prepare.roles import infer_roles


ROOT = Path(__file__).resolve().parents[1]
LEAGUE_PATH = ROOT / "public-data" / "league.json"
NOTICE_PATH = ROOT / "public-data" / "DATA-NOTICE.md"
NOTICE_TEMPLATE = (
    "Source: Cloud9 x JetBrains hackathon GRID starter data for League of Legends.\n"
    "Date range: {{FIRST}} to {{LAST}}.\n"
    "Series: {{SERIES}}.\n"
    "Games: {{GAMES}} complete drafts.\n"
    "Skipped: {{SKIPPED}} games with a partial draft.\n"
    "This file contains no raw feed files, event ids, timings, player names or player ids.\n"
    "All numbers are counts made by this tool.\n"
)
ROLE_CHECK = {
    "Aatrox": "Top",
    "Ambessa": "Top",
    "K'Sante": "Top",
    "Gangplank": "Top",
    "Maokai": "Jungle",
    "Skarner": "Jungle",
    "Wukong": "Jungle",
    "Bel'Veth": "Jungle",
    "Ryze": "Mid",
    "Vex": "Mid",
    "Annie": "Mid",
    "Hwei": "Mid",
    "Sivir": "Bot",
    "Smolder": "Bot",
    "Draven": "Bot",
    "Miss Fortune": "Bot",
    "Tristana": "Bot",
    "Yuumi": "Support",
    "Soraka": "Support",
    "Janna": "Support",
    "Bard": "Support",
}


def _data_directory():
    raw = os.environ.get("STL_DATA_DIR")
    if not raw:
        raise ValueError("STL_DATA_DIR must be set to the licensed starter data directory")
    data_dir = Path(raw).expanduser().resolve()
    repository = ROOT.resolve()
    try:
        data_dir.relative_to(repository)
    except ValueError:
        pass
    else:
        raise ValueError("STL_DATA_DIR must not point inside this repository")
    if not data_dir.is_dir():
        raise ValueError(f"STL_DATA_DIR is not an existing directory: {data_dir}")
    return data_dir


def _champion_id(name):
    normalized = name.lower().replace("'", "").replace("’", "").replace(".", "")
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", normalized)).strip("-")


def _roster_team_games(data_dir, series):
    valid_games = {
        (series_item["id"], game["id"])
        for series_item in series
        for game in series_item["games"]
    }
    grouped = defaultdict(list)
    with (data_dir / "meta" / "rosters.csv").open("r", encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            if row.get("title") != "lol":
                continue
            if (row.get("series_id"), row.get("game_id")) not in valid_games:
                continue
            key = (row.get("series_id"), row.get("game_id"), row.get("team_id"))
            grouped[key].append((row.get("player_id", ""), row.get("character_name", "")))
    return [pairs for _, pairs in sorted(grouped.items()) if len(pairs) == 5]


# The feed holds one LTA South game of 2 February 2025 under a placeholder name. Its five players
# are the five of LEVIATÁN, and the public result of that day is Isurus 1, LEVIATÁN 0.
PLACEHOLDER_TEAMS = {"TBD-1": "LEVIATÁN"}


def _use_real_teams(series):
    """Give a game that stands under a placeholder name to its real team."""
    games = [game for item in series for game in item["games"]]
    ids = {team["name"]: team["id"] for game in games for team in game["teams"]}
    for game in games:
        for team in game["teams"]:
            real = PLACEHOLDER_TEAMS.get(team["name"])
            if real not in ids:
                continue
            old, team["id"], team["name"] = team["id"], ids[real], real
            game["actions"] = [
                (team["id"] if owner == old else owner, kind, champion)
                for owner, kind, champion in game["actions"]
            ]
            if game["winner"] == old:
                game["winner"] = team["id"]


def _team_names(series):
    """One name per team id: the latest name seen. Rewrites the game records to use it."""
    id_to_name = {}
    for series_item in series:  # series are sorted by date, so the last name wins
        for game in series_item["games"]:
            for team in game["teams"]:
                id_to_name[team["id"]] = team["name"]
    owner = {}
    for team_id, name in id_to_name.items():
        if name in owner:
            raise ValueError(f"Team ids {owner[name]} and {team_id} share the name {name}")
        owner[name] = team_id
    for series_item in series:
        for game in series_item["games"]:
            for team in game["teams"]:
                team["name"] = id_to_name[team["id"]]
    return id_to_name, sorted(owner)


def _assemble(series, data_dir):
    series = [item for item in series if item["games"]]
    series.sort(key=lambda item: (item["date"], item["id"]))
    _use_real_teams(series)
    team_id_to_name, teams = _team_names(series)
    team_index = {name: index for index, name in enumerate(teams)}

    event_names = sorted({item["event"] for item in series})
    events = [event_details(name) for name in event_names]
    event_index = {event["name"]: index for index, event in enumerate(events)}

    champion_names = {
        champion
        for item in series
        for game in item["games"]
        for _, _, champion in game["actions"]
    }
    roster_team_games = _roster_team_games(data_dir, series)
    champion_names.update(champion for team_game in roster_team_games for _, champion in team_game if champion)
    champion_names = sorted(champion_names)
    champion_index = {name: index for index, name in enumerate(champion_names)}
    champion_ids = {}
    for name in champion_names:
        identifier = _champion_id(name)
        if identifier in champion_ids:
            raise ValueError(f"Champion id collision: {champion_ids[identifier]!r} and {name!r} both map to {identifier!r}")
        champion_ids[identifier] = name

    role_data = infer_roles(roster_team_games, champion_names)
    champions = [
        {
            "name": name,
            "id": _champion_id(name),
            "roles": role_data[name]["roles"],
            "games": role_data[name]["games"],
            "roleGames": role_data[name]["roleGames"],
        }
        for name in champion_names
    ]
    checked = 0
    matched = 0
    for name, expected_role in ROLE_CHECK.items():
        info = role_data.get(name)
        if info is not None and info["games"] >= 5:
            checked += 1
            matched += info["roles"][0] == expected_role
    if checked and matched / checked < 0.9:
        raise ValueError(f"Held-out champion role check failed: {matched} of {checked} matched; need at least 90 percent")
    role_check = {"checked": checked, "matched": matched}

    facts, panels = build_facts(series, team_index, champion_index)
    serialized_series = []
    for index, series_item in enumerate(series):
        participant_ids = {
            team["id"]
            for game in series_item["games"]
            for team in game["teams"]
        }
        participants = sorted({team_index[team_id_to_name[team_id]] for team_id in participant_ids})
        if len(participants) != 2:
            raise ValueError(f"Series {series_item['id']} does not resolve to exactly two teams")
        output_games = []
        for game in series_item["games"]:
            team_by_side = {team["side"]: team for team in game["teams"]}
            first_action = next((action for action in game["actions"] if action[1] == "pick"), None)
            if first_action is None:
                raise ValueError(f"Game {game['id']} has no first pick")
            first_side = team_by_side[next(team["side"] for team in game["teams"] if team["id"] == first_action[0])]["side"]
            output_games.append(
                {
                    "n": game["number"],
                    "p": game["patch"],
                    "b": team_index[team_by_side["blue"]["name"]],
                    "r": team_index[team_by_side["red"]["name"]],
                    "w": team_index[team_id_to_name[game["winner"]]] if game["winner"] in team_id_to_name else -1,
                    "f": "b" if first_side == "blue" else "r",
                    "a": [
                        [
                            "b" if next(team["side"] for team in game["teams"] if team["id"] == team_id) == "blue" else "r",
                            0 if kind == "ban" else 1,
                            champion_index[champion],
                        ]
                        for team_id, kind, champion in game["actions"]
                    ],
                }
            )
        serialized_series.append(
            {
                "i": index,
                "e": event_index[series_item["event"]],
                "d": series_item["date"],
                "t": participants,
                "bo": series_item.get("bo") or 0,
                "g": output_games,
            }
        )
    return {
        "version": 1,
        "champions": champions,
        "teams": teams,
        "events": events,
        "series": serialized_series,
        "facts": facts,
        "panels": panels,
        "roleCheck": role_check,
    }


def _write_notice(series, game_count, skipped):
    dates = sorted(item["date"] for item in series if item["games"])
    template = NOTICE_TEMPLATE
    values = {
        "{{SERIES}}": str(sum(bool(item["games"]) for item in series)),
        "{{GAMES}}": str(game_count),
        "{{SKIPPED}}": str(skipped),
        "{{FIRST}}": dates[0] if dates else "none",
        "{{LAST}}": dates[-1] if dates else "none",
    }
    for placeholder, value in values.items():
        template = template.replace(placeholder, value)
    NOTICE_PATH.parent.mkdir(parents=True, exist_ok=True)
    NOTICE_PATH.write_text(template, encoding="utf-8", newline="\n")


def main():
    data_dir = _data_directory()
    series, report = load_series(data_dir)
    data = _assemble(series, data_dir)
    LEAGUE_PATH.parent.mkdir(parents=True, exist_ok=True)
    LEAGUE_PATH.write_bytes(orjson.dumps(data, option=orjson.OPT_SORT_KEYS) + b"\n")
    _write_notice(series, sum(len(item["games"]) for item in series), report["dropped_incomplete"])
    print(f"Dropped game report: {dict(sorted(report.items()))}")
    return data


if __name__ == "__main__":
    try:
        main()
    except ValueError as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(2) from error