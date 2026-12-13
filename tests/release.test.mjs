import assert from 'node:assert/strict'
import test from 'node:test'
import { assess } from '../dist/domain/contract.js'
import { practiceContract } from '../dist/domain/fixtures.js'
import { CELLS, parseContract, parseRoster } from '../dist/domain/model.js'
import { reviewCell } from '../dist/domain/openers.js'
import { boardView, takeaway } from '../dist/ui/board.js'
import { historyView, setupView } from '../dist/ui/ledger.js'
import { paperBody } from '../dist/ui/sheet.js'

function reviewed(model) {
  const current = assess(model)
  for (const key of CELLS) {
    const result = current.cells[key]
    current.draft.cells[key].review = reviewCell(result, result.gaps.map(gap => gap.scenario.id))
  }
  return { model, value: assess(model) }
}

test('an edited opening follows the legal picks even if its free-text card name still names another champion', () => {
  const model = practiceContract()
  const card = model.drafts[2].cells['red-first'].cards.find(row => row.id === 'lynx')
  card.picks[0] = { champion: 'torch-lamprey', role: 'Top' }
  const plan = reviewed(model)
  assert.equal(plan.value.decision.keptFloor, 8)
  const sentence = takeaway(model, plan.value)
  assert.match(sentence, /opens with <strong>Torch Lamprey</u)
  assert.doesNotMatch(sentence, /Ember Lynx/u)
  assert.ok(paperBody(plan, null).includes(sentence))
  const panel = boardView(model, plan.value, 'first', false, false, false).split('id="panel-red-first"')[1].split('</button>')[0]
  assert.match(panel, /Torch Lamprey/u)
})

test('no holder leaves the four reviewed panel grades available but never assigns the rights to the home team', () => {
  const model = practiceContract()
  model.drafts[2].holder = null
  const value = assess(model)
  assert.deepEqual(CELLS.map(key => value.cells[key].grade), [9,4,8,6])
  const sheet = paperBody({model, value}, null)
  assert.match(sheet, /Assignment pending/u)
  assert.equal(sheet.includes('Cloud9 takes'), false, 'unassigned handout assumed a home holder')
  assert.equal(boardView(model, value, 'first', false, false, false).includes('fold-panel red decisive'), false)
})

test('an unsupported event never tags an official preferred right', () => {
  const model = practiceContract()
  model.format = 'sandbox'
  const {value} = reviewed(model)
  const board = boardView(model, value, 'first', false, false, false)
  assert.ok(board.includes('Sandbox board'))
  assert.equal(board.includes('right-option preferred'), false)
})

test('an opponent-controlled comparison retains all four branches per plan and all assumptions', () => {
  const model = practiceContract()
  model.drafts[2].holder = 'away'
  const before = reviewed(model)
  const changed = structuredClone(model)
  changed.history[1].home[0] = 'ember-lynx'
  const after = reviewed(changed)
  const comparison = paperBody(after, before)
  const tables = [...comparison.matchAll(/<tbody>(.*?)<\/tbody>/gu)].map(match => match[1])
  assert.deepEqual(tables.map(table => (table.match(/<tr>/gu) ?? []).length), [4, 4])
  assert.deepEqual(tables.map(table => [...table.matchAll(/<strong>(\d)<\/strong>/gu)].map(match => Number(match[1]))), [[8,9,6,9], [6,4,6,2]])
  assert.equal((comparison.match(/<h4>/gu) ?? []).length, 8)
})

test('repair an out-of-sequence imported game in place without targeting another ledger entry', () => {
  const model = practiceContract()
  model.history[0].game = 2
  const restored = parseContract(model)
  const value = assess(restored)
  assert.equal(value.decision, null)
  const editor = historyView(restored, value, 1)
  assert.equal(editor.match(/data-form="game" data-game="(\d+)"/u)?.[1], '1')
})

test('the roster example can be pasted directly into the roster field', () => {
  const sample = setupView(practiceContract()).match(/<pre class="format-example">([^<]+)<\/pre>/u)[1]
  const rows = parseRoster(sample)
  assert.deepEqual(rows.map(row => [row.id, row.disabled]), [['ember-lynx', false], ['night-ram', true]])
})
