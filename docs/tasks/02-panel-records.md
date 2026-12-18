# Task 02: champion records inside each team panel, and a test for the series length

Repo: this one (`side-contract`). Branch: `task/02-domain` (already created from `task/01-prepare`). Python only, in `prepare/`. Do not touch `src/` or `public/`.

## Goal

The grade suggestions in the next task need, per team and champion, what the team did with it in 2026 games. Add a `record` list to every panel in `public-data/league.json`. Also add a missing test for `read_format`.

## `record` (in `prepare/facts.py`, inside each panel)

`record`: list of `{champion: idx, games: n, picks: n, wins: n, bannedBy: n, bannedAgainst: n, firstThreeBans: n}` for every champion where any of the counters is above 0, sorted by `picks` descending, then `bannedAgainst` descending, then champion name. In the panel's games (2026 games of the team, complete drafts only):

- `games`: the team's games in the panel (the same for every row, kept so a row is self contained).
- `picks`: games where the team picked the champion. `wins`: of those, games the team won (a game with no known winner counts as not won and is not counted in `wins`).
- `bannedBy`: bans by the team (any of its ban actions) of the champion. `bannedAgainst`: bans by the other team of it. `firstThreeBans`: how many of the team's bans of this champion were among its first three ban actions in the game (the existing `firstBans` list already counts these; keep `firstBans` as it is).

## Tests (write them FIRST)

1. In `prepare/tests/test_facts.py` add a case on the existing hand counted set of drafts: write down by hand every `record` row of one team (champion, picks, wins, bannedBy, bannedAgainst, firstThreeBans) as literals and compare. Include a game with no winner.
2. In `prepare/tests/test_reader.py` add tests for `read_format`: a feed with `tournament-started-series` carrying `target.state.format` `"best-of-5"` gives 5; `"best-of-1"` gives 1; no such event gives None; a format string such as `"regular"` gives None. The fixture writer in `prepare/tests/fixture.py` needs a way to add that event (add an optional `series_format` argument). The event shape is `{"type": "tournament-started-series", "target": {"state": {"format": "best-of-5"}}}`, placed in an envelope before the draft events.
3. In `prepare/tests/test_real_totals.py` add (skipped without `public-data/league.json`): Team Liquid Alienware, LCS 2026: the record row of Orianna has `picks` 8; LYON, Varus: `picks` 6 and `bannedAgainst` 23; every series has `bo` in 0, 1, 3 or 5 and at least 700 series have `bo` above 0.

## Done when

- All `prepare` tests pass: `python -m unittest discover -s prepare/tests -t .`
- Run `python prepare/run.py` with `STL_DATA_DIR` set, so `public-data/league.json` is rebuilt. It must stay under 1.2 MB. Check the size and say it in your final answer.
- Only `prepare/`, `public-data/league.json` and `docs/tasks/` changed.
