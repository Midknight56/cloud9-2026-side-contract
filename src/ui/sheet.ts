import { replyScenarios } from '../domain/openers.js'
import type { Assessment } from '../domain/contract.js'
import { ORIGINAL_PICK, SWAP_PICK } from '../domain/fixtures.js'
import type { CellKey, Contract } from '../domain/model.js'
import { CELLS, CELL_LABEL, championName } from '../domain/model.js'
import { RIGHT_LABEL } from '../domain/selection.js'
import { limitingChoices, outcomeTitle, takeaway } from './board.js'
import { grade, h } from './html.js'

interface SheetInput {
  model: Contract
  value: Assessment
}

interface SharedBan {
  slot: number
  champion: string
}

function sharedBans(value: Assessment, keys: CellKey[]): SharedBan[] {
  const lines = keys.flatMap(key => replyScenarios(value.cells[key]).map(row => row.scenario.bans))
  if (!lines.length) return []
  return lines[0].flatMap((champion, slot) =>
    lines.every(line => line[slot] === champion) ? [{ slot, champion }] : [])
}

function detail(input: SheetInput, key: CellKey, shared: SharedBan[]): string {
  const { model, value } = input
  const cell = value.cells[key]
  const heading = '<section><h4>' + CELL_LABEL[key] + ' <span>' + grade(cell.grade) + '/9</span></h4>'
  const replies = replyScenarios(cell)
  if (!replies.length) return heading + '<p>Panel review pending or invalid.</p></section>'

  const responses = new Map<string, string[]>()
  const blockers = new Map<string, string[]>()
  const add = (map: Map<string, string[]>, line: string, scenario: string) => {
    const group = map.get(line) ?? []
    group.push(scenario)
    map.set(line, group)
  }
  const render = (map: Map<string, string[]>, css: string) => [...map].map(([line, scenarios]) =>
    '<p class="' + css + '">' + (scenarios.length !== replies.length ? h(scenarios.join(' / ')) + ' · ' : '') +
    h(line) + '</p>').join('')

  const scenarios = replies.map(row => {
    const scenario = row.scenario.name
    const response = row.best.map(result =>
      result.card.picks.map(pick => championName(model, pick.champion) + ' (' + pick.role + ')').join(' + ') +
      ' · ' + result.card.rationale).join(' / ')
    add(responses, response || 'No prepared response.', scenario)
    for (const result of row.cards.filter(result => result.reasons.length && result.card.grade >= (row.grade ?? 0))) {
      add(blockers, result.reasons.join(' '), scenario)
    }
    const localBans = row.scenario.bans.flatMap((id, index) => shared.some(ban => ban.slot === index)
      ? [] : [{ place: index + 1, name: championName(model, id) }])
    const list = localBans.length === 1 ? localBans[0].name + ' as ban ' + localBans[0].place
      : localBans.length ? 'bans ' + localBans.map(ban => ban.place + ' ' + ban.name).join(', ') : ''
    const opener = row.scenario.opponentOpener
      ? 'opponent opens ' + championName(model, row.scenario.opponentOpener) : ''
    const context = [list, opener].filter(Boolean).join(' · ')
    return '<li><strong>' + h(scenario) + '</strong>' + (replies.length > cell.weakest.length ? ' · ' + grade(row.grade) + '/9' : '') + (context ? ' · ' + h(context) : '') + '</li>'
  }).join('')
  return heading + '<div class="paper-scenario">' + render(responses, 'paper-response') +
    '<ul class="paper-assumptions">' + scenarios + '</ul>' +
    (blockers.size ? '<div class="paper-blocks"><strong>Blocked</strong>' + render(blockers, 'paper-blocked') + '</div>' : '') +
    '</div></section>'
}

function sheet(input: SheetInput, caption: string, comparison = false): string {
  const { model, value } = input
  const { series, draft, decision } = value
  const owner = draft.holder ? model[draft.holder] : 'Not assigned'
  const branches = draft.holder === 'away' ? decision?.concede : decision?.keep
  const floor = draft.holder === 'away' ? decision?.concededFloor : decision?.keptFloor
  const recommendations = limitingChoices(value)
  const summary = takeaway(model, value)
  const trimmed = comparison && draft.holder === 'home' && recommendations.length > 0
  const visibleBranches = trimmed ? recommendations : branches
  const detailKeys = trimmed ? [...new Set(recommendations.flatMap(choice => choice.decisive))] : [...CELLS]
  const shared = sharedBans(value, detailKeys)
  return '<article class="paper" aria-label="' + h(caption) + '"><header class="paper-head"><div><span class="paper-kicker">' +
    h(caption) + ' · ' + (model.provenance === 'practice' ? 'Illustrative practice case' : 'Local coaching plan') +
    '</span><h2>' + h(model.title || 'Untitled series') + '</h2><p>' + h(model.home) + ' ' + series.wins.home +
    '–' + series.wins.away + ' ' + h(model.away) + ' · ' + (series.clinch ? 'Series complete' : 'Game ' + series.nextGame) +
    ' · best of ' + model.bestOf + '</p></div><div class="paper-score">' + (draft.holder ? 'Lowest grade' : 'Assignment pending') +
    '<strong>' + (draft.holder ? grade(floor) : '—') + '</strong></div></header><div class="paper-verdict">' +
    (summary ? '<div class="paper-takeaway"><h3>' + (draft.holder === 'away' ? (floor === 0 ? 'No safe opening' : 'The worst they can choose') : 'Decision and worst case') + '</h3>' +
      summary + '</div>' : '<h3>' + h(outcomeTitle(value)) + '</h3>') +
    '<p>First Selection holder <strong>' + h(owner) + '</strong>. All openings show ' + h(model.home) + '’s side and pick order.</p>' +
    '<p>Patch ' + h(model.patch || 'unconfirmed') + ' · ' + series.eligible.length + ' champions open · ' +
    series.used.size + ' closed by Fearless.</p>' +
    (!value.rulesReady ? '<p>' + h(value.rulesIssue) + '</p>' : '') +
    (series.errors.length ? '<p>Ledger error: ' + h(series.errors[0]) + '</p>' : '') + '</div>' +
    (trimmed && branches ? '<dl class="paper-right-floors" aria-label="Lowest grade for each choice">' + branches.map(choice =>
      '<div' + (recommendations.includes(choice) ? ' class="paper-chosen"' : '') + '><dt>' + RIGHT_LABEL[choice.right] +
      '</dt><dd>' + choice.grade + '/9</dd></div>').join('') + '</dl>' : '') +
    (visibleBranches ? '<table class="handout-branches"><thead><tr><th scope="col">' +
      (draft.holder === 'away' ? h(model.away) + ' takes' : h(model.home) + ' takes') +
      '</th><th scope="col">Possible ' + h(model.home) + ' openings</th><th scope="col">' +
      (draft.holder === 'away' ? 'Our best grade' : 'Lowest grade') + '</th></tr></thead><tbody>' + visibleBranches.map(choice =>
        '<tr><th scope="row">' + RIGHT_LABEL[choice.right] + '</th><td>' + choice.responses.map(reply =>
          CELL_LABEL[reply.cell] + ' (' + reply.grade + ')').join(' / ') + '</td><td>' + choice.decisive.map(key => CELL_LABEL[key]).join(' / ') +
          ' · <strong>' + choice.grade + '</strong>' + (choice.grade === 0 ? ' (gap)' : '') +
          (choice.decisive.length > 1 ? ' (tie)' : '') + '</td></tr>').join('') +
      '</tbody></table>' : '<p class="paper-missing">This table needs a First Selection holder, a ledger with no errors and four reviewed panels.</p>') +
    '<h3 class="paper-section">' + (trimmed ? 'What sets the worst case' : 'Bans that set each grade') + '</h3>' +
    (shared.length ? '<p class="paper-assumptions"><strong>The same in each case:</strong> ' +
      shared.map(row => h(championName(model, row.champion)) + ' as ban ' + (row.slot + 1)).join(' · ') + '</p>' : '') +
    '<div class="paper-openers' + (trimmed ? ' paper-limiting' : '') + '">' + detailKeys.map(key => detail(input, key, shared)).join('') + '</div>' +
    '<footer class="paper-footer">Grades compare the prepared initial turn. 9 preferred, 5 practiced, 1 emergency, ' +
    '0 no opening left. Bans and opposing openers are assumptions. The starter plan takes them from real games. The board does not estimate win rates or cover later turns.' +
    (model.provenance === 'practice' ? ' This exercise uses invented champions, grades and results.' : '') + '</footer></article>'
}

export function paperBody(current: SheetInput, baseline: SheetInput | null): string {
  const previous = baseline ? sheet(baseline, 'Before the edit', true) : ''
  const note = baseline && current.model.history.length === baseline.model.history.length
    ? baseline.model.history.flatMap((game, index) => {
      const revised = current.model.history[index]
      return (['home', 'away'] as const).flatMap(team => game[team].flatMap((id, pick) => revised[team][pick] &&
        revised[team][pick] !== id ? [
          'Game ' + game.game + ' · ' + baseline.model[team] + ' pick ' + (pick + 1) + ': ' +
          championName(baseline.model, id) + ' → ' + championName(current.model, revised[team][pick])
        ] : []))
    })
    : []
  const beforeFirst = baseline?.value.decision?.keep.find(choice => choice.right === 'first')?.grade
  const afterFirst = current.value.decision?.keep.find(choice => choice.right === 'first')?.grade
  const equivalentPractice = baseline?.model.provenance === 'practice' && current.model.provenance === 'practice' &&
    baseline.value.draft.holder === 'home' && current.value.draft.holder === 'home' &&
    baseline.model.history[1]?.home[0] === ORIGINAL_PICK && current.model.history[1]?.home[0] === SWAP_PICK &&
    current.value.series.used.get(SWAP_PICK) === 2 && baseline.value.series.nextGame === 3 && current.value.series.nextGame === 3
  const cause = equivalentPractice && beforeFirst !== undefined && afterFirst !== undefined && beforeFirst > afterFirst
    ? ' ' + h(championName(current.model, SWAP_PICK)) + ' is now unavailable under Full Fearless. The lowest grade for keeping first pick drops from ' +
      beforeFirst + '/9 to ' + afterFirst + '/9.'
    : ' Earlier picks are unavailable in later games under Full Fearless.'
  return '<div id="print-body" class="paper-wrap' + (baseline ? ' comparing' : '') + '">' +
    (note.length ? '<div class="paper-note"><strong>What changed in the ledger</strong><p>' + note.map(h).join(' · ') +
      '.' + cause + '</p></div>' : '') +
    previous + sheet(current, baseline ? 'After the edit' : 'Decision sheet', baseline !== null) + '</div>'
}

export function handoutView(current: SheetInput, baseline: SheetInput | null): string {
  return '<section class="subhero"><div><div class="small-label">Coaching handout</div><h1 id="main-title">Take the plan with you.</h1>' +
    '<p>Each choice leaves the other team one answer: a side or a pick order. The sheet shows the grade and the card for both.</p></div></section>' +
    '<div class="sheet-actions"><button class="accent" data-action="print">Print / PDF</button>' +
    '<button class="outline" data-action="save-handout">Download handout</button><button class="outline" data-action="save-plan">Save plan JSON</button>' +
    '<button class="text-button" data-action="' + (baseline ? 'clear-baseline' : 'keep-baseline') + '">' +
    (baseline ? 'Show only current plan' : 'Keep current plan for comparison') + '</button></div>' + paperBody(current, baseline)
}
