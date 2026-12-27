import { replyScenarios } from '../domain/openers.js'
import type { Assessment } from '../domain/contract.js'
import { ORIGINAL_PICK, SWAP_PICK, canSwapPracticePick } from '../domain/fixtures.js'
import type { CellKey, Contract } from '../domain/model.js'
import { CELLS, CELL_LABEL, RULES, championName } from '../domain/model.js'
import type { Choice, Right } from '../domain/selection.js'
import { RIGHT_LABEL } from '../domain/selection.js'
import { cellName, formMessage, grade, h, portraitById } from './html.js'

export function outcomeTitle(assessment: Assessment): string {
  const { series, draft, decision, rulesReady } = assessment
  if (series.errors.length) return 'Repair the series'
  if (series.clinch) return 'Series complete'
  if (!draft.holder) return 'Set the selection holder'
  if (!decision) return 'Review the openings'
  if (!rulesReady) return 'Example board'
  if (draft.holder === 'away') return decision.concededFloor === 0 ? 'No safe opening' : 'Answer their choice'
  if (decision.keptFloor === 0) return 'No safe choice'
  return decision.bestRights.map(right => RIGHT_LABEL[right]).join(' / ')
}

export function limitingChoices(assessment: Assessment): Choice[] {
  const { decision, draft, rulesReady } = assessment
  if (!decision || !draft.holder || !rulesReady) return []
  if (draft.holder === 'away') return decision.concede.filter(choice => choice.grade === decision.concededFloor)
  return decision.keptFloor ? decision.keep.filter(choice => decision.bestRights.includes(choice.right)) : []
}

function opposingRight(key: CellKey, held: Right): string {
  if (held === 'first' || held === 'second') return key.startsWith('blue') ? 'red side' : 'blue side'
  return key.endsWith('first') ? 'second pick' : 'first pick'
}

function openingNames(model: Contract, assessment: Assessment, key: CellKey): string {
  const lines = replyScenarios(assessment.cells[key]).map(line => ({
    scenario: line.scenario.name,
    cards: [...new Set(line.best.map(({ card }) =>
      card.picks.map(pick => championName(model, pick.champion)).join(' + ')))].join(' or ')
  }))
  const shared = lines[0]?.cards ?? ''
  if (lines.every(line => line.cards === shared)) return shared
  // Preserve the projection names whenever a card depends on the bans.
  return lines.map(line => line.cards + ' under ' + line.scenario).join(' / ')
}

export function takeaway(model: Contract, assessment: Assessment): string {
  const choices = limitingChoices(assessment)
  if (assessment.draft.holder === 'away' && assessment.decision?.concededFloor === 0) {
    return choices.map(choice => '<p>' + h(model.away) + ' can force a gap by taking <strong>' +
      RIGHT_LABEL[choice.right].toLowerCase() + '</strong>. ' + h(model.home) + ' has no prepared response for either ' +
      choice.responses.map(reply => CELL_LABEL[reply.cell]).join(' or ') + '. Both score <strong>0/9</strong>.</p>').join('')
  }
  return choices.flatMap(choice => choice.decisive.map(key => {
    const side = key.startsWith('blue') ? 'blue' : 'red'
    const held = RIGHT_LABEL[choice.right].toLowerCase()
    const cards = openingNames(model, assessment, key)
    const reply = cards ? ' opens with <strong>' + h(cards) + '</strong>' : ' has no prepared opening'
    const score = ' <strong>Lowest prepared grade: ' + choice.grade + '/9.</strong>' +
      (choice.decisive.length > 1 ? ' Both cases tie.' : '')
    if (assessment.draft.holder === 'away') {
      const order = key.endsWith('first') ? 'first' : 'second'
      const answer = choice.right === 'first' || choice.right === 'second'
        ? ' chooses <strong>' + side + ' side</strong>, drafts ' + order
        : ' chooses <strong>' + order + ' pick</strong> on ' + side + ' side'
      return '<p>If ' + h(model.away) + ' takes <strong>' + held + '</strong>, ' + h(model.home) + answer + ' and' + reply + '.' + score + '</p>'
    }
    return '<p>Keep <strong>' + held + '</strong>. If ' + h(model.away) + ' takes <strong>' + opposingRight(key, choice.right) +
      '</strong>, ' + h(model.home) + reply + ' from <strong>' + side + ' side</strong>.' + score + '</p>'
  })).join('')
}

function overview(model: Contract, assessment: Assessment): string {
  const { series, draft, decision, rulesReady, rulesIssue } = assessment
  if (series.errors.length) {
    return '<p>Correct the ledger or setup to restore the decision.</p>' + formMessage(series.errors.slice(0, 3))
  }
  if (series.clinch) {
    return '<p>' + h(model[series.clinch]) + ' clinched ' + series.wins[series.clinch] + '–' +
      series.wins[series.clinch === 'home' ? 'away' : 'home'] + '. No further game is open.</p>'
  }
  if (!draft.holder) return '<p>Press the team that has First Selection in this game.</p>'
  if (!decision) {
    const reviewed = CELLS.filter(key => assessment.cells[key].reviewed).length
    return '<p>' + reviewed + ' of 4 panels reviewed. Open each panel and check its bans and grades. A blocked panel says what is missing.</p>' +
      (model.format === RULES ? '' : '<p>' + h(rulesIssue) + '</p>')
  }
  if (!rulesReady) return '<p>' + h(rulesIssue) + '</p>'
  if (draft.holder === 'away') return takeaway(model, assessment)
  if (decision.keptFloor === 0) return '<p>Every choice leaves at least one prepared gap. Open a zero-grade panel to see what you could add.</p>'
  return takeaway(model, assessment)
}

function choiceList(assessment: Assessment, right: Right): string {
  const { draft, decision } = assessment
  const choices = draft.holder === 'away' ? decision?.concede : decision?.keep
  return '<div class="right-list" aria-label="First Selection rights">' +
    (['blue', 'red', 'first', 'second'] as const).map(option => {
      const selected = right === option
      const champion = assessment.rulesReady && draft.holder === 'home' && decision?.keptFloor && decision.bestRights.includes(option)
      const value = choices?.find(choice => choice.right === option)?.grade
      const forcesGap = assessment.rulesReady && draft.holder === 'away' && value === 0
      const name = RIGHT_LABEL[option] + (champion ? ', recommended right' : forcesGap ? ', forces a gap' : '') +
        (value === undefined ? ', grade pending' : ', grade ' + value + ' of 9')
      return '<button id="right-' + option + '" class="right-option' + (champion ? ' preferred' : '') +
        '" data-action="right" data-right="' + option + '" aria-label="' + name + '" aria-pressed="' + selected + '">' +
        '<span class="right-symbol" aria-hidden="true">' + ({ blue: '◈', red: '◇', first: '↑', second: '↓' })[option] +
        '</span><span class="right-name">' + RIGHT_LABEL[option] + (champion ? '<small>Recommended</small>' : forcesGap ? '<small>Forces a gap</small>' : '') + '</span><strong aria-label="' +
        (value === undefined ? 'Grade pending' : 'Grade ' + value) + '">' + grade(value) + '</strong></button>'
    }).join('') + '</div>'
}

function inspectedChoice(assessment: Assessment, right: Right): Choice | undefined {
  const { draft, decision } = assessment
  return (draft.holder === 'home' ? decision?.keep : decision?.concede)?.find(branch => branch.right === right)
}

function replyLabel(assessment: Assessment, choice?: Choice): string {
  if (!choice) return 'Review pending'
  if (choice.grade === 0) return choice.decisive.length > 1 ? 'Gap either way' : 'Reviewed gap'
  if (choice.decisive.length > 1) return 'Same either way'
  return assessment.draft.holder === 'away' ? 'Our best case' : 'Worst case'
}

function replyBar(model: Contract, assessment: Assessment, right: Right): string {
  const { draft } = assessment
  if (!draft.holder) return '<p class="muted reply-preview">Set who holds First Selection to see both cases.</p>'
  const choice = inspectedChoice(assessment, right)
  if (!choice) return '<p class="muted reply-preview">Review all four panels to compare the cases.</p>'
  const owner = model[draft.holder]
  return '<div class="reply-preview"><span class="small-label">' + h(owner) + ' takes ' + RIGHT_LABEL[right].toLowerCase() +
    '</span><div class="reply-options">' + choice.responses.map(response => {
      const decisive = choice.decisive.includes(response.cell)
      const label = decisive ? replyLabel(assessment, choice) : response.grade === 0 ? 'Reviewed gap' : 'Other case'
      return '<button id="reply-' + response.cell + '" class="reply-option' + (decisive ? ' adverse' : '') + '" data-action="panel" data-cell="' + response.cell +
        '" aria-label="' + h(model.home) + ' ' + cellName(response.cell) + ', grade ' + response.grade + ', ' + label + '">' +
        '<span>' + CELL_LABEL[response.cell] + '</span><strong>' + response.grade + '</strong><small>' + label + '</small></button>'
    }).join('') + '</div></div>'
}

function openingIds(assessment: Assessment, key: CellKey): string[] {
  const first = replyScenarios(assessment.cells[key])[0]
  return first ? [...new Set(first.best.flatMap(({ card }) => card.picks.map(pick => pick.champion)))].slice(0, 3) : []
}

function card(model: Contract, assessment: Assessment, key: CellKey, right: Right): string {
  const cell = assessment.cells[key]
  const choice = inspectedChoice(assessment, right)
  const decisive = choice?.decisive.includes(key)
  const opening = openingNames(model, assessment, key)
  const [side, order] = key.split('-')
  const status = assessment.series.clinch ? 'Finished' : !cell.canReview ? 'Needs setup' : cell.reviewed ? 'Reviewed' : 'Review needed'
  const replyStatus = decisive ? replyLabel(assessment, choice) : cell.grade === 0 ? 'Reviewed gap' : status
  return '<button id="panel-' + key + '" data-action="panel" data-cell="' + key + '" class="fold-panel ' + side +
    (decisive ? ' decisive' : '') + '"' + (assessment.series.clinch ? ' disabled' : '') + ' aria-label="' +
    h(model.home) + ' ' + cellName(key) + ', ' + (cell.grade === null ? 'grade pending' : 'grade ' + cell.grade + ' of 9') +
    '. ' + replyStatus + '. See its openings and bans">' +
    '<span class="panel-top"><span class="small-label">' + (side === 'blue' ? 'Blue side' : 'Red side') + '</span><span class="panel-state">' +
    replyStatus + '</span></span>' +
    '<span class="panel-middle"><span>' + (order === 'first' ? 'First pick' : 'Second pick') +
    '</span><strong class="panel-grade">' + grade(cell.grade) + '<small>/9</small></strong></span>' +
    '<span class="panel-bottom"><span class="opening-line">' + openingIds(assessment, key).map(id => portraitById(id, 'gold', 34)).join('') + '<span>' +
    h(opening || (cell.grade === 0 ? 'No opening left' : cell.scenarios.length + ' projections')) +
    '</span></span><span class="arrow" aria-hidden="true">↗&#xFE0E;</span></span></button>'
}

/** LCS 2.6.5 and LEC 6.8.5: after Game 1 the team that lost the last game holds First Selection. */
function holderNote(model: Contract, assessment: Assessment): string {
  if (assessment.series.clinch) return ''
  const { game } = assessment.draft
  const winner = model.history.find(row => row.game === game - 1)?.winner
  if (game > 1 && !winner) return ''
  return '<p class="holder-note">' + (game === 1 ? 'Before Game 1, the event decides who chooses.'
    : h(model[winner === 'home' ? 'away' : 'home']) + ' lost Game ' + (game - 1) + '. The loser chooses next.') + '</p>'
}

export function boardView(model: Contract, assessment: Assessment, right: Right, swapped: boolean, offerSwap: boolean, hasBaseline: boolean, canUndoSwap = false): string {
  const { series, draft, cells, decision } = assessment
  const canSwap = offerSwap && canSwapPracticePick(model, series)
  const quickReview = !series.clinch && CELLS.every(key => cells[key].canReview && !cells[key].gaps.length) &&
    CELLS.some(key => !cells[key].reviewed)
  const gameLabel = series.clinch ? 'Series complete' : 'Game ' + series.nextGame + ' / ' + model.bestOf
  return '<section class="hero"><div><div class="case-line"><span class="case-badge">' +
    (model.provenance === 'practice' ? 'Invented practice series' : 'Your own plan') + '</span><span>' + h(model.title || 'Untitled series') +
    '</span></div><h1 id="main-title">Keep side or pick order?</h1><p>Plan for the opponent’s best answer to each choice.</p></div>' +
    '<div class="series-score"><span class="small-label">' + gameLabel + '</span><span class="scoreline"><span>' + h(model.home || 'Our team') +
    '</span><strong>' + series.wins.home + '<i>–</i>' + series.wins.away + '</strong><span>' + h(model.away || 'Opponent') +
    '</span></span><span>' + series.eligible.length + ' champions open <span class="whole">' + series.used.size + ' closed by Fearless</span></span></div></section>' +
    '<div class="board-layout' + (decision && !series.clinch && CELLS.every(key => cells[key].reviewed) ? ' decided' : '') + '"><aside class="decision-pane" aria-labelledby="decision-title">' +
    '<div class="small-label">Who has First Selection</div><div class="holder-group" aria-label="Who has First Selection">' +
    '<button id="holder-home" data-action="holder" data-team="home" aria-pressed="' + (draft.holder === 'home') + '"' +
    (series.clinch ? ' disabled' : '') + '>' + h(model.home || 'Our team') + '</button>' +
    '<button id="holder-away" data-action="holder" data-team="away" aria-pressed="' + (draft.holder === 'away') + '"' +
    (series.clinch ? ' disabled' : '') + '>' + h(model.away || 'Opponent') + '</button></div>' + holderNote(model, assessment) +
    '<div class="decision-callout"><div class="small-label">' + (draft.holder === 'away' ? 'Opponent chooses first' : 'Decision') +
    '</div><h2 id="decision-title">' + h(outcomeTitle(assessment)) + '</h2>' + overview(model, assessment) + '</div>' +
    '<div class="scores-label small-label"><span>' + (draft.holder === 'away' ? 'If they choose' : 'If we choose') +
    '</span><span>' + (draft.holder === 'away' ? 'Our best grade' : 'Lowest grade') + '</span></div>' + choiceList(assessment, right) +
    replyBar(model, assessment, right) + '</aside>' +
    '<section class="map-wrap" aria-labelledby="board-title"><div class="map-heading"><div><h2 id="board-title">The four cases</h2>' +
    '<p>Side and pick order for ' + h(model.home || 'your team') + '.' + (draft.holder && decision ? ' Shown: ' + h(model[draft.holder]) + ' takes ' + RIGHT_LABEL[right].toLowerCase() + '.' : ' Open a panel to see its openings and bans.') + '</p></div><div class="board-legend">' +
    '<span class="legend-line" aria-hidden="true"></span>' + replyLabel(assessment, inspectedChoice(assessment, right)) + '</div></div>' +
    '<div class="fold-board">' + CELLS.map(key => card(model, assessment, key, right)).join('') + '</div>' +
    '<div class="board-foot"><p><span id="board-status" role="status"></span><span>' +
    'Grades go up to 9: 9 is our best prepared opening, 5 a practiced second choice, 1 an emergency. Each panel shows the grade under its worst projection.</span></p>' +
    (quickReview ? '<button class="accent" data-action="review-all" id="review-all">Review all projections</button>' : '<button class="outline" data-action="view" data-view="sheet">Open handout ↗&#xFE0E;</button>') +
    '</div><details class="table-details"><summary>Read the four panel grades as a table</summary><table><caption>Coach grades for ' + h(model.home) +
    '</caption><thead><tr><th scope="col">Side</th><th scope="col">First pick</th><th scope="col">Second pick</th></tr></thead><tbody>' +
    '<tr><th scope="row">Blue</th><td>' + grade(cells['blue-first'].grade) + '</td><td>' + grade(cells['blue-second'].grade) + '</td></tr>' +
    '<tr><th scope="row">Red</th><td>' + grade(cells['red-first'].grade) + '</td><td>' + grade(cells['red-second'].grade) + '</td></tr>' +
    '</tbody></table></details></section></div>' +
    (canSwap || swapped ? '<section class="practice-tray" aria-labelledby="one-pick-title"><div><div class="small-label">Game 3 practice</div>' +
    '<h2 id="one-pick-title">Change one earlier pick.</h2><p>' + (swapped
      ? h(championName(model, SWAP_PICK)) + ' is now used in Game 2. Review the four panels and compare the revised decision.'
      : 'Replace ' + h(championName(model, ORIGINAL_PICK)) + ' with ' + h(championName(model, SWAP_PICK)) + ' in Game 2 and see what happens to both first-pick openings.') +
    '</p></div><div class="tray-actions">' + (canSwap ? '<button class="accent" id="swap-pick" data-action="swap">Swap the Game 2 pick</button>' : '') +
    (hasBaseline ? '<button class="outline" data-action="view" data-view="sheet">Compare both plans</button>' : '') +
    (swapped && canUndoSwap ? '<button class="outline" data-action="undo-swap">Undo swap</button>' : '') + '</div></section>' : '') +
    '<div class="depth-summary">' + (assessment.retained.total
      ? '<p><strong>' + assessment.retained.lost.length + ' of ' + assessment.retained.total +
      ' Game 1 prepared champions</strong> were used in earlier games.</p>' : series.nextGame > 1
        ? '<p>This series has no plan for Game 1, so there is no earlier preparation to follow.</p>'
        : '<p>Your Game 1 preparation shows here after you add response cards.</p>') +
    '<button class="text-button" data-action="view" data-view="history">Trace the series →</button></div>' +
    (series.errors.length > 0 ? '<section class="repair" aria-labelledby="repair-title"><h2 id="repair-title">Resolve ledger errors</h2>' +
      formMessage(series.errors) + '</section>' : '')
}

export function preparedList(model: Contract, assessment: Assessment): string {
  if (!assessment.retained.total) return '<p>This series has no plan for Game 1.</p>'
  if (!assessment.retained.lost.length) return '<p>No champion from the Game 1 preparation has left the pool yet.</p>'
  return '<ul class="token-list">' + assessment.retained.lost.map(row =>
    '<li>' + h(championName(model, row.id)) + ' <small>Game ' + row.game + '</small></li>').join('') + '</ul>'
}
