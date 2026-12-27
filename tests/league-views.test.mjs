import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { assess } from '../dist/domain/contract.js'
import { defaultContract, eventLabel, holderResults, panelTeams, parseLeague, seriesEntries, trackerSteps } from '../dist/domain/league.js'
import { boardView } from '../dist/ui/board.js'
import { leagueView, opponentView } from '../dist/ui/league.js'
import { historyView } from '../dist/ui/ledger.js'
import { paperBody } from '../dist/ui/sheet.js'
import { trackerView } from '../dist/ui/tracker.js'

const source = JSON.parse(readFileSync(new URL('../public-data/league.json', import.meta.url), 'utf8'))
const league = parseLeague(source)
const model = defaultContract(league)

test('league view presents the 2026 First Selection facts', () => {
  const view = leagueView(league, model)
  const text = view.replace(/<[^>]+>/gu, '') // the numbers in the headline are wrapped for emphasis in 0.5.0
  assert.match(text, /In LCS 2026 the red side had first pick in 139 of 205 games\. Blue won 59% of games\./u)
  assert.match(text, /In LEC 2026 the blue side had first pick in 137 of 236 games\. Blue won \d+% of games\./u)
  for (const value of ['66', '139', '40 of 66', '80 of 139']) assert.ok(view.includes(value), value)
  assert.doesNotMatch(view, /invented|practice|sample|demo|simulated/iu)
})

test('holder results sum cells and the League view explains the comparison', () => {
  const tiny = {
    champions: [],
    teams: [],
    events: [],
    series: [],
    facts: {
      firstPickSide: [{ league: 'Test League', year: 2026, blue: 10, red: 10 }],
      winByCell: [],
      afterResult: [
        { league: 'Test League', year: 2026, after: 'loss', cell: 'blue-first', games: 4, wins: 3 },
        { league: 'Test League', year: 2026, after: 'loss', cell: 'red-first', games: 6, wins: 2 },
        { league: 'Test League', year: 2026, after: 'win', cell: 'blue-second', games: 6, wins: 4 },
        { league: 'Test League', year: 2026, after: 'win', cell: 'red-second', games: 4, wins: 1 }
      ]
    },
    panels: []
  }
  const totals = holderResults(tiny, 'Test League', 2026)
  assert.equal(totals.loss.games, 10)
  assert.equal(totals.loss.wins, 5)
  assert.equal(totals.win.games, 10)
  assert.equal(totals.win.wins, 5)
  assert.deepEqual(totals.loss.cells, [
    { cell: 'blue-first', games: 4, wins: 3 },
    { cell: 'blue-second', games: 0, wins: 0 },
    { cell: 'red-first', games: 6, wins: 2 },
    { cell: 'red-second', games: 0, wins: 0 }
  ])

  const view = leagueView(tiny, { home: 'Test Team' })
  assert.equal((view.match(/5 of 10 · 50%/gu) ?? []).length, 2)
  assert.ok(view.includes('<p class="caution">These rates mix two things: the side, and how strong the team on it is. The team that won the last game is often the stronger one, and it usually ends up on blue. The results by previous game below are a fairer comparison. They do not prove a cause.</p>'))
  assert.ok(view.includes('In Game 2 and later the team that lost the previous game holds First Selection (LCS rulebook 2.6.5, LEC rulebook 6.8.5). It takes a side or a pick order, and the other team takes what is left.'))
})

test('afterResult validates wins and reports league holder totals', () => {
  const tooManyWins = structuredClone(source)
  tooManyWins.facts.afterResult[0].wins = tooManyWins.facts.afterResult[0].games + 1
  assert.throws(() => parseLeague(tooManyWins), /facts afterResult #1 wins must not exceed games/u)

  const missingWins = structuredClone(source)
  delete missingWins.facts.afterResult[0].wins
  assert.throws(() => parseLeague(missingWins), /facts afterResult #1 wins must be a non-negative integer/u)

  for (const [name, expectedLossGames, expectedLossWins, expectedWinGames, expectedWinWins] of [
    ['LCS', 130, 58, 130, 72],
    ['LEC', 105, 42, 105, 63]
  ]) {
    const results = holderResults(league, name, 2026)
    assert.equal(results.loss.games, expectedLossGames)
    assert.equal(results.loss.wins, expectedLossWins)
    assert.equal(results.win.games, expectedWinGames)
    assert.equal(results.win.wins, expectedWinWins)
  }
  const view = leagueView(league, model)
  assert.ok(view.includes('58 of 130 · 45%'))
  assert.ok(view.includes('72 of 130 · 55%'))
})

test('opponent view shows Team Liquid Alienware panel facts and champion names', () => {
  const view = opponentView(league, model, 'Team Liquid Alienware')
  assert.match(view, /Team Liquid Alienware, 2026/u)
  assert.match(view, /56 games/u)
  assert.match(view, /Orianna/u)
})

test('an event names its league once', () => {
  assert.equal(eventLabel({ league: 'LCS', split: 'Split 1', year: 2026 }), 'LCS Split 1 2026')
  assert.equal(eventLabel({ league: 'LEC', split: 'LEC Versus', year: 2026 }), 'LEC Versus 2026')
  for (const entry of seriesEntries(league, {})) assert.doesNotMatch(eventLabel(entry), /\b(\w+) \1\b/u)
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
test('League opens as a Versus split: first picks by side, win rates, the loser bar and the opponent portraits', () => {
  const view = leagueView(league, model)
  assert.match(view, /<section class="versus"/u)
  assert.match(view, /data-count="66"/u)
  assert.match(view, /data-count="139"/u)
  assert.match(view, /games of 205/u)
  assert.ok(view.replace(/<[^>]+>/g, '').includes('Won 40 of 66 · 61%'), 'blue with first pick won 40 of 66')
  assert.ok(view.replace(/<[^>]+>/g, '').includes('Won 59 of 139 · 42%'), 'red with first pick won 59 of 139')
  assert.match(view, /class="side-chart"/u)
  for (const value of ['61%', '55%', '58%', '46%', '42%', '54%', '39%', '45%']) assert.ok(view.includes(value), value)
  assert.match(view, /class="loss-bar"/u)
  for (const value of ['>80<', '>34<', '>9<', '>7<']) assert.ok(view.includes(value), value)
  assert.match(view, /After a loss, teams played red with first pick in 80 of 130 next games\. They won 31 of those 80\./u)
  assert.match(view, /<h2>Next game for the team that lost<\/h2>/u)
  assert.match(view, /<h2>After a loss and after a win<\/h2>/u)
  assert.match(view, /<caption>Results by side and pick order, after a loss and after a win<\/caption>/u)
  assert.match(view, /<img class="champ[^"]*" src="\.\/c-[a-z0-9-]+\.webp"/u)
  assert.doesNotMatch(view, /invented|practice|sample|demo|simulated/iu)
})

test('the League view still works when the facts are small', () => {
  const tiny = { champions: [], teams: [], events: [], series: [], facts: { firstPickSide: [{ league: 'Test League', year: 2026, blue: 3, red: 1 }], winByCell: [], afterResult: [] }, panels: [] }
  const view = leagueView(tiny, { home: 'Test Team', away: 'Nobody' })
  assert.match(view, /data-count="3"/u)
  assert.doesNotMatch(view, /<img/u)
})

test('opponent lists carry a champion portrait on every row', () => {
  for (const { team } of panelTeams(league)) assert.doesNotMatch(opponentView(league, model, team), /\b1 times/u, team)
  const view = opponentView(league, model, 'Team Liquid Alienware')
  const rows = view.match(/<li class="champ-row">/gu) ?? []
  assert.ok(rows.length >= 8, 'first picks and bans show portraits')
  assert.match(view, /src="\.\/c-orianna\.webp"/u)
})

test('every champion in the data has its bundled portrait file', () => {
  for (const champion of source.champions) {
    const file = new URL('../public/c-' + champion.id + '.webp', import.meta.url)
    const bytes = readFileSync(file)
    assert.equal(bytes.subarray(0, 4).toString('latin1'), 'RIFF', champion.id)
    assert.ok(bytes.length < 9000, champion.id + ' stays small')
  }
})

test('the board says why a team has First Selection, and names a choice only after the review', () => {
  const plan = defaultContract(league)
  const view = model => boardView(model, assess(model), 'first', false, false, false)
  assert.match(view(plan), /Cloud9 Kia lost Game 2\. The loser chooses next\./)
  assert.match(view(plan), /Side and pick order for Cloud9 Kia\. Open a panel to see its openings and bans\./)
  assert.doesNotMatch(view(plan), /Shown:/)
  const start = structuredClone(plan)
  start.history = []
  assert.match(view(start), /Before Game 1, the event decides who chooses\./)
  assert.doesNotMatch(view(start), /The loser chooses next/)
})

test('board, sheet and ledger use the same plain words for the lowest grade and for closed champions', () => {
  const plan = defaultContract(league)
  const value = assess(plan)
  const board = boardView(plan, value, 'first', false, false, false)
  const sheet = paperBody({ model: plan, value }, null)
  const ledger = historyView(plan, value, null)
  assert.match(board, /<span>Lowest grade<\/span>/u)
  assert.match(sheet, /<div class="paper-score">Lowest grade<strong>/u)
  assert.match(sheet, /136 champions open · 20 closed by Fearless\./u)
  assert.match(ledger, /<dt>Open at Game 1<\/dt><dd>156<\/dd>/u)
  assert.match(ledger, /<dt>Closed by Fearless<\/dt><dd>20<\/dd>/u)
  assert.match(ledger, /<dt>Open before the bans<\/dt><dd>136<\/dd>/u)
  assert.match(board, /Who has First Selection/u)
  for (const view of [board, sheet]) assert.doesNotMatch(view, /Local coaching|First Selection holder|The same in each case|resolve any/u)
  for (const view of [board, sheet, ledger]) assert.doesNotMatch(view.replace(/<[^>]+>/gu, ' '), /\bfloor\b|exclu|eligible/iu)
})
