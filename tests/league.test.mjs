import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { CELLS, championName, parseContract } from '../dist/domain/model.js'
import { invalidateEditedReviews } from '../dist/domain/contract.js'
import { replaySeries } from '../dist/domain/series.js'
import {
  contractFromSeries,
  leftByRole,
  panelFor,
  panelTeams,
  parseLeague,
  percent,
  rosterFor,
  scopes,
  seriesEntries,
  seriesTeam,
  starterPlan,
  sideReading,
  suggestGrade,
  countTable,
  planTable,
  trackerSteps
} from '../dist/domain/league.js'

const source = JSON.parse(readFileSync(new URL('../public-data/league.json', import.meta.url), 'utf8'))
const league = parseLeague(source)

test('parseLeague rejects missing lists, incomplete action sequences, and invalid champion indexes', () => {
  const missingSeries = structuredClone(source)
  delete missingSeries.series
  assert.throws(() => parseLeague(missingSeries), /series.*list|series.*array/i)

  const shortActions = structuredClone(source)
  shortActions.series[0].g[0].a.pop()
  assert.throws(() => parseLeague(shortActions), /20|action/i)

  const invalidChampion = structuredClone(source)
  invalidChampion.series[0].g[0].a[0][2] = source.champions.length
  assert.throws(() => parseLeague(invalidChampion), /champion|index|range/i)
})

test('build includes the league file as an offline asset', () => {
  const built = JSON.parse(readFileSync(new URL('../dist/league.json', import.meta.url), 'utf8'))
  const manifest = JSON.parse(readFileSync(new URL('../dist/build.json', import.meta.url), 'utf8'))
  assert.deepEqual(built, source)
  assert.ok(manifest.assets.includes('league.json'))
})

test('scopes include all cells and first-selection facts, with the expected side reading', () => {
  const values = scopes(league)
  const lcs = values.find(row => row.league === 'LCS' && row.year === 2026)
  const lec = values.find(row => row.league === 'LEC' && row.year === 2026)
  assert.deepEqual([lcs.firstPickBlue, lcs.firstPickRed], [66, 139])
  assert.deepEqual([lec.firstPickBlue, lec.firstPickRed], [137, 99])
  assert.ok(values.filter(row => row.year === 2025).every(row => row.firstPickRed === 0))
  assert.deepEqual(lcs.cells.map(row => row.cell), ['blue-first', 'blue-second', 'red-first', 'red-second'])
  assert.equal(sideReading(lcs), 'In LCS 2026 the red side had first pick in 139 of 205 games. Blue won 59% of games.')
  assert.equal(percent(0, 0), 'none')
  assert.equal(percent(1, 8), '13%')
})

test('team panels expose the expected Team Liquid Alienware totals', () => {
  const panel = panelFor(league, 'Team Liquid Alienware')
  assert.equal(panel.games, 56)
  const lossesAfterPreviousGame = Object.values(panel.afterLoss).reduce((sum, games) => sum + games, 0)
  assert.equal(lossesAfterPreviousGame, 15)
  assert.ok(panelTeams(league).some(row => row.team === 'Team Liquid Alienware' && row.league === panel.league))
  assert.equal(panelFor(league, 'No such team'), null)
})

test('series team resolution keeps teams without 2026 panels in their real series', () => {
  const index = league.series.findIndex(series => series.t.some(team => panelFor(league, league.teams[team]) === null))
  assert.notEqual(index, -1)
  const series = league.series[index]
  const teams = series.t.map(team => league.teams[team])
  const withoutPanel = teams.find(team => panelFor(league, team) === null)
  assert.ok(withoutPanel)
  assert.equal(seriesTeam(league, index, withoutPanel, 'nobody'), withoutPanel)
  assert.equal(seriesTeam(league, index, 'nobody', withoutPanel), withoutPanel)
  assert.equal(seriesTeam(league, index, 'nobody', 'nobody'), teams[0])
  assert.equal(seriesTeam(league, league.series.length, 'nobody', 'nobody'), '')
})

test('every real series resolves either participant to a valid starter plan', () => {
  for (const [index, series] of league.series.entries()) {
    for (const teamIndex of series.t) {
      const team = league.teams[teamIndex]
      let plan
      assert.doesNotThrow(() => {
        plan = starterPlan(league, contractFromSeries(league, index, seriesTeam(league, index, team, 'nobody'), 2), index)
      }, `${series.i}: ${team}`)
      assert.equal(plan.home, team, `${series.i}: ${team}`)
    }
  }
})

test('roster contains unique champions and valid lane roles', () => {
  const roster = rosterFor(league)
  assert.equal(new Set(roster.map(row => row.id)).size, roster.length)
  assert.ok(roster.every(row => row.roles.length >= 1 && row.roles.length <= 3 && !row.disabled))
  assert.ok(roster.find(row => row.name === 'Orianna').roles.includes('Mid'))
})

test('every real series imports as a valid contract for either team', () => {
  for (const [index, series] of league.series.entries()) {
    const teams = series.t.map(teamIndex => league.teams[teamIndex])
    for (const ourTeam of teams) {
      const contract = contractFromSeries(league, index, ourTeam)
      assert.doesNotThrow(() => parseContract(JSON.parse(JSON.stringify(contract))))
      assert.deepEqual(replaySeries(contract).errors, [], `${series.i}: ${ourTeam}`)
    }
  }
  assert.ok(seriesEntries(league).length > 0)
})

test('a loaded series game preserves its picks, bans, and next-game holder', () => {
  const index = league.series.findIndex(row => row.g.length === 3)
  assert.notEqual(index, -1)
  const row = league.series[index]
  const home = league.teams[row.t[0]]
  const contract = contractFromSeries(league, index, home)
  const game = contract.history[0]
  const sourceGame = row.g[0]
  const selected = sourceGame.a
  const names = indices => indices.map(champion => league.champions[champion].name)
  const homeSide = sourceGame.b === row.t[0] ? 'b' : 'r'
  const awaySide = homeSide === 'b' ? 'r' : 'b'
  assert.deepEqual(game.home.map(id => championName(contract, id)), names(selected.filter(action => action.kind === 1 && action.side === homeSide).map(action => action.champion)))
  assert.deepEqual(game.away.map(id => championName(contract, id)), names(selected.filter(action => action.kind === 1 && action.side === awaySide).map(action => action.champion)))
  assert.deepEqual(game.bans.map(id => championName(contract, id)), names(selected.filter(action => action.kind === 0).map(action => action.champion)))
  const last = row.g[contract.history.length - 1]
  const loser = last.w === last.b ? last.r : last.b
  assert.equal(contract.drafts[contract.history.length].holder, league.teams[loser] === home ? 'home' : 'away')
})

test('a corrected winner gives First Selection to the team that lost that game', () => {
  const index = league.series.findIndex(row => row.g.length === 3)
  const loaded = contractFromSeries(league, index, league.teams[league.series[index].t[0]], 2)
  assert.notEqual(loaded.drafts[2].holder, null)

  const corrected = structuredClone(loaded)
  corrected.history[1].winner = loaded.history[1].winner === 'home' ? 'away' : 'home'
  invalidateEditedReviews(loaded, corrected)
  // LCS 2.6.5 and LEC 6.8.5: the team that lost the previous game chooses.
  assert.equal(corrected.drafts[2].holder, corrected.history[1].winner === 'home' ? 'away' : 'home')
  assert.notEqual(corrected.drafts[2].holder, loaded.drafts[2].holder)

  const removed = structuredClone(loaded)
  removed.history.pop()
  invalidateEditedReviews(loaded, removed)
  assert.equal(removed.drafts[2].holder, null)

  const samePicksOnly = structuredClone(loaded)
  samePicksOnly.history[1].bans.pop()
  invalidateEditedReviews(loaded, samePicksOnly)
  assert.equal(samePicksOnly.drafts[2].holder, loaded.drafts[2].holder)
})

test('grade suggestions are repeatable, bounded, and recognize used champions and missing panels', () => {
  let seed = 0x5eed1234
  const random = maximum => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed % maximum
  }
  const teams = panelTeams(league).map(row => row.team)
  const champion = league.champions[random(league.champions.length)]
  for (let count = 0; count < 200; count++) {
    const options = { us: teams[random(teams.length)], them: teams[random(teams.length)], champion: champion.id, cell: CELLS[random(CELLS.length)], used: new Set() }
    const grade = suggestGrade(league, options)
    assert.ok(Number.isInteger(grade.grade) && grade.grade >= 1 && grade.grade <= 9)
    assert.deepEqual(suggestGrade(league, options), grade)
    const points = grade.inputs.reduce((sum, input) => sum + input.points, 5)
    assert.equal(grade.grade, Math.min(9, Math.max(1, points)), 'the listed points add up to the suggested grade')
  }
  const used = suggestGrade(league, { us: teams[0], them: teams[1], champion: champion.id, cell: 'blue-first', used: new Set([champion.id]) })
  assert.equal(used.grade, 1)
  assert.equal(used.note, 'Already picked earlier in this series')
  assert.equal(suggestGrade(league, { us: 'No panel team', them: teams[0], champion: champion.id, cell: 'blue-first', used: new Set() }).grade, 5)
})

test('tracker has twenty alternating team actions and reports earlier series picks', () => {
  const contract = contractFromSeries(league, 0, league.teams[league.series[0].t[0]])
  const champ = contract.roster[0].id
  const used = new Set([champ])
  const steps = trackerSteps(contract, 'away', [champ], used)
  assert.equal(steps.length, 20)
  assert.equal(steps[0].team, 'away')
  assert.equal(steps[0].legal, false)
  assert.ok(steps[0].reason.length > 0)
  assert.ok(steps.slice(1).every(step => step.champion === null && step.legal))
})

test('role counts start at full eligible roster size', () => {
  const contract = contractFromSeries(league, 0, league.teams[league.series[0].t[0]])
  const rows = leftByRole(contract, new Set(), new Set())
  assert.deepEqual(rows.map(row => row.role), ['Top', 'Jungle', 'Mid', 'Bot', 'Support'])
  assert.ok(rows.every(row => row.left === row.total))
  assert.equal(rows.reduce((sum, row) => sum + row.total, 0), contract.roster.length)
})

test('a team table counted here from the games equals the one of the prepare step, for all 24 teams of 2026', () => {
  for (const panel of league.panels) {
    const team = league.teams[panel.team]
    const counted = countTable(league, team, 2026)
    assert.equal(counted.games, panel.games, team)
    assert.deepEqual(counted.record, panel.record, team + ': picks, wins and bans')
    assert.deepEqual(counted.firstBans, panel.firstBans, team + ': first three bans')
    assert.deepEqual(counted.firstPicks, panel.firstPicks.map(({ champion, picks }) => ({ champion, picks })), team + ': first picks')
    assert.deepEqual(counted.cells, panel.cells, team + ': games and wins by side and pick order')
  }
  assert.equal(league.panels.length, 24)
})

test('a team with no 2026 games gets its plan from its own games of 2025', () => {
  const entry = seriesEntries(league, { team: 'T1' }).find(row => row.games >= 3)
  const plan = starterPlan(league, contractFromSeries(league, entry.index, 'T1', 2), entry.index)
  const table = planTable(league, 'T1')
  assert.equal(table.year, 2025)
  const cards = plan.drafts.find(draft => draft.game === plan.history.length + 1).cells
  for (const card of CELLS.flatMap(key => cards[key].cards)) {
    for (const pick of card.picks) {
      const row = table.record.find(record => league.champions[record.champion].id === pick.champion)
      assert.ok(row?.picks > 0, 'T1 played ' + pick.champion)
    }
    // A card with two champions names each one beside its own numbers.
    if (card.picks.length === 1) assert.match(card.rationale, /^\d+ picks? and \d+ wins? for T1 in 2025$/u)
    else assert.match(card.rationale, new RegExp('^T1 in 2025: ' + card.name.split(' + ').map(name => name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&') + ' \\d+ picks? and \\d+ wins?').join(', ') + '$', 'u'))
  }
  const grade = suggestGrade(league, { us: 'T1', them: 'Gen.G Esports', champion: cards['blue-first'].cards[0].picks[0].champion, cell: 'blue-first', used: new Set() })
  assert.equal(grade.inputs.length, 5)
  assert.match(grade.note, /2025/u)
})

test('a suggested grade counts our own games on this side with this pick order', () => {
  const row = (us, cell) => suggestGrade(league, { us, them: 'LYON', champion: 'corki', cell, used: new Set() }).inputs.find(input => input.label === 'Our team in this case, any champion')
  assert.deepEqual(row('Cloud9 Kia', 'blue-first'), { label: 'Our team in this case, any champion', value: '8 wins in 10 games on blue side with first pick', limit: '60% or more', points: 1 })
  assert.deepEqual(row('Cloud9 Kia', 'blue-second'), { label: 'Our team in this case, any champion', value: '17 wins in 23 games on blue side with second pick', limit: '60% or more', points: 1 })
  assert.deepEqual(row('Cloud9 Kia', 'red-first'), { label: 'Our team in this case, any champion', value: '15 wins in 30 games on red side with first pick', limit: '40% to 60%', points: 0 })
  assert.deepEqual(row('Cloud9 Kia', 'red-second'), { label: 'Our team in this case, any champion', value: '5 wins in 12 games on red side with second pick', limit: '40% to 60%', points: 0 })
  for (const panel of league.panels) {
    for (const cell of CELLS) {
      const { games, wins } = panel.cells[cell]
      const wanted = games < 5 ? 0 : wins / games >= 0.6 ? 1 : wins / games < 0.4 ? -1 : 0
      assert.equal(row(league.teams[panel.team], cell).points, wanted, league.teams[panel.team] + ' ' + cell + ' ' + wins + ' of ' + games)
    }
  }
})

test('each fact behind a suggested grade names the limit that gave its points', () => {
  const inputs = cell => suggestGrade(league, { us: 'Cloud9 Kia', them: 'LYON', champion: 'corki', cell, used: new Set() }).inputs
  assert.deepEqual(inputs('blue-first').map(input => [input.points, input.limit]), [
    [2, '60% or more'], [0, 'under 20%'], [1, '60% or more'], [0, 'under 15%'], [0, 'under 25%']
  ])
  assert.deepEqual([inputs('red-first')[2].points, inputs('red-first')[2].limit], [0, '40% to 60%'])
})
