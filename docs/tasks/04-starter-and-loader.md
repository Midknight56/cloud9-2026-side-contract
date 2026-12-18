# Task 04: starter plan from data, series loader, real default plan

Repo: this one (`side-contract`). Branch: `task/04-starter` (the lead creates it from the merged task 03 before you start). TypeScript and one browser test change.

## Goal

1. A new function `starterPlan` builds a full set of openings and projections for the next game from the real data, so the board is useful at once.
2. A coach can load any real series from the Ledger view.
3. When there is no saved plan, the app opens on a real series (not on the made up practice plan). The made up practice plan stays available through `Plan files` and keeps all its old tests.

Read first: `src/domain/league.ts` (task 03), `src/app.ts`, `src/ui/ledger.ts`, `src/domain/openers.ts`, `src/domain/fixtures.ts`.

## 1. Domain (`src/domain/league.ts`, add these exports)

```ts
export function starterPlan(l: League, contract: Contract): Contract      // returns a copy
export function defaultContract(l: League): Contract
```

`starterPlan(l, contract)`: `us = contract.home`, `them = contract.away` (team names). Take `panelFor` for both (either can be null). `used` = the keys of `replaySeries(contract).used`. Fill the draft for game `contract.history.length + 1` (create it with `emptyGamePlan` if missing; keep its `holder`). Leave the other drafts untouched. If the series is clinched or the next game is above `bestOf`, return the copy unchanged.

For each of the four cells:

- **Scenarios**, two of them, ids `usual` and `squeeze`, names `Their usual bans` and `Squeeze on our best`.
  - `usual` bans: six distinct champion ids. First the opponent's `firstBans` (most `times` first), then the opponent's `record` rows by `picks` descending, then the roster in order. Skip any champion in `used`.
  - `squeeze` bans: the same list, but its last ban is replaced by our most picked eligible champion (from our `record`, skipping used champions and champions already in the list). If we have no panel, leave it equal to `usual` except the last ban, which is the first roster champion not in the list.
  - `opponentOpener`: for the two `-second` cells, the opponent's most picked first pick (`firstPicks` by `picks` descending) that is not in `used` and not in that scenario's bans; if none, their most picked eligible champion not in the bans; if still none, the first eligible roster champion not in the bans. For the two `-first` cells it is the empty string.
- **Cards**, three per cell, ids `c1`, `c2`, `c3`.
  - Rank our eligible champions: by our `record` `picks` descending, then `wins` descending, then name. If we have fewer than 6, fill from the roster in order.
  - `-first` cells: the top three champions, one pick each. `-second` cells: the first three pairs (taking candidates in rank order, pair `i` with `j` for `i < j`) whose first roles differ; each pick's role is the champion's first role (`roles[0]`).
  - `name`: champion names joined by ` + `. `rationale`: for one champion `<picks> picks and <wins> wins for <us> in 2026` (or `No 2026 games for <us> with this champion yet` when picks is 0), for two champions the two sentences joined by `. `, cut to 240 characters. `grade`: `suggestGrade(...).grade` for a one pick card, the lower of the two grades for a pair (calling `suggestGrade` with `us`, `them`, the champion id and `used`).
- `review` stays `null` (the coach confirms the review).

`defaultContract(l)`: the most recent series of Cloud9 Kia with at least 3 games, loaded with `contractFromSeries(l, index, 'Cloud9 Kia', 2)` and passed through `starterPlan`. If Cloud9 Kia has no such series, use the most recent series with at least 3 games for the team that has the most games in `panelTeams`.

## 2. Series loader in the Ledger view

In `src/ui/ledger.ts` (and wiring in `src/app.ts`): a `<details id="loader">` block at the top of the Ledger view titled `Load a real series`, closed by default except when the plan has no history. It holds a small form: `Our team` select (names from `panelTeams`; default the current `model.home` when it is in the list), `Opponent` select (`Any team` or one name), `Games already played` number input (0 to 4; default 2, clamped to the series length minus one when loaded), and a results table of `seriesEntries` (the 12 most recent that match; columns `Date`, `Event`, `Teams`, `Score`, `Games`) where each row has a button `Load` (aria-label `Load <teams> from <date>`). A click builds `starterPlan(league, contractFromSeries(league, index, ourTeam, upTo))` and applies it with the existing `replace(...)` function (so Undo works), then shows the board with the announcement `Series loaded. Review the openings and confirm them.`. When `league` data is missing show the text `League data did not load. Reload the page.` in place of the form.
Also: when `model.provenance === 'league'` the ledger does not show the practice replay buttons (they are for the practice plan only).

## 3. Load the data and open on it

- `src/app.ts` loads `./league.json` before the first render (`fetch`, `cache: 'no-store'`, `parseLeague`; on any failure keep `league = null` and carry on with the practice plan, so the app still works offline when the file is missing).
- The fresh plan (no saved plan, or a saved plan that cannot be read) is `defaultContract(league)` when `league` loaded, else `practiceContract()`. A saved plan is restored as it is today.
- The `Plan files` dialog gets one more button `Load a real series` that closes the dialog and opens the Ledger view with the loader open. The existing `Load Game 3 practice` and `Start a blank plan` buttons stay.
- The service worker list in `scripts/build.mjs` already holds `league.json` (task 03).

## Tests (write FIRST; they fail before the code exists)

1. `tests/starter.test.mjs` (node:test, imports from `../dist/...` and reads `public-data/league.json`):
   - For every 15th series in the file (and every series with 3 or more games, up to 80 series), for both teams as `ourTeam`, with `upTo` equal to the games count minus 1 (min 0, max `bestOf - 1`): when the next game is within `bestOf` and the series is not clinched, `parseContract` accepts the result of `starterPlan(...)`, `assess(...)` shows `issues.length === 0` for all four cells and `canReview` true for all four, every card grade is an integer 1 to 9, no scenario ban is in the used set, and a `-second` cell's opener is not in its bans.
   - `defaultContract` has `provenance 'league'`, `home` `Cloud9 Kia`, `history.length` 2, a holder set for game 3, and `replaySeries` shows no errors.
   - Determinism: calling `starterPlan` twice gives deep equal results.
   - Add the script `"test:starter": "npm run build && node --test tests/starter.test.mjs"`.
2. Browser test: in `tests/browser-check.mjs` the existing steps start from the practice plan. Keep every existing step and assertion. Insert, right after the first page load and before the first old assertion, the steps that open `Plan files` and click `Load Game 3 practice` (so the old flow runs on the practice plan as before). Then ADD a second, new section at the end of the file that: opens the app in a fresh browser context (empty storage), asserts the first page text names `Cloud9 Kia` and does not contain the words `practice`, `invented`, `sample` or `demo`; opens the Ledger, opens the loader, picks `Team Liquid Alienware` as our team, loads the first listed series, asserts the board shows that team name and that the heading is no longer an error; clicks Undo and checks that the earlier plan comes back.
3. `npm test` and `npm run test:browser` and `npm run test:portable` still pass (`scripts/portable.py --check`; if the portable check lists files, add `league.json` to its expected list).

## Done when

- `npm run test:starter`, `npm test`, `npm run test:browser` pass. Say in your answer how many assertions the new browser section has.
- Only these files change: `src/domain/league.ts`, `src/app.ts`, `src/ui/ledger.ts`, `tests/starter.test.mjs`, `tests/browser-check.mjs`, `scripts/portable.py` (only if needed), `package.json` (scripts), `docs/tasks/`.
- No dashes between words in any text a user can see.
