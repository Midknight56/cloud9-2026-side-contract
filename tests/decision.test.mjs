import assert from 'node:assert/strict'
import test from 'node:test'
import { assess, invalidateEditedReviews } from '../dist/domain/contract.js'
import { ORIGINAL_PICK, SWAP_PICK, blankContract, practiceContract } from '../dist/domain/fixtures.js'
import { CELLS, parseContract, parseRoster, rosterText } from '../dist/domain/model.js'
import { evaluateCell, reviewCell } from '../dist/domain/openers.js'
import { decide } from '../dist/domain/selection.js'
import { replaySeries } from '../dist/domain/series.js'
import { boardView } from '../dist/ui/board.js'
import { paperBody } from '../dist/ui/sheet.js'

const grades = value => CELLS.map(key => value.cells[key].grade)
const confirm = model => {
  const value = assess(model)
  for (const key of CELLS) {
    const cell = value.cells[key]
    value.draft.cells[key].review = reviewCell(cell, cell.gaps.map(gap => gap.scenario.id))
  }
  return assess(model)
}

test('all 10,000 boards agree with an independent nested enumeration, including ties and holder value', () => {
  const rights = ['blue', 'red', 'first', 'second']
  const opposite = { blue: 'red', red: 'blue', first: 'second', second: 'first' }
  const comparison = [0, 0, 0]
  let boards = 0
  for (let encoded = 0; encoded < 10000; encoded++) {
    const digits = String(encoded).padStart(4, '0').split('').map(Number)
    const board = Object.fromEntries(CELLS.map((cell, index) => [cell, digits[index]]))
    const actual = decide(board)
    let keptFloor = -1
    let concededFloor = 10
    const keepResults = []
    for (const right of rights) {
      let worst = 10
      let best = -1
      let lowest = []
      let highest = []
      const sameSide = right === 'blue' || right === 'red'
      for (const reply of (sameSide ? ['first', 'second'] : ['blue', 'red'])) {
        const key = sameSide ? right + '-' + reply : reply + '-' + right
        const opponentKey = sameSide ? opposite[right] + '-' + reply : reply + '-' + opposite[right]
        if (board[key] < worst) {
          worst = board[key]
          lowest = [key]
        } else if (board[key] === worst) lowest.push(key)
        if (board[opponentKey] > best) {
          best = board[opponentKey]
          highest = [opponentKey]
        } else if (board[opponentKey] === best) highest.push(opponentKey)
      }
      const ourChoice = actual.keep.find(choice => choice.right === right)
      const opponentChoice = actual.concede.find(choice => choice.right === right)
      assert.deepEqual([ourChoice.grade, ourChoice.decisive], [worst, lowest])
      assert.deepEqual([opponentChoice.grade, opponentChoice.decisive], [best, highest])
      keptFloor = Math.max(keptFloor, worst)
      concededFloor = Math.min(concededFloor, best)
      keepResults.push([right, worst])
    }
    assert.equal(actual.keptFloor, keptFloor)
    assert.equal(actual.concededFloor, concededFloor)
    assert.deepEqual(actual.bestRights, keepResults.filter(([, score]) => score === keptFloor).map(([right]) => right))
    comparison[Math.sign(keptFloor - concededFloor) + 1]++
    boards++
  }
  assert.equal(boards, 10000)
  assert.deepEqual(comparison, [2730, 1810, 5460])
})

test('one legal substitution flips Game 3 and undo restores the original review', () => {
  const initial = practiceContract()
  const original = assess(initial)
  assert.deepEqual(grades(original), [9, 4, 8, 6])
  assert.deepEqual(original.decision.keep.map(choice => choice.grade), [4, 6, 8, 4])
  assert.deepEqual(original.decision.bestRights, ['first'])
  assert.deepEqual(original.decision.concede.map(choice => choice.grade), [8, 9, 6, 9])
  assert.deepEqual(original.decision.concede[0].decisive, ['red-first'])
  assert.deepEqual(original.decision.concede[1].decisive, ['blue-first'])
  assert.deepEqual(original.decision.concede[2].decisive, ['red-second'])
  assert.deepEqual(original.decision.concede[3].decisive, ['blue-first'])
  assert.equal(original.decision.concededFloor, 6)
  assert.equal(initial.history[1].home[0], ORIGINAL_PICK)
  const revised = structuredClone(initial)
  revised.history[1].home[0] = SWAP_PICK
  const pending = assess(revised)
  assert.equal(pending.decision, null)
  assert.equal(pending.series.errors.length, 0)
  assert.deepEqual(grades(pending), [null, null, null, null])
  const result = confirm(revised)
  assert.deepEqual(grades(result), [2, 4, 1, 6])
  assert.deepEqual(result.decision.keep.map(choice => choice.grade), [2, 1, 1, 4])
  assert.deepEqual(result.decision.bestRights, ['second'])
  for (const key of ['blue-first', 'red-first']) {
    assert.match(result.cells[key].weakest[0].cards.find(row => row.card.id === 'lynx').reasons[0], /already picked in Game 2/iu)
  }
  assert.deepEqual(grades(assess(initial)), [9, 4, 8, 6])
  assert.equal(JSON.stringify(pending.series.wins), JSON.stringify(original.series.wins))
})

test('replay supports both series lengths, five exclusion counts and a clinch', () => {
  const results = [1, 2, 3, 4, 5, 6].map(game => assess(practiceContract(game)).series)
  assert.deepEqual(results.map(series => series.used.size), [0, 10, 20, 30, 40, 50])
  assert.deepEqual(results[4].wins, { home: 2, away: 2 })
  assert.equal(results[4].clinch, null)
  assert.equal(results[5].clinch, 'home')
  assert.equal(assess(practiceContract(6)).decision, null)
  const three = practiceContract()
  three.bestOf = 3
  assert.equal(assess(three).series.errors.length, 0)
  three.history[1].winner = 'home'
  assert.equal(assess(three).series.clinch, 'home')
  three.history.push(practiceContract(4).history[2])
  assert.match(assess(three).series.errors.join(), /already clinched/)
})

test('a 59-champion full BO5 and a 39-champion BO3 fail before bans', () => {
  const model = practiceContract(1)
  model.roster = model.roster.filter(champion => !champion.disabled).slice(0, 59)
  assert.match(replaySeries(model).errors.join(), /60 eligible champions/)
  model.bestOf = 3
  model.roster = model.roster.slice(0, 39)
  assert.match(replaySeries(model).errors.join(), /40 eligible champions/)
  model.roster = practiceContract().roster.filter(champion => !champion.disabled).slice(0, 40)
  assert.equal(replaySeries(model).errors.length, 0)
})

test('old bans expire, repeats across both teams fail, and disables survive the replay', () => {
  const model = practiceContract(4)
  assert.ok(replaySeries(model).eligible.includes('copper-tern'))
  assert.ok(!replaySeries(model).eligible.includes('moon-boar'))
  const oldPick = model.history[0].home[0]
  model.history[2].away[0] = oldPick
  const attempt = assess(model)
  assert.match(attempt.series.errors.join(), /Game 3.*Already picked in Game 1/)
  assert.equal(attempt.decision, null)
  model.history[2].away[0] = practiceContract(4).history[2].away[0]
  model.history[0].home[0] = 'copper-tern'
  assert.match(assess(model).series.errors.join(), /Game 2.*ban.*Already picked in Game 1/)
  model.history[0].home[0] = 'moon-boar'
  assert.match(assess(model).series.errors.join(), /Disabled in the event pool/)
  model.history[2].game = 4
  assert.match(assess(model).series.errors.join(), /Expected contiguous Game 3/)
})

test('the best response can change with scenario, and the better blocked card explains why', () => {
  const model = practiceContract()
  const value = assess(model)
  const cell = value.cells['red-first']
  assert.deepEqual(cell.scenarios.map(row => row.grade), [9, 8])
  assert.deepEqual(cell.scenarios.map(row => row.best.map(result => result.card.id)), [['stag'], ['lynx']])
  assert.match(cell.weakest[0].cards.find(result => result.card.id === 'stag').reasons[0], /Projected ban 6 by Harbor Club/)
  const duplicate = structuredClone(value.draft.cells['blue-first'].cards[0])
  duplicate.id = 'lynx-copy'
  value.draft.cells['blue-first'].cards.push(duplicate)
  const revised = confirm(model)
  assert.equal(revised.cells['blue-first'].weakest.length, 2)
  assert.equal(revised.cells['blue-first'].weakest[0].best.length, 2)
})

test('a projected opponent pick blocks a card, while an illegal projection is unknown', () => {
  const model = practiceContract()
  const plan = model.drafts[2].cells['blue-second']
  plan.scenarios[0].opponentOpener = 'kettle-drake'
  let cell = evaluateCell(model, replaySeries(model), 'blue-second', plan)
  assert.equal(cell.scenarios[0].issues.length, 0)
  assert.match(cell.scenarios[0].cards[0].reasons.join(), /Projected opponent opener/)
  assert.equal(cell.scenarios[0].grade, 0)
  assert.equal(cell.grade, null)
  plan.scenarios[0].bans[0] = 'tarn-lark'
  cell = evaluateCell(model, replaySeries(model), 'blue-second', plan)
  assert.match(cell.scenarios[0].issues.join(), /Already picked in Game 2/)
  assert.equal(cell.canReview, false)
  assert.equal(cell.scenarios[0].grade, null)
})

test('unknown and explicitly reviewed zero are distinct; gap acknowledgement is mandatory', () => {
  const model = practiceContract()
  const plan = model.drafts[2].cells['blue-second']
  plan.cards = []
  const pending = assess(model).cells['blue-second']
  assert.equal(pending.grade, null)
  assert.deepEqual(pending.gaps.map(row => row.scenario.id), ['standard', 'squeeze'])
  assert.ok(pending.gaps[0].gapSuggestion)
  assert.throws(() => reviewCell(pending, ['standard']), /Confirm every projection/)
  plan.review = reviewCell(pending, ['standard', 'squeeze'])
  assert.equal(assess(model).cells['blue-second'].grade, 0)
  const empty = structuredClone(plan)
  empty.scenarios = []
  assert.equal(evaluateCell(model, replaySeries(model), 'blue-second', empty).grade, null)
  for (const key of CELLS) model.drafts[2].cells[key].cards = []
  const zero = confirm(model)
  assert.equal(zero.decision.keptFloor, 0)
  assert.match(boardView(model, zero, 'first', false, false, false), /No safe choice/)
})

test('response cards enforce integer grade, roles, distinct picks and annotated champion roles', () => {
  const model = practiceContract()
  const plan = model.drafts[2].cells['blue-second']
  const card = plan.cards[0]
  card.picks[1] = { champion: card.picks[0].champion, role: card.picks[0].role }
  card.grade = 10
  const invalid = assess(model).cells['blue-second']
  assert.equal(invalid.canReview, false)
  assert.match(invalid.issues.join(), /distinct role/)
  assert.match(invalid.issues.join(), /champion in a card must be distinct/)
  assert.match(invalid.issues.join(), /integer grade from 1 to 9/)
  card.picks[1].role = 'Top'
  card.picks[0].role = 'Jungle'
  assert.match(assess(model).cells['blue-second'].issues.join(), /not annotated/)
})

test('versioned imports restore decisions and treat added markup as text in the app and print sheet', () => {
  const original = practiceContract()
  const restored = parseContract(JSON.parse(JSON.stringify(original)))
  assert.deepEqual(restored, original)
  assert.deepEqual(grades(assess(restored)), [9, 4, 8, 6])
  restored.drafts[2].holder = 'away'
  assert.deepEqual(grades(assess(restored)), [9, 4, 8, 6])
  assert.throws(() => parseContract({ ...original, schemaVersion: 2 }), /version/)
  assert.throws(() => parseContract({ ...original, roster: [...original.roster, original.roster[0]] }), /duplicate IDs/)
  const draft = parseContract({ ...original, title: '<img src=x onerror=alert(1)>' })
  const value = assess(draft)
  const body = boardView(draft, value, 'blue', false, false, false) + paperBody({ model: draft, value }, null)
  assert.match(body, /&lt;img/)
  assert.ok(!body.includes('<img src=x'))
  assert.deepEqual(parseRoster(rosterText(original.roster)), original.roster)
  assert.throws(() => parseRoster('bad row'), /tab-separated fields/)
  assert.throws(() => parseRoster('ember-lynx\tEmber Lynx\tCarry\teligible'), /unsupported value/)
})

test('unsupported formats and blank drafts give no official decision', () => {
  const model = practiceContract()
  model.format = 'sandbox'
  const value = confirm(model)
  assert.equal(value.rulesReady, false)
  const board = boardView(model, value, 'first', false, false, false)
  assert.match(board, /Example board/)
  assert.match(board, /This format has other rules\. The board shows the 2026 rules as an example only\./)
  // The coach reads it before the review too, not only after all four panels are confirmed.
  const early = structuredClone(practiceContract())
  early.format = 'sandbox'
  for (const cell of Object.values(early.drafts.at(-1).cells)) cell.review = null
  assert.match(boardView(early, assess(early), 'first', false, false, false), /of 4 panels reviewed[^<]*<\/p><p>This format has other rules/)
  const empty = assess(blankContract())
  assert.equal(empty.draft.holder, null)
  assert.equal(empty.decision, null)
})


test('restoring a previous grade manually still requires review, while Undo can restore the exact snapshot', () => {
  const original = practiceContract()
  const lowered = structuredClone(original)
  lowered.drafts[2].cells['blue-first'].cards[0].grade--
  invalidateEditedReviews(original, lowered)
  assert.equal(assess(lowered).cells['blue-first'].grade, null)
  assert.equal(assess(lowered).cells['red-first'].grade, 8)
  const loweredResult = confirm(lowered)
  assert.equal(loweredResult.cells['blue-first'].grade, 8)
  const manuallyRestored = structuredClone(lowered)
  manuallyRestored.drafts[2].cells['blue-first'].cards[0].grade++
  invalidateEditedReviews(lowered, manuallyRestored)
  assert.equal(assess(manuallyRestored).cells['blue-first'].grade, null)
  assert.equal(assess(original).cells['blue-first'].grade, 9)
})
