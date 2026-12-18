# Task 01: prepare step (series, First Selection facts, team panels, champion roles)

Repo: this one (`side-contract`). Branch: `task/01-prepare`. Python only, in a new folder `prepare/`. Do not touch `src/`, `public/`, `scripts/`, `tests/*.mjs`.

## Goal

A command `python prepare/run.py` reads the licensed League of Legends starter data and writes ONE small file, `public-data/league.json`, plus the text file `public-data/DATA-NOTICE.md`. The data folder comes from the environment variable `STL_DATA_DIR`. The command refuses to run when it is unset or inside this repo.

Install needs: `requirements.txt` with `orjson==3.13.0` and `zstandard==0.26.0` (create it). Tests run with `python -m unittest discover -s prepare/tests -t .` from the repo root. Add `"test:prepare": "python -m unittest discover -s prepare/tests -t ."` to `package.json` scripts. Add `prepare/__init__.py` and `prepare/tests/__init__.py`.

## Feed format (all you get)

`<STL_DATA_DIR>/lol/series.csv`: columns `series_id,event,stage,scheduled_start,teams,file`. `file` is a path under `STL_DATA_DIR`. Open each with `zstandard` stream reader, read line by line, parse each line with `orjson`. A line is an envelope `{"id","occurredAt","seriesId","sequenceNumber","events":[...]}`. Skip a line unless its raw bytes contain one of: `picked-character`, `banned-character`, `started-game`, `team-won-game`, `grid-started-feed`.

| Event type | Meaning | Fields |
| --- | --- | --- |
| `series-started-game` | A game starts | `target.id` = game id. `target.state.sequenceNumber` = game number. `target.state.titleVersion.name` = patch. `target.state.teams` = `[{id, name, side}]`, side is `blue` or `red`. Envelope `occurredAt` = start time |
| `series-!started-game` | Start undone | `target.id` = game id: drop that game |
| `team-picked-character`, `team-banned-character` | A pick or ban | `actor.id` = team id, `actor.state.name`, `actor.state.side`, `target.state.name` = champion. The GAME id is `seriesState.games[-1].id`. It is NOT `actor.state.game.id` (that is the team id) |
| `team-!picked-character`, `team-!banned-character` | Undo | Remove the latest earlier action of the same kind, same champion, same team in that game |
| `team-won-game` | Winner | `actor.id` = winning team id, `target.id` = game id |

Draft events come BEFORE `series-started-game` of the same game: create the game record on the first draft action and fill the number, patch and teams later. Merge by game id; a game id may appear in two feed sessions (`grid-started-feed` marks a new session): keep one record per game id with the later non-empty values. A draft is complete when it has exactly 20 actions after undo. The player lists come from `meta/rosters.csv` (below), not from the feed.

`<STL_DATA_DIR>/meta/rosters.csv` columns: `title,series_id,game_id,game_number,team_id,team_name,side,player_id,player_name,character_id,character_name,participation_status,session`. Use rows with `title == lol`. Five rows per team per game (17 rows have six: skip any team-game that does not have exactly five). Row order inside a team is NOT lane order. There is no role column anywhere in the data.

## Files

1. `prepare/reader.py`: `read_feed(path)` for one series file and `load_series(data_dir, workers=6)` returning all series with their complete drafts (use `ProcessPoolExecutor`, worker function at module level). A series result holds: series id, event name, date (`YYYY-MM-DD` of `scheduled_start`), and its games sorted by game number (fall back to start time) with: game number, patch, the two teams (id, name, side), winner team id or None, the 20 ordered actions `(team_id, "ban"|"pick", champion)`. Games that are not complete, or whose sides are not exactly one blue and one red, are dropped and counted in a report `Counter`.
2. `prepare/roles.py`: lane roles for champions (below).
3. `prepare/facts.py`: league facts and team panels (below).
4. `prepare/run.py`: the command. Writes `public-data/league.json` (compact, sorted, same bytes on every run) and fills the notice file.
5. `prepare/tests/fixture.py`, `test_reader.py`, `test_roles.py`, `test_facts.py`, `test_run.py`, `test_real_totals.py`.
6. `public-data/DATA-NOTICE.md`: source (Cloud9 x JetBrains hackathon GRID starter data, League of Legends), date range, series count, game count, what is not included (no raw feed files, no event ids, no timings, no player names or ids), a line that all numbers are counts made by this tool. Placeholders `{{SERIES}} {{GAMES}} {{FIRST}} {{LAST}}` are filled by `run.py`. Short plain sentences, no dashes between words.

## Lane roles (`prepare/roles.py`)

Goal: for every champion, the lane roles it is played in, from who played it.

Method (fixed, deterministic):
1. Input: for each team-game, five `(player_id, champion)` pairs from `rosters.csv`.
2. Roles are `Top, Jungle, Mid, Bot, Support` in that order. Seed table `c[champion][role]`: a champion in the SEEDS list gets weight 10 for its role and 0.1 for the others; every other champion gets 1 for each role. Seeds (names exactly as in the data; ignore a seed that does not occur):
   - Top: Renekton, Gnar, Ornn, Sion, Malphite, Camille, Jax, Fiora, Kled, Garen
   - Jungle: Lee Sin, Elise, Nidalee, Kindred, Xin Zhao, Vi, Sejuani, Viego, Nocturne, Graves
   - Mid: Ahri, Syndra, Viktor, Azir, Orianna, Cassiopeia, Zed, Akali, Taliyah, Corki
   - Bot: Jinx, Kai'Sa, Ezreal, Aphelios, Zeri, Caitlyn, Varus, Jhin, Ashe, Lucian
   - Support: Nautilus, Thresh, Rakan, Alistar, Lulu, Braum, Leona, Renata Glasc, Rell, Milio
3. Player table `p[player][role]` starts at 1 for each role.
4. Repeat 12 rounds: for each team-game choose the one assignment of the five players to the five distinct roles (try all 120) that maximizes the sum of `log(c[champion][role]) + log(p[player][role] / sum of p[player])`. Break ties by the first assignment in lexicographic order of role indexes. Count the chosen role for each champion and each player. After the round, set `c[champion][role] = count + prior` where prior is the seed weight (for a seeded champion) or 1 divided by 5 otherwise, and `p[player][role] = count + 1`.
5. Output per champion: `games` (number of team-games), `roleGames` (count per role from the last round), and `roles`: the roles whose share of the champion's games is at least 20 percent and whose count is at least 2, sorted by count descending. If none qualifies, the single role with the highest count. A champion with fewer than 3 games gets only its top role.

Tests: a made-up league (invented names) where five fixed players always play the same roles with champions that have clear roles: the method recovers the roles of the non-seeded champions. A flex champion played in two roles gets both. The method gives the same result twice. Real test (skipped without data): the following held-out champions (NOT in the seed list) must have the expected role as their top role, for those with 5 or more games: Aatrox Top, Ambessa Top, K'Sante Top, Gangplank Top, Maokai Jungle, Skarner Jungle, Wukong Jungle, Bel'Veth Jungle, Ryze Mid, Vex Mid, Annie Mid, Hwei Mid, Sivir Bot, Smolder Bot, Draven Bot, Miss Fortune Bot, Tristana Bot, Yuumi Support, Soraka Support, Janna Support, Bard Support. At least 90 percent must match. Write the result (matches of how many) into `league.json` under `roleCheck`.

## `league.json` content

```
{"version": 1,
 "champions": [{"name", "id", "roles": [...], "games": n, "roleGames": {"Top": n, ...}}],   // sorted by name
 "teams": [names sorted],
 "events": [{"name", "league", "year", "split"}],
 "series": [{"i": index by date then id, "e": event idx, "d": date, "t": [team idx, team idx],
             "g": [{"n": game number, "p": patch, "b": blue team idx, "r": red team idx, "w": winner team idx or -1,
                    "f": "b" or "r" (side that took the first pick),
                    "a": [[side letter "b"/"r", "ban"/"pick" as 0/1, champion idx] x 20]}]}],
 "facts": {...},
 "panels": [...],
 "roleCheck": {"checked": n, "matched": n}}
```

`id` for a champion: lower case, remove apostrophes and dots, replace every run of other characters with one hyphen, trim hyphens (`K'Sante` is `ksante`, `Jarvan IV` is `jarvan-iv`, `Nunu & Willump` is `nunu-willump`). Ids must be unique; if two collide, fail with a clear error.

League is the part of the event name before ` - ` and year is the four digits at the end (`LCS - Split 1 2026` gives LCS and 2026; `LTA North - Split 2 2025` gives `LTA North`). Cell names: `blue-first`, `blue-second`, `red-first`, `red-second` (side, then pick order: first means the team that makes the first pick).

### `facts`

- `firstPickSide`: list of `{league, year, blue, red}` = games where the first pick came from the blue side, from the red side.
- `winByCell`: list of `{league, year, cell, games, wins}` = games a team played in that cell and wins.
- `afterResult`: list of `{league, year, after: "loss"|"win", cell, games}`: for each pair of consecutive games (number n and n+1, both complete, same series), the team that lost (or won) game n, counted in the cell it had in game n+1.

### `panels` (year 2026 only, every team that played in 2026)

`{team (idx), league, year, games, cells: {cell: {games, wins}}, afterLoss: {cell: games}, afterWin: {cell: games}, firstPicks: [{champion idx, picks, open, games}], firstBans: [{champion idx, times}]}`.
- `firstPicks`: for games where the team had the first pick: the champion it took as its first pick action, how many times (`picks`), and in how many of those games it was open at that turn (`open`; open = not banned before and not picked before that turn, and not picked in an earlier game of the series by either team). `games` = games where the team had first pick. List every champion with `open > 0`, sorted by `picks` descending, then name.
- `firstBans`: bans that were among the team's first three ban actions in a game, per champion, sorted by `times` descending, then name.

## Tests to write FIRST (they must fail before the code exists)

Use invented names and a fixture writer (`prepare/tests/fixture.py`) that writes a temp data folder with `lol/series.csv`, `lol/events_<id>_grid.jsonl.zst` and `meta/rosters.csv`.

1. Reader: game id from `seriesState.games[-1].id` (the `actor.state.game.id` field holds the team id and must be ignored); draft events before `series-started-game` still get number, patch and teams; an undo event removes the action and a 19 action game is dropped; `series-!started-game` drops the game; a game with two blue teams is dropped and counted.
2. Facts, on a hand counted set of 6 drafts in 3 series (write every expected number as a literal in the test): `firstPickSide`, `winByCell`, `afterResult` (the loser of game 1 is counted in its game 2 cell), a panel's `firstPicks` open count where an earlier game's pick closes the champion, `firstBans` limited to the first three bans.
3. `run.py`: writes the file; second run gives identical bytes; no key named `id` on a series, game or team record; refuses an unset `STL_DATA_DIR`; refuses a folder inside the repo.
4. Real totals (skipped when `public-data/league.json` is missing): 1,709 games; first pick side 2025: blue 1,268 and red 0 over all leagues; LCS 2026 blue 66, red 139; LEC 2026 blue 137, red 99. `winByCell` LCS 2026: blue-first 40 of 66, blue-second 80 of 139, red-first 59 of 139, red-second 26 of 66; LEC 2026: blue-first 75 of 137, blue-second 46 of 99, red-first 53 of 99, red-second 62 of 137. `afterResult` loss, LCS 2026: red-first 80, red-second 34, blue-first 9, blue-second 7 (130 games); LEC 2026: red-first 24, red-second 46, blue-first 21, blue-second 14 (105 games). If your count differs, do not change the test: report the gap and the likely cause.

## Done when

- All new tests pass (the real test skipped without data). `npm test` still passes.
- `git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$'` prints nothing. No fixture data file is committed.
- Only `prepare/`, `requirements.txt`, `package.json` (one line), `public-data/DATA-NOTICE.md` and `docs/tasks/` changed.
