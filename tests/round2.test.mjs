import assert from 'node:assert/strict'
import test from 'node:test'
import { assess } from '../dist/domain/contract.js'
import { practiceContract } from '../dist/domain/fixtures.js'
import { CELLS, parseContract, parseRoster, rosterText } from '../dist/domain/model.js'
import { reviewCell } from '../dist/domain/openers.js'
import { paperBody } from '../dist/ui/sheet.js'

function reviewed(model) {
  const current = assess(model)
  for (const key of CELLS) {
    const cell = current.cells[key]
    current.draft.cells[key].review = reviewCell(cell, cell.gaps.map(gap => gap.scenario.id))
  }
  return {model, value: assess(model)}
}

function compare(first, second, change = () => {}) {
  const model = practiceContract()
  model.drafts[2].holder = first
  const old = reviewed(model)
  const next = structuredClone(model)
  next.drafts[2].holder = second
  next.history[1].home[0] = 'ember-lynx'
  change(next)
  const html = paperBody(reviewed(next), old)
  return html.match(/class="paper-note">.*?<p>(.*?)<\/p>/u)?.[1] ?? ''
}

test('the first-pick grade in the ledger explanation only applies to the same home holder', () => {
  assert.match(compare('home','home'), /lowest grade for keeping first pick drops from 8\/9 to 1\/9/)
  for (const pair of [['away','away'],['home','away'],['away','home']]) {
    const text = compare(...pair)
    assert.match(text, /Tarn Lark → Ember Lynx/u)
    assert.doesNotMatch(text, /for keeping first pick/u)
  }
})

test('a renamed champion uses its event name in the comparison explanation', () => {
  const text = compare('home','home', model => {
    model.roster.find(row => row.id === 'ember-lynx').name = 'Amber Falcon'
  })
  assert.match(text, /Tarn Lark → Amber Falcon/u)
  assert.doesNotMatch(text, /Ember Lynx is now unavailable/u)
  const escaped = compare('home','home', model => {
    model.roster.find(row => row.id === 'ember-lynx').name = 'Rose <Ibis>'
  })
  assert.match(escaped, /Rose &lt;Ibis&gt; is now unavailable/u)
  assert.doesNotMatch(escaped, /<Ibis>/u)
})

test('blank roster files are rejected while valid plans can still start without champions', () => {
  assert.throws(() => parseRoster(' \r\n\t\n'), /empty|at least one|one champion/i)
  assert.deepEqual(parseContract({...practiceContract(),roster:[]}).roster, [])
})

test('a duplicate champion label cannot inflate eligible depth or hide a used pick', () => {
  const model = practiceContract()
  model.roster.find(row => row.id === 'tarn-lark').name = 'Ember Lynx'
  const text = rosterText(model.roster)
  const value = assess(model)
  assert.equal(value.decision, null)
  assert.match(value.series.errors.join(' '), /duplicate|distinct|same name/i)
  assert.throws(() => parseRoster(text), /duplicate|distinct|same name/i)
  const recovered = parseContract(JSON.parse(JSON.stringify(model)))
  recovered.roster.find(row => row.id === 'tarn-lark').name = 'Tarn Lark'
  assert.deepEqual(assess(recovered).series.errors, [])
})
