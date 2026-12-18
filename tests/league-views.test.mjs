import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { assess } from '../dist/domain/contract.js'
import { defaultContract, parseLeague, trackerSteps } from '../dist/domain/league.js'
import { leagueView, opponentView } from '../dist/ui/league.js'
import { trackerView } from '../dist/ui/tracker.js'

const source = JSON.parse(readFileSync(new URL('../public-data/league.json', import.meta.url), 'utf8'))
const league = parseLeague(source)
const model = defaultContract(league)

test('league view presents the 2026 First Selection facts', () => {
  const view = leagueView(league, model)
  assert.match(view, /In LCS 2026 the red side had first pick in 139 of 205 games\. Blue won 59% of games\./u)
  for (const value of ['66', '139', '40 of 66', '80 of 139']) assert.ok(view.includes(value), value)
  assert.doesNotMatch(view, /invented|practice|sample|demo|simulated/iu)
})

test('opponent view shows Team Liquid Alienware panel facts and champion names', () => {
  const view = opponentView(league, model, 'Team Liquid Alienware')
  assert.match(view, /Team Liquid Alienware, 2026/u)
  assert.match(view, /56 games/u)
  assert.match(view, /Orianna/u)
})

test('tracker view renders twenty steps, first pick controls, and invalid duplicate choices', () => {
  const empty = trackerSteps(model, 'home', [], new Set())
  const view = trackerView(model, assess(model), { firstPick: 'home', chosen: [] })
  assert.equal((view.match(/class="tracker-step"/gu) ?? []).length, 20)
  assert.match(view, /aria-label="First pick"/u)
  assert.equal(empty.length, 20)

  const duplicate = model.roster.find(champion => !champion.disabled).id
  const invalid = trackerView(model, assess(model), { firstPick: 'home', chosen: [duplicate, duplicate] })
  assert.match(invalid, /Banned earlier in this game/u)
})