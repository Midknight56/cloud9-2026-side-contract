# Task 03: the league data layer in TypeScript (no screens yet)

Repo: this one (`side-contract`). Branch: `task/03-league` (create it from the merged result of task 02: the lead has done that before you start). TypeScript only. New files: `src/domain/league.ts`, `tests/league.test.mjs`. Allowed small edits: `src/domain/model.ts` (the `provenance` list, see below) and `scripts/build.mjs` (copy `public-data/league.json` to `dist/league.json` and list it as an asset). Do not edit `src/app.ts`, `src/ui/*`, `public/*`.

## Goal

Everything the new screens need, as pure functions tested against the real file `public-data/league.json`:

1. real facts for the First Selection screen,
2. a team panel for any opponent,
3. a real champion roster with lane roles,
4. a list of real series and a loader that turns a real series into a `Contract` the existing board accepts,
5. data suggested grades for opening cards,
6. a 20 step draft tracker with Fearless checks and "what is left by role".

## The file

`league.json` (read it with `JSON.parse`, then your `parseLeague`): `{version, champions: [{name, id, roles: Role[], games, roleGames}], teams: [names], events: [{name, league, year, split}], series: [{i, e, d, t: [teamIdx, teamIdx], bo, g: [{n, p, b, r, w, f, a}]}], facts: {firstPickSide: [{league, year, blue, red}], winByCell: [{league, year, cell, games, wins}], afterResult: [{league, year, after, cell, games}]}, panels: [...], roleCheck}`.

- In a series game: `n` game number, `p` patch, `b` blue team idx, `r` red team idx, `w` winner team idx or -1, `f` `"b"` or `"r"` = the side that has the first pick, `a` = 20 actions `[side, kind, champIdx]` where side is `"b"`/`"r"` and kind is 0 for a ban and 1 for a pick. `bo` is the series length (1, 3 or 5), or 0 when unknown.
- A panel (2026 only): `{team, league, year, games, cells: {cell: {games, wins}}, afterLoss: {cell: games}, afterWin: {cell: games}, firstPicks: [{champion, picks, open, games}], firstBans: [{champion, times}], record: [{champion, games, picks, wins, bannedBy, bannedAgainst, firstThreeBans}]}`. Cells are `blue-first`, `blue-second`, `red-first`, `red-second`. `champion` is an index into `champions`, `team` an index into `teams`.
- The ban and pick order of a game: positions 0 to 19 are `bbbbbbppppppbbbbpppp` (one game in the data differs; ignore that) and the team that acts at each position is `ABABABABBAABBABABAAB` where A is the team with the FIRST PICK (it also bans first, even on the red side) and B the other team.

## Exports of `src/domain/league.ts`

```ts
export interface League { champions: LeagueChampion[]; teams: string[]; events: LeagueEvent[]; series: LeagueSeries[]; facts: LeagueFacts; panels: Panel[] }
export function parseLeague(value: unknown): League   // throws Error with a clear message on a bad file (missing list, index out of range, actions not 20 long)
export function percent(wins: number, games: number): string      // "59%", whole percent, round half up; "none" when games is 0
export interface Scope { league: string; year: number; games: number; firstPickBlue: number; firstPickRed: number; cells: { cell: CellKey; games: number; wins: number }[]; afterLoss: { cell: CellKey; games: number }[]; afterWin: { cell: CellKey; games: number }[] }
export function scopes(l: League): Scope[]                 // sorted by year descending, then league; all four cells present in each, in the order blue-first, blue-second, red-first, red-second, games 0 when missing; games = firstPickBlue + firstPickRed
export function sideReading(s: Scope): string              // e.g. "In LCS 2026 the red side had first pick in 139 of 205 games. Blue won 59% of games."  (Blue wins = blue-first plus blue-second wins over blue-first plus blue-second games.) When the first pick came from one side only (2025): "In LCK 2025 the blue side had first pick in all 554 games."
export function panelTeams(l: League): { team: string; league: string; games: number }[]   // sorted by team name
export function panelFor(l: League, team: string): Panel | null
export function rosterFor(l: League): Champion[]          // Champion from model.ts: id, name, roles, disabled false; sorted by name
export interface SeriesEntry { index: number; date: string; league: string; split: string; year: number; teams: [string, string]; bestOf: 1 | 3 | 5; games: number; score: string; winner: string }
export function seriesEntries(l: League, filter?: { team?: string; opponent?: string; league?: string; year?: number }): SeriesEntry[]   // date descending, then index
export function contractFromSeries(l: League, seriesIndex: number, ourTeam: string, upTo?: number): Contract
export interface GradeSuggestion { grade: number; inputs: { label: string; value: string }[]; note: string }
export function suggestGrade(l: League, opts: { us: string; them: string; champion: string; used: ReadonlySet<string> /* champion ids already picked in this series */ }): GradeSuggestion
export interface TrackerStep { position: number; team: 'home' | 'away'; kind: 'ban' | 'pick'; champion: string | null; legal: boolean; reason: string }
export function trackerSteps(model: Contract, firstPick: 'home' | 'away', chosen: string[], used: ReadonlySet<string>): TrackerStep[]    // 20 steps; `chosen` holds champion ids for the steps done so far; `reason` is empty when legal, else why not ("Already picked in Game 2", "Banned earlier in this game", "Picked earlier in this game", "Outside the event pool")
export function leftByRole(model: Contract, used: ReadonlySet<string>, inGame: ReadonlySet<string>): { role: Role; left: number; total: number }[]   // eligible champions whose FIRST role is this role, not used earlier in the series and not taken in this game; total = eligible at series start. Order Top, Jungle, Mid, Bot, Support
```

### `contractFromSeries`

- `ourTeam` must be one of the two teams of the series; throw otherwise. `home` = ourTeam, `away` = the other.
- `title` = `<home> vs <away>` + ` · ` + event split and year (for example `Team Liquid Alienware vs LYON · Split 2 2026`). `bestOf` = `bo` when it is 3 or 5; for `bo` 1 use 3 (the board needs 3 or 5) and for `bo` 0 use 5 when the series has more than 3 games, else 3. `format` = the existing `RULES` constant, `provenance` = `'league'` (add `'league'` to the allowed values in `parseContract` and to the `Contract.provenance` type; the existing code that tests `provenance === 'practice'` must keep working), `patch` = patch of the last loaded game, `formatSource` = `League rulebooks 2026: LCS section 2.6.5 and LEC section 6.8.5 (loser of the previous game holds First Selection)` (this exact text, 240 characters at most), `rulesConfirmed` true, `roster` = `rosterFor`.
- `history`: the first `upTo` games (default: all games but the last, never below 0, never more than `bestOf - 1`). Each: `game` number (renumber 1..n by order), `winner` `'home'`/`'away'`/`null`, `home` = the five champion ids our team picked in pick order, `away` the same for the other team, `bans` = the ten ban ids in ban order.
- `drafts`: one `GamePlan` per game number from 1 to `bestOf` (use `emptyGamePlan`); for the next game (`history.length + 1`) set `holder`: `'home'` or `'away'` = the team that LOST the previous game; `null` for Game 1.
- The result must pass `parseContract`, and `replaySeries` must report no errors for it, for EVERY series in the file and EVERY `ourTeam` (both sides) at the default `upTo`. This is a test.

### `suggestGrade`

Uses the panel of `us` and of `them` (both 2026). Start at 5. Add:

| Input | Rule |
| --- | --- |
| Our record | our `record` row for the champion: if `picks >= 3` and `wins/picks >= 0.6` add 2; if `picks >= 3` and `wins/picks >= 0.5` add 1; if `picks >= 3` and `wins/picks < 0.4` subtract 1; if `picks` is 1 or 2 add 0 |
| How often we play it | `picks / games >= 0.2` add 1 |
| Opponent ban pressure | their `firstThreeBans` for the champion divided by their `games`: `>= 0.3` subtract 2, `>= 0.15` subtract 1 |
| Opponent plays it | their `picks / games >= 0.25` subtract 1 (it may be taken before us) |
| Already used | `used` holds the champion id: grade 1 and note `Already picked earlier in this series` |
| No data | `us` has no panel: grade 5, note `No 2026 games for this team` |

Clamp to 1..9. `inputs` lists every row that was used with its numbers as text (for example `{label: 'Our record', value: '3 wins in 5 games'}`), also rows that added 0. `note` is one plain sentence.

### `trackerSteps` and `leftByRole`

`trackerSteps`: build the 20 steps from the order rule above, with the team `home`/`away` mapped from `firstPick`. For step `i` with a champion in `chosen[i]`: check legality in order: outside the roster or disabled, in `used` (picked in an earlier game), already chosen earlier in this game (reason `Banned earlier in this game` when the earlier use was a ban, else `Picked earlier in this game`). Steps after `chosen.length` have `champion` null and `legal` true.

## Tests (write FIRST; they must fail before the code exists)

`tests/league.test.mjs` with `node:test`, importing `../dist/domain/league.js` and reading `public-data/league.json`. Add the script `"test:league": "npm run build && node --test tests/league.test.mjs"` to `package.json`. Keep `npm test` working (it runs `tests/*.test.mjs`, so the new file runs there too).

1. `parseLeague` throws on: no `series` list; an action list of 19; a champion index outside the list.
2. `scopes`: LCS 2026 has `firstPickBlue` 66 and `firstPickRed` 139; LEC 2026 137 and 99; every 2025 scope has `firstPickRed` 0. `sideReading` for LCS 2026 gives exactly `In LCS 2026 the red side had first pick in 139 of 205 games. Blue won 59% of games.`
3. `panelFor`: Team Liquid Alienware has `games` 56; its `afterLoss` cells sum to its number of lost games after a previous game (assert only that the sum is above 20 and below 56).
4. `rosterFor`: unique ids; every champion has 1 to 3 roles; Orianna's roles include Mid.
5. `contractFromSeries` for ALL series and BOTH teams: `parseContract(JSON.parse(JSON.stringify(c)))` does not throw and `replaySeries(c).errors` is empty. Also a hand picked case: pick one series with 3 games; the first history game has the five picks and ten bans that the file holds (compare names with `championName`), and `drafts[history.length].holder` is the loser of the last loaded game.
6. `suggestGrade`: grade always an integer 1 to 9 for 200 random pairs (use a fixed seed); a champion in `used` gives 1; same call twice gives the same result; a team with no panel gives 5.
7. `trackerSteps`: a pick of a champion in `used` is not legal and says `Already picked in Game ...` is NOT required here, the reason must be non empty; the order of teams for `firstPick: 'away'` starts with the away team; 20 steps.
8. `leftByRole`: with an empty `used`, `left` equals `total` for every role and the sum of `total` equals the roster size.

## Done when

- `npm test` and `npm run test:league` pass.
- Only the allowed files changed. The compiled `dist/` stays uncommitted (it is ignored).
- No dashes between words and no words like sample, demo or invented in any text a user can see.
