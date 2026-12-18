# Task 07: the previous loser's own results, a caution line, a favicon

Repo: this one (`side-contract`). Branch: `task/07-round` (already created; stay on it). Do NOT run `git commit`, `git push`, `git checkout` or `git merge`. The lead does that. TypeScript, HTML, tests.

## Why

A careful reader of the League screen will ask: does blue win because blue is better, or because the stronger team often ends up on blue? The team that won the previous game is often the stronger team. It gets the choice that is left, and in 2026 that is mostly blue. So the win table by side mixes two things. We add one plain caution line and the previous loser's own results, so a coach sees the fair comparison. We claim no cause.

## Data (already in `public-data/league.json`, rebuilt by the lead)

`facts.afterResult` rows now carry `wins`: `{league, year, after: "loss" | "win", cell, games, wins}`. `after: "loss"` rows are the team that lost the previous game (it holds First Selection), counted in the cell it ended up with in the next game, and `wins` is how many of those next games it won. `after: "win"` rows are the same for the team that won the previous game.

## What to build

1. `src/domain/league.ts`: `parseLeague` accepts and checks `wins` on `afterResult` rows (integer, 0 up to `games`; a file without `wins` is refused with a clear message). New export `holderResults(l: League, league: string, year: number)` returning `{ loss: HolderSide, win: HolderSide }` where `HolderSide = { cells: { cell: CellKey, games: number, wins: number }[], games: number, wins: number }` (cells in the order blue-first, blue-second, red-first, red-second, zeros when missing; `games` and `wins` are the sums).
2. `src/ui/league.ts`: under the `Win rate by side and pick order` table add one caution paragraph (class `caution`), exactly: `Blue's rate mixes the side with the team. The team that won the last game is often the stronger one, and it gets the choice that is left, which is usually blue. The next table is a fairer comparison. It shows no cause.`
3. In the section `The previous loser, next game`, after the existing table add a second table `How each team did, by what it ended up with`. For every 2026 league: a row `Lost the previous game` and a row `Won the previous game`, with the four cells as `<wins> of <games> · <percent>` and a last column `All games` (`58 of 130 · 45%` style). The percent uses the existing `percent` helper. Keep the existing table and caption.
4. Favicon: `public/favicon.ico` exists. Add `<link rel="icon" href="./favicon.ico" sizes="32x32">` to `public/index.html`. `scripts/serve.mjs` serves `.ico` as `image/x-icon`. Make sure `scripts/build.mjs` copies it and lists it in the offline assets, and that `scripts/portable.py` and `tests/portable.mjs` include it in the package file list.

## Tests first (they fail before the code exists)

- `tests/league-views.test.mjs` (add): a tiny `League` object built in the test with `afterResult` rows whose numbers you write by hand (for example loss rows: blue-first 4 games 3 wins, red-first 6 games 2 wins; win rows: blue-second 6 games 4 wins, red-second 4 games 1 win): `holderResults` returns `loss.games` 10, `loss.wins` 5, `win.games` 10, `win.wins` 5, and the view text shows `5 of 10 · 50%` for both rows and the exact caution paragraph. `parseLeague` throws for a row with `wins` larger than `games` and for a missing `wins`.
- Same file, real data (read `public-data/league.json`): LCS 2026 `loss` 58 of 130 and `win` 72 of 130; LEC 2026 `loss` 42 of 105 and `win` 63 of 105; the view text contains `58 of 130 · 45%` and `72 of 130 · 55%`.
- `tests/browser-check.mjs` (add to the fresh context section): the caution paragraph is visible on the League view; the new table has 2 rows per 2026 league; `GET /favicon.ico` answers 200 with `image/x-icon`; the page has 0 console messages of type `error` and 0 failed requests during load, League, Opponent, Tracker and Board visits.
- Keep every old assertion. `npm test`, `npm run test:views`, `npm run test:browser`, `npm run portable`, `npm run test:portable` pass.

## Done when

Only these files change: `src/domain/league.ts`, `src/ui/league.ts`, `public/index.html`, `scripts/serve.mjs`, `scripts/build.mjs` (only if needed), `scripts/portable.py`, `tests/`, `docs/tasks/`. Plain short sentences in user text, no dashes between words. Report the assertion counts.
