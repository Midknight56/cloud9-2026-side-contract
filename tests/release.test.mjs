import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { assess } from '../dist/domain/contract.js'
import { ORIGINAL_PICK, SWAP_PICK, blankContract, canSwapPracticePick, practiceContract, practicePickConflict } from '../dist/domain/fixtures.js'
import { CELLS, parseContract, parseRoster } from '../dist/domain/model.js'
import { defaultContract, parseLeague } from '../dist/domain/league.js'
import { reviewCell } from '../dist/domain/openers.js'
import { boardView, takeaway } from '../dist/ui/board.js'
import { panelView } from '../dist/ui/drawer.js'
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

test('the screens use one plain word for one thing', () => {
  const league = parseLeague(JSON.parse(readFileSync(new URL('../public-data/league.json', import.meta.url), 'utf8')))
  let shared = 0
  for (const model of [practiceContract(), defaultContract(league)]) {
    for (const holder of ['home', 'away']) {
      const draft = assess(model).draft
      draft.holder = holder
      const input = reviewed(model)
      const board = boardView(model, input.value, 'first', false, false, false)
      const panels = CELLS.flatMap(cell => input.value.cells[cell].scenarios.map(row => panelView(model, input.value, { cell, scenario: row.scenario.id, edit: null, id: null }).content))
      // What a person reads or hears: the text between the tags and the spoken labels.
      const words = [board, ...panels, paperBody(input, null)].join('\n')
      const seen = words.replace(/<[^>]*>/gu, ' ') + [...words.matchAll(/aria-label="([^"]*)"/gu)].map(row => row[1]).join(' ')
      assert.doesNotMatch(seen, /scenario|\blegal\b|limiting|\brepl(?:y|ies)\b|\bcells?\b/iu)
      assert.match(seen, /The four cases/u)
      assert.match(seen, holder === 'home' ? /If we choose\s+Lowest grade/u : /If they choose\s+Our best grade/u)
      if (holder === 'away') assert.match(seen, /Opponent chooses first/u)
      if (/each case/u.test(seen)) shared++
      assert.doesNotMatch(seen, /The same in each case/u)
      assert.doesNotMatch(seen, /\bban \d \p{Lu}/u, 'a shared ban reads as a name with its place')
    }
  }
  assert.ok(shared > 0, 'a sheet names the champions that are banned in each case')
  // A plan from real games says where its bans come from. The practice plan has bans that somebody wrote.
  const real = defaultContract(league)
  const source = /From each team’s latest bans, this series, and what all teams ban now\. Tried on 1,359 real drafts: in 78% of cases at least one of a team’s three likely bans came true, 1\.2 of the three on average\./u
  const panel = model => panelView(model, assess(model), { cell: 'red-first', scenario: null, edit: null, id: null }).content
  assert.match(panel(real), source)
  assert.doesNotMatch(panel(practiceContract()), source)
})

test('a grade beside the bans says that it is the grade of the best card', () => {
  const league = parseLeague(JSON.parse(readFileSync(new URL('../public-data/league.json', import.meta.url), 'utf8')))
  const model = defaultContract(league)
  for (const cell of CELLS) {
    const content = panelView(model, assess(model), { cell, scenario: null, edit: null, id: null }).content
    const pills = [...content.matchAll(/data-action="scenario"[^>]*>[^<]*<small>([^<]*)<\/small>/gu)].map(row => row[1])
    assert.equal(pills.length, 2, cell)
    for (const pill of pills) assert.match(pill, /^best card \d\/9(?: · lowest)?$/u)
  }
})

test('the board says what Game 1 preparation it has', () => {
  const board = model => boardView(model, assess(model), 'blue', false, false, false)
  const planned = practiceContract()
  assert.match(board(planned), /\d+ of \d+ Game 1 prepared champions<\/strong> were used in earlier games\./u)
  const later = practiceContract()
  later.drafts = later.drafts.filter(draft => draft.game !== 1)
  assert.match(board(later), /<p>This series has no plan for Game 1, so there is no earlier preparation to follow\.<\/p>/u)
  assert.match(historyView(later, assess(later)), /<p>This series has no plan for Game 1\.<\/p>/u)
  const start = practiceContract()
  start.drafts = []
  start.history = []
  assert.match(board(start), /<p>Your Game 1 preparation shows here after you add response cards\.<\/p>/u)
  assert.match(board(start), /Plan for the opponent’s best answer to each choice\./u)
})

test('no long dash stands between the words of an app text', () => {
  const folder = new URL('../src/', import.meta.url)
  const files = readdirSync(folder, { recursive: true }).filter(name => name.endsWith('.ts'))
  assert.ok(files.length > 10)
  const found = files.flatMap(name => readFileSync(new URL(name.replaceAll('\\', '/'), folder), 'utf8').split('\n')
    .flatMap((line, index) => / [—–] /u.test(line) ? [name + ':' + (index + 1)] : []))
  assert.deepEqual(found, [])
})

test('a champion that is not available is named with its reason', () => {
  const model = practiceContract()
  const taken = model.history[0].home[0]
  model.history[1].home[0] = taken
  model.history[1].bans[0] = taken
  const errors = assess(model).series.errors
  assert.ok(errors.some(error => /^Game 2: .+ cannot be picked\. Already picked in Game 1\.$/u.test(error)), errors.join(' | '))
  assert.ok(errors.some(error => /^Game 2: .+ cannot be banned\. Already picked in Game 1\.$/u.test(error)), errors.join(' | '))
})

test('both sides need distinct names after normalization, including in imported contracts', () => {
  for (const name of ['  Harbor  Club ', 'HARBOR\u2003Club', 'Ｈarbor\u00a0Club']) {
    const model = practiceContract()
    model.home = name
    const value = assess(parseContract(model))
    assert.ok(value.series.errors.includes('Use different team names.'))
    assert.equal(value.decision, null)
  }
  const distinct = practiceContract()
  distinct.home = 'Harbor\tClub'
  assert.throws(() => parseContract(distinct), /single-line/)
  distinct.home = 'Harbor Club Two'
  assert.deepEqual(assess(distinct).series.errors, [])
})

test('a limiting opponent right with two reviewed gaps never recommends either opening', () => {
  const model = practiceContract()
  const draft = model.drafts[2]
  draft.holder = 'away'
  draft.cells['red-first'].cards = []
  draft.cells['red-second'].cards = []
  assert.equal(assess(model).decision, null)
  const gap = reviewed(model)
  assert.equal(gap.value.decision.concededFloor, 0)
  const board = boardView(model, gap.value, 'blue', false, false, false)
  const print = paperBody(gap, null)
  for (const copy of [board, print]) {
    assert.match(copy, /No safe opening/)
    assert.match(copy, /Harbor Club can force a gap by taking <strong>blue side/)
    assert.match(copy, /Red · First or Red · Second/)
    assert.doesNotMatch(copy, /Answer their choice|Our best case|Cloud9 chooses|Consider /)
  }
  assert.match(board, /Forces a gap/)
  assert.match(board, /Gap either way/)
  assert.match(print, /<strong>0<\/strong> \(gap\) \(tie\)/)
  // Another inspected right still has a real reply. Keep the limiting verdict visible.
  const other = boardView(model, gap.value, 'red', false, false, false)
  assert.match(other, /No safe opening/)
  assert.match(other, /Our best case/)
})

test('equal positive replies remain alternatives with the same grade', () => {
  const model = practiceContract()
  const draft = model.drafts[2]
  draft.holder = 'away'
  draft.cells['red-first'].cards.find(card => card.id === 'lynx').grade = 6
  const plan = reviewed(model)
  const board = boardView(model, plan.value, 'blue', false, false, false)
  assert.match(board, /Answer their choice/)
  assert.match(board, /Same either way/)
  assert.doesNotMatch(board, /Our best case|Forces a gap/)
  assert.match(paperBody(plan, null), /<strong>6<\/strong> \(tie\)/)
})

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
  assert.ok(board.includes('Example board'))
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
  const real = new Set(JSON.parse(readFileSync(new URL('../public-data/league.json', import.meta.url), 'utf8')).champions.map(champion => champion.name))
  for (const row of sample.split('\n')) assert.ok(real.has(row.split('\t')[1]), 'the example names a real champion: ' + row)
  const rows = parseRoster(sample)
  assert.deepEqual(rows.map(row => [row.id, row.disabled]), [['aurora', false], ['vi', true]])
})

test('equal grades with mutually blocked picks explain the opening under each projection', () => {
  const model = practiceContract()
  const panel = model.drafts[2].cells['red-first']
  panel.cards.find(card => card.id === 'stag').grade = 8
  panel.scenarios[0].bans[5] = SWAP_PICK
  panel.scenarios[1].name = 'Targeted <squeeze>'
  const plan = reviewed(model)
  const rows = plan.value.cells['red-first'].weakest
  assert.deepEqual(rows.map(row => row.best.map(item => item.card.id)), [['stag'], ['lynx']])
  const explanation = 'Rift Stag under Standard pressure / Ember Lynx under Targeted &lt;squeeze&gt;'
  const board = boardView(model, plan.value, 'first', false, true, false)
  for (const text of [takeaway(model, plan.value), board, paperBody(plan, null)]) {
    assert.ok(text.includes(explanation))
    assert.doesNotMatch(text, /Rift Stag or Ember Lynx|Targeted <squeeze>/u)
  }
})

test('unequal grades retain a legal answer to each mutually exclusive ban', () => {
  const model = practiceContract()
  const panel = model.drafts[2].cells['red-first']
  panel.scenarios[0].bans[5] = SWAP_PICK
  panel.scenarios[1].name = 'Targeted <squeeze>'
  const plan = reviewed(model)
  const cell = plan.value.cells['red-first']
  assert.deepEqual(cell.scenarios.map(row => row.grade), [9, 8])
  assert.equal(cell.grade, 8)
  assert.equal(plan.value.decision.keptFloor, 8)
  const explanation = 'Rift Stag under Standard pressure / Ember Lynx under Targeted &lt;squeeze&gt;'
  const sheet = paperBody(plan, null)
  for (const text of [takeaway(model, plan.value), boardView(model, plan.value, 'first', false, true, false), sheet]) {
    assert.ok(text.includes(explanation))
    assert.doesNotMatch(text, /Targeted <squeeze>/u)
  }
  assert.match(sheet, /Standard pressure<\/strong> · 9\/9/u)
  assert.match(sheet, /Targeted &lt;squeeze&gt;<\/strong> · 8\/9/u)
})

test('ambiguous scenario names block the decision until a coach distinguishes the bans', () => {
  const model = practiceContract()
  const panel = model.drafts[2].cells['red-first']
  panel.scenarios[0].bans[5] = SWAP_PICK
  for (const duplicate of ['Standard pressure', '  STANDARD   Pressure ', 'Ｓtandard pressure']) {
    panel.scenarios[1].name = duplicate
    const value = assess(model)
    const cell = value.cells['red-first']
    assert.equal(cell.canReview, false)
    assert.equal(value.decision, null)
    assert.ok(cell.scenarios.every(row => row.issues.some(issue => issue.includes('its own name'))))
    assert.equal(takeaway(model, value), '')
  }
  panel.scenarios[1].name = 'Squeeze'
  assert.match(takeaway(model, reviewed(model).value), /Rift Stag under Standard pressure \/ Ember Lynx under Squeeze/u)
})

test('offer the practice swap only when replay accepts the revised ledger', () => {
  for (const [permitted, change] of [
    [true, () => {}],
    [true, model => { model.history[0].bans.push(SWAP_PICK) }],
    [false, model => { model.history[0].away[0] = SWAP_PICK }],
    [false, model => { model.history[1].away[0] = SWAP_PICK }],
    [false, model => { model.history[1].bans.push(SWAP_PICK) }],
    [false, model => { model.roster.find(row => row.id === SWAP_PICK).disabled = true }],
    [false, model => { model.bestOf = 3; model.history[1].winner = 'home' }]
  ]) {
    const model = practiceContract()
    change(model)
    const value = assess(model)
    assert.deepEqual(value.series.errors, [])
    const before = structuredClone(model)
    assert.equal(canSwapPracticePick(model, value.series), permitted)
    const board = boardView(model, value, 'first', false, true, false)
    assert.equal(board.includes('data-action="swap"'), permitted)
    assert.deepEqual(model, before)
  }
})

test('an already swapped plan keeps its separate undo after changing the holder', () => {
  const model = practiceContract()
  model.history[1].home[0] = SWAP_PICK
  model.drafts[2].holder = 'away'
  const plan = reviewed(model)
  const board = boardView(model, plan.value, 'blue', true, true, false, true)
  assert.match(board, /data-action="undo-swap"/u)
  assert.doesNotMatch(board, /data-action="swap"/u)
  assert.equal(plan.value.draft.holder, 'away')
})

test('undo cannot restore a champion banned after the swap and accepts a later repair', () => {
  const model = practiceContract()
  model.history[1].home[0] = SWAP_PICK
  model.drafts[2].holder = 'away'
  model.history[1].bans.push(ORIGINAL_PICK)
  assert.deepEqual(assess(model).series.errors, [])
  const before = structuredClone(model)
  assert.match(practicePickConflict(model, ORIGINAL_PICK), /Game 2.*Tarn Lark was both banned and picked/u)
  assert.deepEqual(model, before)
  model.history[1].bans.pop()
  model.history[0].bans.push(ORIGINAL_PICK)
  assert.equal(practicePickConflict(model, ORIGINAL_PICK), '')
  assert.equal(model.drafts[2].holder, 'away')
  assert.equal(model.history[1].home[0], SWAP_PICK)
})

test('every real series can be picked in the Ledger, for either team', async () => {
  const { parseLeague } = await import('../dist/domain/league.js')
  const { readFile } = await import('node:fs/promises')
  const league = parseLeague(JSON.parse(await readFile(new URL('../public-data/league.json', import.meta.url), 'utf8')))
  const model = blankContract()
  const value = assess(model)
  const page = (team, all) => historyView(model, value, null, league, { team, opponent: '', upTo: 2, all }, true)
  const rows = html => [...html.matchAll(/data-action="load-series" data-index="(\d+)"/gu)].map(match => Number(match[1]))
  let reached = 0
  for (const [index, team] of league.teams.entries()) {
    const all = page(team, true)
    const list = all.slice(all.indexOf('id="series-our-team"'), all.indexOf('</select>'))
    assert.match(list, / selected[^>]*>[^<]+</u, team + ' can be chosen as our team')
    const own = league.series.flatMap((series, row) => series.t.includes(index) ? [row] : [])
    assert.deepEqual(rows(all).sort((a, b) => a - b), own, 'all series of ' + team)
    assert.equal(all.includes('data-action="loader-all"'), false)
    const short = page(team, false)
    assert.equal(rows(short).length, Math.min(12, own.length))
    assert.equal(short.includes('>Show all ' + own.length + ' series</button>'), own.length > 12, team + ' says how many more there are')
    reached += own.length
  }
  assert.equal(reached, league.series.length * 2)
})
