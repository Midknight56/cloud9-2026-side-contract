import csv
from pathlib import Path

import orjson
import zstandard


SERIES_FIELDS = ["series_id", "event", "stage", "scheduled_start", "teams", "file"]
ROSTER_FIELDS = [
    "title",
    "series_id",
    "game_id",
    "game_number",
    "team_id",
    "team_name",
    "side",
    "player_id",
    "player_name",
    "character_id",
    "character_name",
    "participation_status",
    "session",
]


def write_fixture(root, series, events_by_series, rosters=(), series_format=None):
    root = Path(root)
    (root / "lol").mkdir(parents=True, exist_ok=True)
    (root / "meta").mkdir(parents=True, exist_ok=True)
    with (root / "lol" / "series.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=SERIES_FIELDS)
        writer.writeheader()
        for item in series:
            series_id = item["series_id"]
            feed_name = f"events_{series_id}_grid.jsonl.zst"
            writer.writerow(
                {
                    "series_id": series_id,
                    "event": item["event"],
                    "stage": item.get("stage", "Final"),
                    "scheduled_start": item.get("scheduled_start", "2026-03-04T12:00:00Z"),
                    "teams": item.get("teams", ""),
                    "file": f"lol/{feed_name}",
                }
            )
            feed_path = root / "lol" / feed_name
            with feed_path.open("wb") as raw:
                with zstandard.ZstdCompressor().stream_writer(raw, closefd=False) as compressed:
                    events = list(events_by_series[series_id])
                    if series_format is not None:
                        events.insert(
                            0,
                            {"type": "tournament-started-series", "target": {"state": {"format": series_format}}},
                        )
                    for sequence, event in enumerate(events, start=1):
                        if "events" in event and "occurredAt" in event:
                            envelope = event
                        else:
                            envelope = {
                                "id": f"{series_id}-{sequence}",
                                "occurredAt": f"2026-03-04T12:00:{sequence:02d}Z",
                                "seriesId": series_id,
                                "sequenceNumber": sequence,
                                "events": [event],
                            }
                        compressed.write(orjson.dumps(envelope) + b"\n")
    with (root / "meta" / "rosters.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=ROSTER_FIELDS)
        writer.writeheader()
        writer.writerows(rosters)
    return root


def team(team_id, name, side):
    return {"id": team_id, "name": name, "side": side}


def team_action(game_id, team_info, kind, champion):
    verb = "picked" if kind == "pick" else "banned"
    return {
        "type": f"team-{verb}-character",
        "actor": {
            "id": team_info["id"],
            "state": {
                "name": team_info["name"],
                "side": team_info["side"],
                "game": {"id": team_info["id"]},
            },
        },
        "target": {"state": {"name": champion}},
        "seriesState": {"games": [{"id": game_id}]},
    }


def undo_action(game_id, team_info, kind, champion):
    verb = "picked" if kind == "pick" else "banned"
    return {
        "type": f"team-!{verb}-character",
        "actor": {
            "id": team_info["id"],
            "state": {
                "name": team_info["name"],
                "side": team_info["side"],
                "game": {"id": team_info["id"]},
            },
        },
        "target": {"state": {"name": champion}},
        "seriesState": {"games": [{"id": game_id}]},
    }


def start_game(game_id, number, patch, teams):
    return {
        "type": "series-started-game",
        "target": {
            "id": game_id,
            "state": {
                "sequenceNumber": number,
                "titleVersion": {"name": patch},
                "teams": teams,
            },
        },
    }


def undo_start(game_id):
    return {"type": "series-!started-game", "target": {"id": game_id}}


def winner(game_id, team_id):
    return {"type": "team-won-game", "actor": {"id": team_id}, "target": {"id": game_id}}


def game_events(game_id, blue, red, actions, number=1, patch="16.1", start_teams=None, winner_id=None):
    result = [team_action(game_id, blue if side == "blue" else red, kind, champion) for side, kind, champion in actions]
    result.append(start_game(game_id, number, patch, start_teams or [blue, red]))
    if winner_id is not None:
        result.append(winner(game_id, winner_id))
    return result


def hand_draft(blue, red, first_side, first_champion, extra_blue_bans=0):
    actions = []
    for index in range(3):
        actions.append(("blue", "ban", f"Ban-{blue['id']}-{index + 1}"))
        actions.append(("red", "ban", f"Ban-{red['id']}-{index + 1}"))
    for index in range(extra_blue_bans):
        actions.append(("blue", "ban", f"Ban-{blue['id']}-{index + 4}"))
    first_team = blue if first_side == "blue" else red
    second_team = red if first_side == "blue" else blue
    pick_order = [first_team, second_team]
    for index in range(20 - len(actions)):
        chosen = pick_order[index % 2]
        champion = first_champion if index == 0 else f"Pick-{blue['id']}-{red['id']}-{index}"
        actions.append(("blue" if chosen["id"] == blue["id"] else "red", "pick", champion))
    return actions


def roster_row(series_id, game_id, game_number, team_info, player_id, champion, title="lol"):
    return {
        "title": title,
        "series_id": series_id,
        "game_id": game_id,
        "game_number": str(game_number),
        "team_id": team_info["id"],
        "team_name": team_info["name"],
        "side": team_info["side"],
        "player_id": player_id,
        "player_name": player_id,
        "character_id": champion,
        "character_name": champion,
        "participation_status": "active",
        "session": "session-1",
    }


def serialized_series(series_id, event_name, game_specs):
    games = []
    for number, blue, red, first_side, winner_id, first_champion, extra_blue_bans in game_specs:
        blue = {**blue, "side": "blue"}
        red = {**red, "side": "red"}
        actions = hand_draft(blue, red, first_side, first_champion, extra_blue_bans)
        games.append(
            {
                "number": number,
                "patch": "16.1",
                "teams": [blue, red],
                "winner": winner_id,
                "actions": [
                    (blue["id"] if side == "blue" else red["id"], kind, champion)
                    for side, kind, champion in actions
                ],
                "start_time": f"2026-03-04T12:0{number}:00Z",
            }
        )
    return {"id": series_id, "event": event_name, "date": "2026-03-04", "games": games}