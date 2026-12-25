import type { Assessment } from '../domain/contract.js'
import type { Card, CellKey, Contract, Scenario } from '../domain/model.js'
import { MAX_CARDS, MAX_SCENARIOS, ROLES, championName } from '../domain/model.js'
import type { CardResult, CellResult, ScenarioResult } from '../domain/openers.js'
import { cellName, championOptions, formMessage, grade, h, selected } from './html.js'

export interface PanelRoute {
  cell: CellKey
  scenario: string
  edit: 'scenario' | 'card' | null
  id: string
}

function opponentBan(model: Contract, key: CellKey, index: number): string {
  const homeFirst = key.endsWith('first')
  return model[(index % 2 === 0) === homeFirst ? 'home' : 'away']
}

function bans(model: Contract, cell: CellResult, scenario: ScenarioResult): string {
  const bans = scenario.scenario.bans.map((id, index) =>
    '<li><small>' + (index + 1) + ' · ' + h(opponentBan(model, cell.key, index)) + '</small><span>' +
    h(championName(model, id)) + '</span></li>').join('')
  return '<div class="projection-heading"><h3>Projected first-phase bans</h3><span class="case-badge">Assumptions</span></div>' +
    '<ol class="ban-tape">' + bans + '</ol>' + (cell.key.endsWith('second') ? '<p class="opener-strip">' +
      h(model.away || 'Opponent') + ' projected opener <strong>' + h(championName(model, scenario.scenario.opponentOpener)) + '</strong></p>' : '')
}

function response(model: Contract, result: CardResult, best: boolean): string {
  const card = result.card
  const assigned = card.picks.map(row => championName(model, row.champion) + ' · ' + row.role).join(' + ')
  return '<article class="response-card' + (best ? ' best-card' : '') + '"><div><span class="small-label">' +
    (best ? 'Best legal card' : result.ready ? 'Legal card' : 'Blocked card') + '</span><h4>' +
    h(card.name || 'Untitled response') + '</h4><p class="response-picks">' + h(assigned) + '</p><p>' +
    h(card.rationale) + '</p>' + formMessage(result.reasons) + '</div><div class="response-tools">' +
    '<strong aria-label="Grade ' + card.grade + ' of 9">' + card.grade + '<small>/9</small></strong>' +
    '<button class="outline" data-action="edit-card" data-id="' + h(card.id) + '">Edit</button></div></article>'
}

function editors(model: Contract, assessment: Assessment, route: PanelRoute): string {
  const plan = assessment.draft.cells[route.cell]
  const second = route.cell.endsWith('second')
  if (route.edit === 'scenario') {
    const scenario: Scenario = plan.scenarios.find(row => row.id === route.id) ??
      { id: '', name: '', bans: [], opponentOpener: '' }
    return '<form data-form="scenario" data-id="' + h(scenario.id) + '"><h3>' + (scenario.id ? 'Edit projection' : 'Add a projection') +
      '</h3><p>Enter assumptions for the first six bans in turn order. The team with first pick opens the ban phase.</p>' +
      '<label>Scenario name<input name="name" maxlength="65" value="' + h(scenario.name) + '" required></label>' +
      '<fieldset class="fields-grid"><legend>Projected first-phase bans</legend>' + Array.from({ length: 6 }, (_, index) =>
        '<label>Ban ' + (index + 1) + ' · ' + h(opponentBan(model, route.cell, index)) + '<select name="ban-' + index +
        '" required>' + championOptions(model, scenario.bans[index] ?? '', assessment.series.eligible) + '</select></label>').join('') +
      '</fieldset>' + (second ? '<label>Projected opponent opener<select name="opener" required>' +
        championOptions(model, scenario.opponentOpener, assessment.series.eligible) + '</select></label>' : '') +
      '<div class="editor-actions"><button class="accent" type="submit">Save projection</button>' +
      '<button class="outline" type="button" data-action="cancel-editor">Cancel</button>' + (scenario.id ?
        '<button class="outline danger" type="button" data-action="delete-scenario" data-id="' + h(scenario.id) +
        '">Remove projection</button>' : '') + '</div></form>'
  }

  const card: Card = plan.cards.find(row => row.id === route.id) ??
    { id: '', name: '', rationale: '', grade: 5, picks: [] }
  return '<form data-form="card" data-id="' + h(card.id) + '"><h3>' + (card.id ? 'Edit response card' : 'Add a response card') +
    '</h3><p>9 is a preferred opening, 5 is a practiced fallback, 1 is an emergency line.</p>' +
    '<div class="fields-grid"><label>Card name<input name="name" maxlength="65" required value="' +
    h(card.name) + '"></label><div class="grade-control"><label>Coach grade<input name="grade" type="number" min="1" max="9" step="1" required value="' +
    card.grade + '"></label><p id="grade-hint" class="grade-hint" aria-live="polite"></p><details id="grade-why" class="grade-why" hidden><summary>Why</summary>' +
    '<ul id="grade-inputs"></ul></details></div></div>' + Array.from({ length: second ? 2 : 1 }, (_, index) => {
      const pick = card.picks[index]
      return '<fieldset class="fields-grid"><legend>Pick ' + (index + 1) + '</legend><label>Champion<select name="pick-' + index +
        '" required>' + championOptions(model, pick?.champion ?? '') + '</select></label><label>Intended role<select name="role-' +
        index + '">' + ROLES.map(role => '<option' + selected(role, pick?.role ?? (index ? 'Jungle' : 'Top')) + '>' + role + '</option>').join('') +
        '</select></label></fieldset>'
    }).join('') + '<label>Why prepare this line?<input name="rationale" maxlength="240" value="' + h(card.rationale) +
    '" required></label><div class="editor-actions"><button class="accent" type="submit">Save opening card</button>' +
    '<button class="outline" type="button" data-action="cancel-editor">Cancel</button>' + (card.id ?
      '<button class="outline danger" type="button" data-action="delete-card" data-id="' + h(card.id) + '">Remove card</button>' : '') +
    '</div></form>'
}

export function panelView(model: Contract, assessment: Assessment, route: PanelRoute): { title: string, content: string } {
  const cell = assessment.cells[route.cell]
  const draft = assessment.draft.cells[route.cell]
  const scenario = cell.scenarios.find(row => row.scenario.id === route.scenario) ?? cell.scenarios[0]
  const title = cellName(route.cell)
  if (route.edit) return { title, content: editors(model, assessment, route) }

  const sorted = [...(scenario?.cards ?? [])].sort((left, right) => Number(right.ready) - Number(left.ready) || right.card.grade - left.card.grade)
  return {
    title,
    content: '<div class="drawer-lead"><p>Opening grade for ' + h(model.home || 'your team') + '. Use each scenario to see what is legal.</p>' +
      '<strong>' + grade(cell.grade) + '<small>/9</small></strong></div>' +
      '<div class="scenario-pills" aria-label="Open a projected scenario">' + cell.scenarios.map(row =>
        '<button class="outline" data-action="scenario" data-id="' + h(row.scenario.id) + '" aria-pressed="' + (scenario === row) + '">' +
        h(row.scenario.name || 'Untitled scenario') + ' <small>' + (row.issues.length ? 'Needs repair' : grade(row.grade) + '/9') +
        (cell.weakest.includes(row) ? ' · Floor' : '') + '</small></button>').join('') + (draft.scenarios.length < MAX_SCENARIOS
        ? '<button class="text-button" data-action="edit-scenario">+ Add projection</button>' : '') + '</div>' +
      (scenario ? bans(model, cell, scenario) + formMessage(scenario.issues) +
        '<button class="text-button" data-action="edit-scenario" data-id="' + h(scenario.scenario.id) + '">Edit this projection →</button>' :
        '<p class="notice">Add a projection before assigning a scenario grade.</p>') +
      '<div class="projection-heading responses-heading"><h3>Prepared response cards</h3>' +
      (draft.cards.length < MAX_CARDS ? '<button class="outline" data-action="edit-card">+ Add card</button>' : '') + '</div>' +
      (scenario?.grade === 0 ? '<p class="notice">No prepared card survives this scenario. ' +
        (scenario.gapSuggestion ? 'A legal card to consider is ' + h(scenario.gapSuggestion) + '. Grade it before relying on it.' :
          'Add eligible champion roles in Setup to make a legal card possible.') + '</p>' : '') +
      (scenario ? sorted.map(result => response(model, result, scenario.best.includes(result))).join('') :
        draft.cards.map(card => response(model, { card, reasons: ['Add a projection to check legality.'], ready: false }, false)).join('')) +
      '<form class="review-panel" data-form="review-panel"><h3>Coach review</h3>' +
      (cell.reviewed ? '<p>You reviewed this panel. A change of the series, a projection or a card asks for a new review.</p>' :
        '<p>Confirm that you reviewed every scenario for this panel under the current ledger.</p>') +
      formMessage(cell.issues) + (!cell.canReview && assessment.series.errors.length ? '<p>Resolve the ledger errors before review.</p>' : '') +
      cell.gaps.map(row => '<label class="checkbox"><input name="gap" type="checkbox" value="' + h(row.scenario.id) +
        '" required' + (cell.reviewed ? ' checked' : '') + '>Reviewed gap: ' + h(row.scenario.name) + ' has no prepared response.</label>').join('') +
      '<button type="submit" class="accent"' + (!cell.canReview || cell.reviewed ? ' disabled' : '') + '>' +
      (cell.reviewed ? 'Panel reviewed' : 'Confirm panel review') + '</button></form>'
  }
}
