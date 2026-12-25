import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { assess } from '../dist/domain/contract.js'
import { CELLS, parseContract } from '../dist/domain/model.js'
import {
  contractFromSeries,
  defaultContract,
  countTable,
  parseLeague,
  planTable,
  projectBans,
  starterPlan,
  suggestGrade,
  usualBans
} from '../dist/domain/league.js'
import { decide } from '../dist/domain/selection.js'
import { replaySeries } from '../dist/domain/series.js'

const source = JSON.parse(readFileSync(new URL('../public-data/league.json', import.meta.url), 'utf8'))
const league = parseLeague(source)

test('starter plans provide valid projections for sampled real series and both teams', () => {
  const indices = new Set(league.series.flatMap((series, index) => index % 15 === 0 ? [index] : []))
  league.series.flatMap((series, index) => series.g.length >= 3 ? [index] : []).slice(0, 80).forEach(index => indices.add(index))

  for (const index of indices) {
    const series = league.series[index]
    const teams = series.t.map(teamIndex => league.teams[teamIndex])
    for (const ourTeam of teams) {
      const base = contractFromSeries(league, index, ourTeam)
      const upTo = Math.min(Math.max(0, series.g.length - 1), base.bestOf - 1)
      const contract = contractFromSeries(league, index, ourTeam, upTo)
      const before = structuredClone(contract)
      const prior = replaySeries(contract)
      if (prior.clinch || prior.nextGame > contract.bestOf) continue

      const result = starterPlan(league, contract)
      assert.notEqual(result, contract, `${series.i}: starter plan returns a copy`)
      assert.deepEqual(contract, before, `${series.i}: starter plan leaves its input unchanged`)
      assert.doesNotThrow(() => parseContract(result), `${series.i}: ${ourTeam}`)
      const assessment = assess(result)
      const used = replaySeries(result).used
      for (const key of CELLS) {
        const draft = assessment.draft.cells[key]
        assert.equal(draft.scenarios.length, 2, `${series.i}: ${key} has two scenarios`)
        assert.deepEqual(draft.scenarios.map(row => row.id), ['usual', 'squeeze'])
        assert.equal(draft.cards.length, 3, `${series.i}: ${key} has three cards`)
        assert.equal(assessment.cells[key].issues.length, 0, `${series.i}: ${key} has no issues`)
        assert.equal(assessment.cells[key].canReview, true, `${series.i}: ${key} can be reviewed`)
        assert.ok(draft.cards.every(card => Number.isInteger(card.grade) && card.grade >= 1 && card.grade <= 9))
        assert.ok(draft.scenarios.every(scenario => scenario.bans.every(ban => !used.has(ban))))
        if (key.endsWith('second')) {
          assert.ok(draft.scenarios.every(scenario => scenario.opponentOpener && !scenario.bans.includes(scenario.opponentOpener)))
        } else {
          assert.ok(draft.scenarios.every(scenario => scenario.opponentOpener === ''))
        }
      }
    }
  }
})

test('default plan is the latest usable Cloud9 Kia series with a Game 3 holder', () => {
  const contract = defaultContract(league)
  assert.equal(contract.provenance, 'league')
  assert.equal(contract.home, 'Cloud9 Kia')
  assert.equal(contract.history.length, 2)
  assert.ok(contract.drafts.find(draft => draft.game === 3)?.holder)
  assert.deepEqual(replaySeries(contract).errors, [])
})

test('for all 741 series and both teams, every projection keeps at least one legal opening card', () => {
  let plans = 0
  const without = []
  for (const [index, series] of league.series.entries()) {
    for (const team of series.t.map(teamIndex => league.teams[teamIndex])) {
      // The same number of games that the Ledger takes when nothing is changed.
      const plan = starterPlan(league, contractFromSeries(league, index, team, Math.min(2, series.g.length - 1)))
      const value = assess(plan)
      if (value.series.clinch) continue
      plans++
      for (const key of CELLS) {
        for (const line of value.cells[key].scenarios) {
          if (!line.cards.some(card => card.ready)) without.push([series.d, team, key, line.scenario.name].join(', '))
        }
      }
    }
  }
  assert.equal(plans, 1482)
  assert.deepEqual(without.slice(0, 5), [], without.length + ' projections have no legal card')
})

test('every projection of the default plan keeps at least one legal opening card', () => {
  const value = assess(defaultContract(league))
  for (const key of CELLS) {
    for (const scenario of value.cells[key].scenarios) {
      assert.ok(scenario.cards.some(card => card.ready), key + ' ' + scenario.scenario.name + ' has no legal card')
    }
  }
})

test('starter plan generation is deterministic', () => {
  const contract = defaultContract(league)
  const first = starterPlan(league, contract)
  const second = starterPlan(league, contract)
  assert.deepEqual(first, second)
})
const nextGame = plan => plan.drafts.find(draft => draft.game === replaySeries(plan).nextGame)
const ourTurn = (key, turn) => (turn % 2 === 0) === key.endsWith('first')

test('each team bans in its own turns what it banned most, and never its own opening', () => {
  for (const [index, series] of league.series.entries()) {
    if (index % 15) continue
    for (const us of series.t.map(team => league.teams[team])) {
      const plan = starterPlan(league, contractFromSeries(league, index, us))
      const draft = nextGame(plan)
      if (!draft || replaySeries(plan).clinch) continue
      const usual = team => new Set((planTable(league, team)?.firstBans ?? []).map(row => league.champions[row.champion].id))
      const [mine, theirs] = [usual(plan.home), usual(plan.away)]
      const used = replaySeries(plan).used
      const open = list => [...list].filter(id => !used.has(id)).length
      for (const key of CELLS) {
        const { scenarios, cards } = draft.cells[key]
        const planned = new Set(cards.flatMap(card => card.picks.map(pick => pick.champion)))
        for (const { name, bans } of scenarios) {
          assert.equal(new Set(bans).size, 6)
          bans.forEach((ban, turn) => {
            if (!ourTurn(key, turn)) return
            assert.ok(!planned.has(ban), `${series.i} ${us} ${key} ${name}: we ban our own opening ${ban}`)
          })
        }
        // With many usual bans still open, every ban of a team is one of its own usual ones.
        if (open(mine) >= 12 && open(theirs) >= 12) scenarios[0].bans.forEach((ban, turn) =>
          assert.ok((ourTurn(key, turn) ? mine : theirs).has(ban), `${series.i} ${us} ${key}: turn ${turn + 1}, ${ban}`))
      }
    }
  }
})

test('the default plan gives each team its own bans, and LYON also bans what Cloud9 plays most', () => {
  const { cells } = nextGame(defaultContract(league))
  const names = key => cells[key].scenarios.map(row => row.name + ': ' + row.bans.join(' '))
  assert.deepEqual(names('red-first'), ['Usual bans of both teams: varus seraphine pantheon vi nocturne ambessa', 'They also ban our most played: varus seraphine pantheon vi nocturne renekton'])
  assert.deepEqual(names('red-second'), ['Usual bans of both teams: seraphine varus pantheon nocturne vi olaf', 'They also ban our most played: seraphine varus pantheon nocturne renekton olaf'])
})

test('blue and red can get different grades, so a plan can also say: keep the side', () => {
  let differ = 0, plans = 0
  const answers = { first: 0, second: 0, blue: 0, red: 0, tie: 0 }
  for (const [index, series] of league.series.entries()) {
    for (const team of series.t.map(teamIndex => league.teams[teamIndex])) {
      const value = assess(starterPlan(league, contractFromSeries(league, index, team, Math.min(2, series.g.length - 1))))
      const board = Object.fromEntries(CELLS.map(key => [key, Math.min(...value.cells[key].scenarios.map(row => row.grade ?? 0))]))
      plans++
      if (board['blue-first'] !== board['red-first'] || board['blue-second'] !== board['red-second']) differ++
      const best = decide(board).bestRights
      answers[best.length === 1 ? best[0] : 'tie']++
    }
  }
  assert.equal(plans, 1482)
  assert.equal(differ, 1228)
  assert.deepEqual(answers, { first: 598, second: 59, blue: 58, red: 3, tie: 764 })
})

test('tried on real drafts with only earlier games: how often a projected ban of the opponent comes true', () => {
  let cases = 0, right = 0, atLeastOne = 0
  for (const series of league.series) {
    const earlier = { ...league, series: league.series.filter(row => row.d < series.d) }
    const year = league.events[series.e].year
    const tables = series.t.map(team => countTable(earlier, league.teams[team], year))
    if (tables.some(table => !table || table.games < 10)) continue
    for (const [mine, us] of series.t.entries()) {
      const lists = [mine, 1 - mine].map(team => usualBans(league, tables[team], tables[1 - team]))
      for (const game of series.g) {
        const used = new Set(series.g.filter(row => row.n < game.n).flatMap(row => row.a.filter(action => action.kind === 1).map(action => action.champion)))
        const [ours, theirs] = lists.map(list => list.filter(id => !used.has(league.champions.findIndex(champion => champion.id === id))))
        const side = game.b === us ? 'b' : 'r'
        const key = (side === 'b' ? 'blue' : 'red') + (game.f === side ? '-first' : '-second')
        const real = game.a.filter(action => action.kind === 0 && action.side !== side).slice(0, 3).map(action => league.champions[action.champion].id)
        const hits = projectBans(key, ours, theirs).filter((ban, turn) => !ourTurn(key, turn) && real.includes(ban)).length
        cases++
        right += hits
        if (hits) atLeastOne++
      }
    }
  }
  assert.deepEqual({ cases, right, atLeastOne }, { cases: 2718, right: 2049, atLeastOne: 1635 })
})

test('tried on real openings with only earlier games: a high grade wins more often, but not between teams of equal strength', () => {
  const bands = { low: [0, 0], middle: [0, 0], high: [0, 0] }
  const equal = { low: [0, 0], middle: [0, 0], high: [0, 0] }
  const share = table => {
    const cells = Object.values(table.cells)
    return cells.reduce((sum, cell) => sum + cell.wins, 0) / cells.reduce((sum, cell) => sum + cell.games, 0)
  }
  for (const series of league.series) {
    const earlier = { ...league, series: league.series.filter(row => row.d < series.d), panels: [] }
    const year = league.events[series.e].year
    const tables = series.t.map(team => countTable(earlier, league.teams[team], year))
    if (tables.some(table => !table || table.games < 10)) continue
    const even = Math.abs(share(tables[0]) - share(tables[1])) < 0.1
    for (const [mine, us] of series.t.entries()) {
      for (const game of series.g) {
        const side = game.b === us ? 'b' : 'r'
        const first = game.f === side
        const cell = (side === 'b' ? 'blue' : 'red') + (first ? '-first' : '-second')
        const opening = game.a.filter(action => action.kind === 1 && action.side === side).slice(0, first ? 1 : 2)
        const grade = Math.min(...opening.map(action => suggestGrade(earlier, {
          us: league.teams[us], them: league.teams[series.t[1 - mine]], champion: league.champions[action.champion].id, cell, used: new Set()
        }).grade))
        const band = grade >= 7 ? 'high' : grade >= 5 ? 'middle' : 'low'
        for (const table of even ? [bands, equal] : [bands]) {
          table[band][0] += Number(game.w === us)
          table[band][1]++
        }
      }
    }
  }
  // Won games, all games. A strong team gets high grades and wins more. That is why the page says: not a prediction.
  assert.deepEqual(bands, { low: [384, 931], middle: [590, 1138], high: [385, 649] })
  assert.deepEqual(equal, { low: [151, 299], middle: [260, 534], high: [155, 299] })
})
