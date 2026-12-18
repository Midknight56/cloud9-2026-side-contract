import csv
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime
from pathlib import Path

import orjson
import zstandard


_INTERESTING_MARKERS = (
    b"picked-character",
    b"banned-character",
    b"started-game",
    b"team-won-game",
    b"grid-started-feed",
)
_ACTION_TYPES = {"team-picked-character": "pick", "team-banned-character": "ban"}
_UNDO_TYPES = {"team-!picked-character": "pick", "team-!banned-character": "ban"}


def _event_type(event):
    value = event.get("type", "")
    if isinstance(value, dict):
        value = value.get("name", "")
    return value


def _new_game(game_id):
    return {
        "id": game_id,
        "number": None,
        "patch": None,
        "teams": [],
        "winner": None,
        "actions": [],
        "start_time": None,
    }


def _has_value(value):
    return value is not None and value != "" and value != [] and value != {}


def _teams_from_actors(game, actor, actor_id):
    state = actor.get("state") or {}
    if not actor_id:
        return
    found = {team["id"]: team for team in game["teams"] if team.get("id")}
    team_record = found.setdefault(actor_id, {"id": actor_id, "name": None, "side": None})
    if _has_value(state.get("name")):
        team_record["name"] = state["name"]
    if str(state.get("side") or "").lower() in ("blue", "red"):
        team_record["side"] = str(state["side"]).lower()
    game["teams"] = list(found.values())


def _event_game_id(event):
    series_state = event.get("seriesState") or {}
    games = series_state.get("games") or []
    if not games or not isinstance(games[-1], dict):
        return None
    return games[-1].get("id")


def _read_sessions(path):
    sessions = []
    current = {}
    dropped = set()
    source_path = Path(path)
    with source_path.open("rb") as compressed_file:
        with zstandard.ZstdDecompressor().stream_reader(compressed_file) as reader:
            line_number = 0
            pending = b""

            def process_line(line, number):
                nonlocal current
                if not any(marker in line for marker in _INTERESTING_MARKERS):
                    return
                try:
                    envelope = orjson.loads(line)
                except orjson.JSONDecodeError as error:
                    raise ValueError(f"Invalid JSON in {source_path} at line {number}") from error
                for event in envelope.get("events", []):
                    kind = _event_type(event)
                    if kind == "grid-started-feed":
                        if current:
                            sessions.append(current)
                        current = {}
                        continue
                    target = event.get("target") or {}
                    actor = event.get("actor") or {}
                    actor_id = actor.get("id")
                    if kind == "series-!started-game":
                        game_id = target.get("id")
                        if game_id:
                            dropped.add(game_id)
                            current.pop(game_id, None)
                        continue
                    if kind == "series-started-game":
                        game_id = target.get("id")
                        if not game_id or game_id in dropped:
                            continue
                        game = current.setdefault(game_id, _new_game(game_id))
                        state = target.get("state") or {}
                        if _has_value(state.get("sequenceNumber")):
                            game["number"] = state["sequenceNumber"]
                        title_version = state.get("titleVersion") or {}
                        if _has_value(title_version.get("name")):
                            game["patch"] = title_version["name"]
                        teams = state.get("teams")
                        if _has_value(teams):
                            game["teams"] = [
                                {
                                    "id": item.get("id"),
                                    "name": item.get("name"),
                                    "side": str(item.get("side", "")).lower() if str(item.get("side", "")).lower() in ("blue", "red") else None,
                                }
                                for item in teams
                                if isinstance(item, dict)
                            ]
                        if _has_value(envelope.get("occurredAt")):
                            game["start_time"] = envelope["occurredAt"]
                        continue
                    if kind in _ACTION_TYPES:
                        game_id = _event_game_id(event)
                        if not game_id or game_id in dropped:
                            continue
                        game = current.setdefault(game_id, _new_game(game_id))
                        _teams_from_actors(game, actor, actor_id)
                        target_state = target.get("state") or {}
                        champion = target_state.get("name")
                        if _has_value(actor_id) and _has_value(champion):
                            game["actions"].append((actor_id, _ACTION_TYPES[kind], champion))
                        continue
                    if kind in _UNDO_TYPES:
                        game_id = _event_game_id(event)
                        if not game_id or game_id in dropped:
                            continue
                        game = current.setdefault(game_id, _new_game(game_id))
                        _teams_from_actors(game, actor, actor_id)
                        champion = (target.get("state") or {}).get("name")
                        action_kind = _UNDO_TYPES[kind]
                        for index in range(len(game["actions"]) - 1, -1, -1):
                            if game["actions"][index] == (actor_id, action_kind, champion):
                                del game["actions"][index]
                                break
                        continue
                    if kind == "team-won-game":
                        game_id = target.get("id")
                        if not game_id or game_id in dropped:
                            continue
                        game = current.setdefault(game_id, _new_game(game_id))
                        if _has_value(actor_id):
                            game["winner"] = actor_id
                return

            while True:
                chunk = reader.read(1024 * 1024)
                if not chunk:
                    break
                pending += chunk
                while b"\n" in pending:
                    raw, pending = pending.split(b"\n", 1)
                    line_number += 1
                    process_line(raw, line_number)
            if pending:
                line_number += 1
                process_line(pending, line_number)
        if current:
            sessions.append(current)
    return sessions, dropped


def _valid_sides(teams):
    sides = [str(team.get("side") or "").lower() for team in teams]
    ids = [team.get("id") for team in teams]
    return (
        len(teams) == 2
        and sides.count("blue") == 1
        and sides.count("red") == 1
        and len(set(ids)) == 2
        and all(team.get("name") for team in teams)
    )


def _format_in_line(raw):
    """The series length named in one feed line, or None when the line does not name one."""
    for event in orjson.loads(raw).get("events", []):
        if _event_type(event) != "tournament-started-series":
            continue
        text = str(((event.get("target") or {}).get("state") or {}).get("format") or "")
        digits = text.rsplit("-", 1)[-1]
        if text.startswith("best-of-") and digits.isdigit():
            return int(digits)
    return None


def read_format(path):
    """Series length from the first `tournament-started-series` event ("best-of-5" gives 5), or None."""
    pending = b""
    lines = 0
    with Path(path).open("rb") as compressed_file:
        with zstandard.ZstdDecompressor().stream_reader(compressed_file) as reader:
            for chunk in iter(lambda: reader.read(1024 * 256), b""):
                pending += chunk
                while b"\n" in pending:
                    raw, pending = pending.split(b"\n", 1)
                    lines += 1
                    if lines > 200:  # the event comes at the start of the feed
                        return None
                    if b"tournament-started-series" in raw:
                        length = _format_in_line(raw)
                        if length is not None:
                            return length
    return None


def read_feed(path):
    """Read and validate one compressed series feed, returning its games and drop counts."""
    sessions, dropped = _read_sessions(path)
    merged = {}
    for session in sessions:
        for game_id, source in session.items():
            if game_id in dropped:
                continue
            game = merged.setdefault(game_id, _new_game(game_id))
            for key in ("number", "patch", "teams", "winner", "start_time"):
                if _has_value(source.get(key)):
                    game[key] = source[key]
            if source["actions"]:
                game["actions"] = list(source["actions"])

    report = Counter()
    report["dropped_undone"] = len(dropped)
    complete = {}
    for game_id, game in merged.items():
        if len(game["actions"]) != 20:
            report["dropped_incomplete"] += 1
            continue
        known = [team for team in game["teams"] if team.get("side") in ("blue", "red")]
        if len(known) == 1 and len(game["teams"]) == 2:
            # One side is known, so the other team has the opposite side.
            other = next(team for team in game["teams"] if team is not known[0])
            other["side"] = "red" if known[0]["side"] == "blue" else "blue"
        if not _valid_sides(game["teams"]):
            report["dropped_invalid_sides"] += 1
            continue
        teams_by_side = {team["side"]: team for team in game["teams"]}
        game["teams"] = [teams_by_side["blue"], teams_by_side["red"]]
        complete[game_id] = game
    return complete, report


def _scheduled_date(value):
    if not value:
        raise ValueError("Series row is missing scheduled_start")
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return parsed.date().isoformat()


def _series_feed_task(task):
    data_dir, row = task
    root = Path(data_dir).resolve()
    feed_path = Path(row["file"])
    if not feed_path.is_absolute():
        feed_path = root / feed_path
    feed_path = feed_path.resolve()
    try:
        feed_path.relative_to(root)
    except ValueError as error:
        raise ValueError(f"Series feed path is outside STL_DATA_DIR: {row['file']}") from error
    games, report = read_feed(feed_path)
    records = sorted(
        games.values(),
        key=lambda game: (0, game["number"]) if game["number"] is not None else (1, game["start_time"] or ""),
    )
    return (
        {
            "id": row["series_id"],
            "event": row["event"],
            "date": _scheduled_date(row["scheduled_start"]),
            "games": records,
            "bo": read_format(feed_path),
        },
        report,
    )


def load_series(data_dir, workers=6):
    """Load complete series concurrently and return normalized records plus a drop Counter."""
    root = Path(data_dir).resolve()
    with (root / "lol" / "series.csv").open("r", encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    tasks = [(str(root), row) for row in rows]
    if not tasks:
        return [], Counter()
    with ProcessPoolExecutor(max_workers=workers) as executor:
        results = list(executor.map(_series_feed_task, tasks))
    series = []
    report = Counter()
    for record, counts in results:
        series.append(record)
        report.update(counts)
    return series, report