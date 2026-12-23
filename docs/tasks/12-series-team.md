# Task 12: a real series loads for either of its two teams

The fault hunt of task 11 found one more fault. Fix it. Small change only: no new colour, size or position, no new dependency, no change in `public-data/`.

## The fault

`src/app.ts`, `case 'load-series'`. The fallback list is `panelTeams(league)`: only teams with 2026 games. A team with no 2026 panel, for example 100 Thieves, is not in that list. When a coach types that team as our team in Setup, opens Opponent and presses Load, the app takes another team. It shows "Our team must be one of the teams in the series." or it loads the series as Cloud9 Kia.

## The change

1. In `src/domain/league.ts` add `export function seriesTeam(l: League, seriesIndex: number, asked: string, ours: string): string`. Only the two teams of the series are valid answers. Return `asked` when it is one of them, else `ours` when it is one of them, else the first team of the series. For a series index outside the data, return an empty string.
2. Use it in `case 'load-series'` in place of the `panelTeams` fallback: `loaderTeam = seriesTeam(league, seriesIndex, loaderTeam, model.home)`.
3. Remove an import that is no longer used.

## Tests first. Show each one fail, then make it pass

1. `tests/league.test.mjs`: find in the real data a series with a team that has no 2026 panel (`panelFor` returns null). `seriesTeam` returns that team when it is asked for. With an unknown team asked, it returns `ours` when `ours` plays in the series, else the first team of the series.
2. `tests/league.test.mjs`: for every series in the data and for each of its two teams, `starterPlan(l, contractFromSeries(l, index, seriesTeam(l, index, team, 'nobody'), 2))` does not throw and `home` is that team.
3. `tests/browser-check.mjs`: set our team to such a team in Setup, open Opponent, choose a team it played, press Load. The board then names our team, not Cloud9 Kia, and no error shows. Write it in the style of the checks beside it.

## Done when

`npm run build`, then `node --test tests/*.test.mjs` and `node tests/browser-check.mjs` pass. Do not commit. Do not run git.
