import assert from 'node:assert/strict'
import test from 'node:test'
import { assess, invalidateEditedReviews } from '../dist/domain/contract.js'
import { practiceContract } from '../dist/domain/fixtures.js'
import { MAX_CARDS, MAX_SCENARIOS, MAX_IMPORT_BYTES, parseContract } from '../dist/domain/model.js'
import { reviewCell } from '../dist/domain/openers.js'
import { replaySeries } from '../dist/domain/series.js'
import { boardView } from '../dist/ui/board.js'

test('a red-second grade change needs review and reduces the reply floor on the original ledger', () => {
  const before = practiceContract()
  before.drafts[2].holder = 'away'
  const after = structuredClone(before)
  const panel = after.drafts[2].cells['red-second']
  panel.cards.find(card => card.id === 'mirror-lantern').grade = 5
  invalidateEditedReviews(before, after)
  const changed = assess(after)
  assert.equal(changed.decision, null)
  assert.equal(changed.cells['red-second'].grade, null)
  panel.review = reviewCell(changed.cells['red-second'], [])
  assert.deepEqual(assess(before).decision.concede.map(c => c.grade), [8, 9, 6, 9])
  assert.deepEqual(assess(after).decision.concede.map(c => c.grade), [8, 9, 5, 9])
  assert.equal(assess(after).decision.concededFloor, 5)
})

test('exact depth limits include the twentieth remaining champion for both formats', () => {
  for (const bestOf of [3, 5]) {
    const model = practiceContract(bestOf)
    model.bestOf = bestOf
    // The full practice fixture records optional bans from outside this minimal roster.
    for (const game of model.history) game.bans = []
    model.roster.length = bestOf * 10 + 10
    const valid = replaySeries(model)
    assert.equal(valid.eligible.length, 20)
    assert.deepEqual(valid.errors, [])
    model.roster.pop()
    const short = replaySeries(model)
    assert.equal(short.eligible.length, 19)
    assert.ok(short.errors.some(e => e.includes('20 eligible')))
  }
})

test('versioned plans preserve legal sizes and reject each exceeded array limit', () => {
  assert.deepEqual([MAX_CARDS, MAX_SCENARIOS, MAX_IMPORT_BYTES], [18, 12, 1000000])
  const model = practiceContract()
  const panel = model.drafts[2].cells['blue-first']
  const fill = (rows, length) => {
    while (rows.length < length) rows.push({ ...rows[0], id: 'id-' + rows.length, name: 'Name ' + rows.length })
  }
  for (const [rows, length] of [[model.roster, 250], [panel.scenarios, 12], [panel.cards, 18]]) {
    fill(rows, length)
    assert.deepEqual(parseContract(JSON.parse(JSON.stringify(model))), model)
    fill(rows, length + 1)
    assert.throws(() => parseContract(model), /list of up to/)
    rows.pop()
  }
  model.drafts.push(model.drafts[0])
  assert.throws(() => parseContract(model), /list of up to 5/)
})

test('an inspected weaker right does not replace the recommended right', () => {
  const model = practiceContract()
  const board = boardView(model, assess(model), 'blue', false, true, false)
  assert.match(board, /Inspecting Cloud9 taking blue side/)
  assert.match(board, /First pick<small>Recommended/)
  assert.match(board, /id="right-blue"[^>]+aria-pressed="true"/)
})
