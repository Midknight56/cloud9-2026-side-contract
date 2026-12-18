# Task 05: League facts screen, opponent panel, draft tracker, grade hints

Repo: this one (`side-contract`). Branch: `task/05-views` (the lead creates it from the merged task 04 before you start). TypeScript, CSS, HTML and browser tests. Read first: `src/app.ts`, `src/ui/board.ts`, `src/ui/ledger.ts`, `src/ui/drawer.ts`, `src/ui/html.ts`, `src/domain/league.ts`, `public/index.html`, `public/style.css`, `tests/browser-check.mjs`.

## Goal

Three new views and one helper, all in the Side Contract look (dark green background `#172C22`, cream ink `#F1F8D0`, lime accent `#C3ED4C`, slab serif headings; reuse the existing classes and variables, add new rules in `public/interactions.css` or a new `public/league.css` that `public/index.html` links):

1. **League** view: real First Selection facts. It is the first tab and the first screen when the plan is a real series (`provenance === 'league'`) or no plan has history.
2. **Opponent** view: a panel for any team.
3. **Tracker** view: a 20 step draft with Fearless checks and what is left by role.
4. **Grade hint** in the opening card editor: a data suggested grade with its inputs.

The nav in `public/index.html` becomes: `League`, `Opponent`, `Board`, `Tracker`, `Ledger`, `Setup`, `Handout` (data-view values `league`, `opponent`, `board`, `tracker`, `history`, `setup`, `sheet`; keep the existing four values unchanged). The footer link text `2026 First Selection` stays and a link `Who holds First Selection` to the rulebook note is added: the rulebook note is `docs/RULES-SOURCE.md`, which is not served, so link instead to the two rulebook PDFs named in that file (use their URLs from the file) with the text `LCS rulebook 2.6.5` and `LEC rulebook 6.8.5`.
Initial view: `league` when `league` data loaded and (`model.provenance === 'league'` or `model.history.length === 0`), else `board`. The `replace()` function and the practice buttons still land on `board`, as now, so the old tests keep working.

## 1. League view (`src/ui/league.ts`, function `leagueView(l: League, model: Contract)`)

- `<h1 id="main-title">`: the `sideReading` sentence of the scope of the plan's league (the league of `panelFor(model.home)`; default LCS 2026): `In LCS 2026 the red side had first pick in 139 of 205 games. Blue won 59% of games.` One line under it: `Source: GRID match data, <N> series, <first date> to <last date>.` (the numbers come from `l.series`).
- A table `First pick by side` (rows from `scopes(l)`: League, Year, Blue side first pick, Red side first pick, Total).
- A table `Win rate by side and pick order` for the scopes of year 2026: League, then four columns `Blue, first pick`, `Blue, second pick`, `Red, first pick`, `Red, second pick`, each `wins of games · percent`.
- A table `The previous loser, next game` for the 2026 scopes: the team that lost a game, counted in the side and pick order it had in the next game: four columns of counts with the share. A caption: `In Game 2 and later the team that lost the previous game holds First Selection (LCS rulebook 2.6.5, LEC rulebook 6.8.5). It takes a side or a pick order, and the other team takes what is left.`
- Two buttons: `Open the board for <home>` (goes to the board) and `Look at an opponent` (goes to the Opponent view).
- A `<details>` `How to read this`: counts are of complete drafts in the data; a cell with fewer than 60 games is a lead, not a law (this is the one place for the careful words).
- The default screen has no word `invented`, `practice`, `sample`, `demo`, `simulated`.

## 2. Opponent view (`opponentView(l, model, selected: string)`)

- A select `Opponent` of `panelTeams(l)` (default `model.away`, else the first team). The choice is kept in a module variable in `app.ts` (not saved to the plan).
- `<h1>`: `<Team>, 2026`. Then, from `panelFor`: a table `Games by side and pick order` (four cells with games, wins, win percent); a table `After a loss` and `After a win` (cell counts); a list `First pick when open` (top 8 of `firstPicks`: `<Champion> · picked <picks> of <open> times it was open`; add `Champion` names from `l.champions`); a list `First three bans` (top 8 of `firstBans`: `<Champion> · <times> times`).
- A block `Series between <home> and <team>` using `seriesEntries(l, { team: model.home, opponent: selected })` (up to 8 rows) with a `Load` button per row that works exactly like the loader of task 04 (`starterPlan(league, contractFromSeries(...))` through `replace`).
- If `panelFor` is null the view says `No 2026 games for this team.`.

## 3. Tracker view (`src/ui/tracker.ts`, `trackerView(model, value, state)`)

State in `app.ts` (not saved): `{ firstPick: 'home' | 'away', chosen: string[] }`. Defaults: `firstPick` = the plan's next-game holder when it is set, else `'home'`; `chosen` empty. Radio group `First pick` with the two team names.

- An ordered list of the 20 steps from `trackerSteps(model, firstPick, chosen, used)` where `used` = `assess(model).series.used` keys. Each row: position `1 of 20`, team name, `Ban` or `Pick`, and for the step to fill next a `<select>` of the eligible champions (not used earlier in the series, not already chosen in this draft); done steps show the champion name and an `Undo last` button on the last done step only. A step with `legal: false` shows its `reason` in a visible message.
- A side card `What is left by role` from `leftByRole(model, used, inGame)` (`inGame` = champions chosen so far): `Top 31 of 38`, and so on, with a short bar for each role. Under it, for Games 3 to 5 (`model.history.length >= 2`), one line `Game <n>: <k> champions are out of the pool because of Fearless Draft.`
- Buttons: `Clear the draft`, and (only when 20 steps are done) a form `Record as Game <n>` with a `Winner` select and a button that adds the game to the ledger: `home` = our five picks in order, `away` = their five, `bans` = the ten bans in order, then `replace`-free edit through `edit(...)` so Undo works, and goes to the Ledger view. A recorded game that makes the series invalid shows the ledger errors as usual.
- No timers, no network.

## 4. Grade hint in the card editor

In the card editor form (`src/ui/drawer.ts`), under the `Coach grade` input add `<p id="grade-hint" class="grade-hint" aria-live="polite"></p>`. Filling it is done in `src/app.ts` on `change` of any `select[name^="pick-"]` in the card form (and once when the editor opens): when a champion is chosen, show `Data suggests <n> of 9` (lowest value for a pair) with a `Use <n>` button (`data-action="use-suggestion"`, sets the grade input) and a `<details>` `Why` listing the `inputs` of `suggestGrade` as `label: value`. When `league` data or a panel is missing, show nothing. The coach can always type another grade.

## Tests (write FIRST; they fail before the code exists)

1. `tests/league-views.test.mjs` (node:test, imports `../dist/ui/league.js` and `../dist/ui/tracker.js`, reads the real `public-data/league.json`): `leagueView` text contains the exact headline sentence for LCS 2026 and the numbers `66`, `139`, `40 of 66` and `80 of 139`; has no banned word; `opponentView` for `Team Liquid Alienware` shows `56` games and `Orianna`; `trackerView` with 20 empty steps has 20 rows and the radio group; with `chosen` holding a champion twice the second step shows a reason. Add the script `"test:views": "npm run build && node --test tests/league-views.test.mjs"`.
2. In `tests/browser-check.mjs` add a section for a fresh context (empty storage) after the one task 04 added: the first screen is the League view and its `<h1>` equals the headline sentence; every nav button changes the view and `aria-current`; in the Opponent view choose `LYON` and see `59`; in the Tracker choose the first six bans, check that a seventh pick of an already banned champion is refused with a visible reason, check the role card changes; open the card editor on the Board, choose a champion and see the grade hint appear, press `Use`, save the card; no page errors, no requests to another origin; at a 390 by 844 viewport no horizontal page scroll and every button is 44px high or more.
3. `npm test`, `npm run test:views`, `npm run test:browser`, `npm run test:portable` pass. If `scripts/portable.py` has a file list, extend it for any new file.

## Done when

- All of the above pass; report the new assertion count of the browser section and give a screenshot path per new view at 1440 wide in `test-results/` (not committed).
- Changed files: `src/app.ts`, `src/ui/league.ts`, `src/ui/tracker.ts`, `src/ui/drawer.ts`, `src/ui/html.ts` (only if needed), `public/index.html`, `public/*.css`, `tests/`, `scripts/` (only if needed), `package.json` (scripts), `docs/tasks/`.
- Every user visible text: short plain sentences, no dashes between words.
