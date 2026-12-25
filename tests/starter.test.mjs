import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { assess } from '../dist/domain/contract.js'
import { CELLS, parseContract } from '../dist/domain/model.js'
import {
  contractFromSeries,
  defaultContract,
  parseLeague,
  starterPlan
} from '../dist/domain/league.js'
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