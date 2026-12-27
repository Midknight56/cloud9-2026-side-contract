import type { Card, CellKey, Contract, Role, Scenario, Team } from './domain/model.js'
import { CELLS, CELL_LABEL, MAX_IMPORT_BYTES, RULES, championName, parseContract, parseRoster } from './domain/model.js'
import { assess, editableDraft, invalidateEditedReviews } from './domain/contract.js'
import type { Assessment } from './domain/contract.js'
import { ORIGINAL_PICK, SWAP_PICK, blankContract, canSwapPracticePick, practiceContract, practicePickConflict } from './domain/fixtures.js'
import {
  contractFromSeries, defaultContract, panelTeams, parseLeague, planTable, seriesTeam, starterPlan, suggestGrade, trackerSteps
} from './domain/league.js'
import type { League } from './domain/league.js'
import { reviewCell } from './domain/openers.js'
import type { Right } from './domain/selection.js'
import { RIGHTS } from './domain/selection.js'
import { boardView } from './ui/board.js'
import type { PanelRoute } from './ui/drawer.js'
import { panelView } from './ui/drawer.js'
import { grade, h, itemId, setIcons } from './ui/html.js'
import { historyView, setupView } from './ui/ledger.js'
import { leagueView, opponentView } from './ui/league.js'
import { handoutView } from './ui/sheet.js'
import { trackerView } from './ui/tracker.js'
import type { TrackerState } from './ui/tracker.js'

type View = 'league' | 'opponent' | 'board' | 'tracker' | 'history' | 'setup' | 'sheet'
type DialogMode = 'cell' | 'files' | 'clear' | 'review'
const STORAGE_KEY = 'side-contract.plan.v1'
const VIEWS: View[] = ['league', 'opponent', 'board', 'tracker', 'history', 'setup', 'sheet']
// Safari on an iPhone can zoom in when a finger opens a box with small letters, and the page then stays zoomed. This stops it there. Two fingers still zoom.
if (/iPhone.+Version\//.test(navigator.userAgent)) document.querySelector<HTMLMetaElement>('meta[name="viewport"]')!.content += ', maximum-scale=1'
const main = document.querySelector<HTMLElement>('#main')!
const modal = document.querySelector<HTMLDialogElement>('#modal')!
const modalTitle = document.querySelector<HTMLElement>('#modal-title')!
const modalBody = document.querySelector<HTMLElement>('#modal-body')!
const status = document.querySelector<HTMLElement>('#status')!
const storage = document.querySelector<HTMLElement>('#storage-status')!

let league: League | null = null
try {
  const response = await fetch('./league.json', { cache: 'no-store' })
  if (response.ok) league = parseLeague(await response.json())
} catch {
  league = null
}
if (league) setIcons(league.champions.map(champion => champion.id))

let counted = false
function countUp(): void {
  if (counted) return
  counted = true
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const targets = [...main.querySelectorAll<HTMLElement>('[data-count]')]
  const start = performance.now()
  const tick = (now: number) => {
    const k = Math.min(1, (now - start) / 900)
    for (const el of targets) el.textContent = String(Math.round(Number(el.dataset.count) * (1 - (1 - k) ** 3)))
    if (k < 1) requestAnimationFrame(tick)
  }
  for (const el of targets) el.textContent = '0'
  requestAnimationFrame(tick)
}

interface PlanState {
  model: Contract
  baseline: Contract | null
  swapBefore: Contract | null
}

let localCopy: string | null = null
let storageAvailable = true
let storageNote = 'No local edits'
const undo: PlanState[] = []
const initial = readStorage()
let model = initial.model
let baseline = initial.baseline
let swapBefore = initial.swapBefore
let loaderTeam = model.home
let loaderOpponent = ''
let loaderUpTo = 2
let loaderAll = false
let loaderOpen = model.history.length === 0
let value: Assessment = assess(model)
let trackerState: TrackerState = { firstPick: value.draft.holder ?? 'home', chosen: [] }
let trackerNotice = ''
let opponentTeam = league
  ? panelTeams(league).some(row => row.team === model.away) ? model.away : panelTeams(league)[0]?.team ?? ''
  : model.away
let view: View = league && (model.provenance === 'league' || model.history.length === 0) ? 'league' : 'board'
let mode: DialogMode | null = null
let panel: PanelRoute | null = null
let editGame: number | null = null
let right: Right = suggestedRight(value)
let opener: HTMLElement | null = null
let statusTimer: number | undefined
let lastReviewed: Assessment | null = null

function suggestedRight(assessment: Assessment): Right {
  return assessment.draft.holder === 'away' ? 'blue' : (assessment.decision?.bestRights[0] ?? 'first')
}

function readStorage(): PlanState {
  const fresh = () => ({ model: league ? defaultContract(league) : practiceContract(), baseline: null, swapBefore: null })
  try {
    localCopy = localStorage.getItem(STORAGE_KEY)
  } catch {
    storageAvailable = false
    storageNote = 'Temporary plan · browser storage unavailable'
    return fresh()
  }
  if (!localCopy) return fresh()
  try {
    const saved = JSON.parse(localCopy)
    const model = parseContract(saved.model)
    let auxiliaryInvalid = false
    const optionalPlan = (entry: unknown) => {
      if (entry === undefined || entry === null) return null
      try {
        return parseContract(entry)
      } catch {
        auxiliaryInvalid = true
        return null
      }
    }
    const baseline = optionalPlan(saved.baseline)
    // Saves from before the practice undo snapshot used the comparison for both actions.
    const legacy = saved.swapBefore === undefined && model.provenance === 'practice' &&
      model.history[1]?.home[0] === SWAP_PICK && baseline?.history[1]?.home[0] === ORIGINAL_PICK
    const swapBefore = legacy ? baseline : optionalPlan(saved.swapBefore)
    storageNote = auxiliaryInvalid ? 'Plan restored. An invalid comparison or practice undo was skipped.' : 'Saved locally'
    return {
      model, baseline,
      swapBefore
    }
  } catch {
    storageNote = 'Local save could not be read · ' + (league ? 'League plan loaded' : 'Practice plan loaded')
    return fresh()
  }
}

function saveStorage(): boolean {
  let saved = false
  if (storageAvailable) {
    try {
      if (localStorage.getItem(STORAGE_KEY) !== localCopy) {
        storageNote = 'Local save changed in another tab · download this plan to keep it'
      } else {
        const next = JSON.stringify({ model, baseline, swapBefore })
        localStorage.setItem(STORAGE_KEY, next)
        localCopy = next
        storageNote = 'Saved locally'
        saved = true
      }
    } catch {
      storageNote = 'Temporary plan · storage could not save changes'
    }
  }
  storage.textContent = storageNote
  return saved
}

function announce(message: string, error = false, inline = false): void {
  const boardStatus = inline ? document.querySelector<HTMLElement>('#board-status') : null
  const target = mode && modal.open ? document.querySelector<HTMLElement>('#dialog-status')! : boardStatus ?? status
  if (boardStatus) status.textContent = ''
  target.textContent = message
  target.classList.toggle('error', error)
  if (target === status || target === boardStatus) {
    window.clearTimeout(statusTimer)
    statusTimer = window.setTimeout(() => { target.textContent = '' }, error ? 14000 : 6500)
  }
}

function announceEdit(notice: string, saved: boolean): void {
  announce(saved ? notice : storageNote, !saved, saved && view === 'board')
}

function rememberUndo(): void {
  undo.push({ model, baseline, swapBefore })
  if (undo.length > 30) undo.shift()
}

function refresh(focusId?: string): void {
  const active = document.activeElement
  const previousFocus = active instanceof HTMLElement && active.id && main.contains(active) ? active.id : ''
  const activeReplies = new Set(Array.from(main.querySelectorAll('.fold-panel.decisive'), panel => panel.id))
  const alreadyOnBoard = !!main.querySelector('.fold-board')
  const tableOpen = main.querySelector<HTMLDetailsElement>('.table-details')?.open
  value = assess(model)
  const practiceGame3 = model.provenance === 'practice' && value.series.nextGame === 3
  const changedPick = model.history[1]?.home[0]
  if (view === 'board') {
    main.innerHTML = boardView(model, value, right, practiceGame3 && changedPick === SWAP_PICK, practiceGame3,
      baseline !== null, swapBefore !== null)
    if (tableOpen) main.querySelector<HTMLDetailsElement>('.table-details')!.open = true
    if (alreadyOnBoard && value.decision && !mode) {
      for (const key of CELLS) {
        const node = document.getElementById('panel-' + key)!
        if (node.classList.contains('decisive') && !activeReplies.has(node.id)) node.classList.add('new-reply')
        if (lastReviewed && lastReviewed.cells[key].grade !== value.cells[key].grade) node.classList.add('regraded')
      }
    }
    if (value.decision && !mode) lastReviewed = value
  } else if (view === 'league') {
    main.innerHTML = league ? leagueView(league, model) : '<section class="workspace-panel"><h1 id="main-title">League data unavailable</h1></section>'
    countUp()
  } else if (view === 'opponent') {
    main.innerHTML = league ? opponentView(league, model, opponentTeam) :
      '<section class="workspace-panel"><h1 id="main-title">League data unavailable</h1></section>'
  } else if (view === 'tracker') {
    main.innerHTML = trackerView(model, value, trackerState, trackerNotice)
  } else if (view === 'history') {
    main.innerHTML = historyView(model, value, editGame, league, { team: loaderTeam, opponent: loaderOpponent, upTo: loaderUpTo, all: loaderAll }, loaderOpen)
  } else if (view === 'setup') {
    main.innerHTML = setupView(model)
  } else {
    main.innerHTML = handoutView({ model, value }, baseline ? { model: baseline, value: assess(baseline) } : null)
  }
  for (const tab of document.querySelectorAll<HTMLElement>('#nav [data-view]')) {
    if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page')
    else tab.removeAttribute('aria-current')
  }
  document.querySelector<HTMLButtonElement>('#undo')!.disabled = !undo.length
  storage.textContent = storageNote
  if (focusId || previousFocus) {
    const target = document.getElementById(focusId ?? previousFocus)
    if (target && !(target instanceof HTMLButtonElement && target.disabled)) {
      if (target.tagName.startsWith('H')) target.tabIndex = -1
      target.focus({ preventScroll: !focusId })
    }
  }
  if (mode) renderDialog()
}

function edit(change: (draft: Contract) => void, options: { snapshot?: boolean, notify?: string, captureSwap?: boolean } = {}): boolean {
  const draft = structuredClone(model)
  change(draft)
  const updated = parseContract(draft)
  invalidateEditedReviews(model, updated)
  const historyChanged = JSON.stringify(model.history) !== JSON.stringify(updated.history)
  if (historyChanged || !trackerState.chosen.length) {
    const updatedAssessment = assess(updated)
    trackerState = {
      firstPick: updatedAssessment.draft.holder ?? 'home',
      chosen: historyChanged ? [] : trackerState.chosen
    }
    trackerNotice = ''
  }
  if (options.snapshot !== false) rememberUndo()
  if (options.captureSwap) {
    baseline = model
    swapBefore = model
  }
  model = updated
  const saved = saveStorage()
  refresh()
  announceEdit(options.notify ?? 'Changes saved.', saved)
  return saved
}

function replace(next: Contract, notice: string, nextView: View = 'board'): void {
  rememberUndo()
  closeDialog()
  model = next
  loaderTeam = next.home
  loaderOpen = next.history.length === 0
  baseline = null
  swapBefore = null
  value = assess(model)
  right = suggestedRight(value)
  trackerState = { firstPick: value.draft.holder ?? 'home', chosen: [] }
  trackerNotice = ''
  opponentTeam = league
    ? panelTeams(league).some(row => row.team === model.away) ? model.away : panelTeams(league)[0]?.team ?? ''
    : model.away
  view = nextView
  editGame = null
  const saved = saveStorage()
  refresh('main-title')
  scrollTo(0, 0)
  announceEdit(notice, saved)
}

function restoreUndo(): void {
  const previous = undo.pop()
  if (!previous) return
  model = previous.model
  baseline = previous.baseline
  swapBefore = previous.swapBefore
  const restored = assess(model)
  right = suggestedRight(restored)
  trackerState = { firstPick: restored.draft.holder ?? 'home', chosen: [] }
  trackerNotice = ''
  editGame = null
  const saved = saveStorage()
  refresh('main-title')
  announceEdit('Previous plan restored.', saved)
}

function undoSwap(): void {
  if (model.provenance !== 'practice' || model.history[1]?.home[0] !== SWAP_PICK ||
    swapBefore?.history[1]?.home[0] !== ORIGINAL_PICK) return
  const conflict = practicePickConflict(model, ORIGINAL_PICK)
  if (conflict) {
    announce('Cannot undo the swap. ' + conflict + ' Resolve the conflict and try again. Your edits are unchanged.', true, true)
    return
  }
  // Reload drops the Undo stack. Keep later edits and reuse only reviews still valid for the restored ledger.
  const restored = structuredClone(model)
  restored.history[1].home[0] = ORIGINAL_PICK
  for (const draft of restored.drafts) {
    if (draft.game <= 2) continue
    const before = swapBefore.drafts.find(row => row.game === draft.game)
    for (const key of CELLS) draft.cells[key].review = before?.cells[key].review ?? null
  }
  invalidateEditedReviews(swapBefore, restored)
  rememberUndo()
  if (baseline && JSON.stringify(baseline) === JSON.stringify(swapBefore)) baseline = null
  swapBefore = null
  model = restored
  right = suggestedRight(assess(model))
  trackerState = { firstPick: assess(model).draft.holder ?? 'home', chosen: [] }
  trackerNotice = ''
  const saved = saveStorage()
  refresh('main-title')
  announceEdit('Game 2 pick restored. Later edits kept.', saved)
}

function show(viewName: View): void {
  view = viewName
  editGame = null
  refresh('main-title')
  scrollTo(0, 0)
}

function renderDialog(): void {
  const label = document.querySelector<HTMLElement>('#modal-kicker')!
  const hint = document.querySelector<HTMLElement>('#dialog-status')!
  hint.textContent = ''
  const previousId = modal.contains(document.activeElement) ? document.activeElement?.id : ''
  if (mode === 'cell' && panel) {
    const reply = panelView(model, value, panel)
    label.textContent = (model.home || 'Our team') + ' · Game ' + value.series.nextGame
    modalTitle.textContent = reply.title
    modalBody.innerHTML = reply.content
  } else if (mode === 'files') {
    label.textContent = 'Local files'
    modalTitle.textContent = 'Manage your plan'
    modalBody.innerHTML = '<p>A plan file holds the games played, the champion roles, the coach grades and the reviews.</p>' +
      '<div class="file-actions"><button class="accent" data-action="save-plan">Save plan JSON</button>' +
      '<label>Open a plan JSON file<input id="plan-upload" type="file" accept=".json,application/json"></label>' +
      '<button class="outline" data-action="open-loader">Load a real series</button>' +
      '<button class="outline" data-action="load-practice">Load Game 3 practice</button>' +
      '<button class="outline" data-action="create-blank">Start a blank plan</button>' +
      '<button class="outline danger" data-action="clear-plan">Clear local draft</button></div>'
  } else if (mode === 'clear') {
    label.textContent = 'Local files'
    modalTitle.textContent = 'Clear the local draft?'
    modalBody.innerHTML = '<p>This removes the current plan and comparison from the local save. Undo is available until you close this page.</p>' +
      '<div class="editor-actions"><button class="accent" data-action="confirm-clear">Clear draft</button>' +
      '<button class="outline" data-action="close-dialog">Cancel</button></div>'
  } else if (mode === 'review') {
    label.textContent = 'Coach review'
    modalTitle.textContent = 'Review all four panels'
    modalBody.innerHTML = '<p>These are the projections of the four cases. Each shows the grade of its best opening card. Open a panel to check its bans and cards.</p>' +
      '<ul class="review-summary">' + CELLS.map(key =>
        '<li><strong>' + CELL_LABEL[key] + '</strong><span>' + value.cells[key].scenarios.map(row =>
          h(row.scenario.name) + ' · ' + grade(row.grade) + '/9').join(' / ') + '</span></li>').join('') +
      '</ul><form data-form="review-all"><label class="checkbox"><input name="confirmed" type="checkbox" required>' +
      'I reviewed these projections against the games played so far.</label><button type="submit" class="accent">Confirm all four panels</button></form>'
  }
  modalBody.querySelectorAll('button[data-action]').forEach((button, index) => {
    button.id = 'dialog-action-' + index
  })
  if (previousId) document.getElementById(previousId)?.focus()
}

function openDialog(next: DialogMode, trigger: HTMLElement): void {
  if (!modal.open) opener = trigger
  mode = next
  renderDialog()
  if (!modal.open) modal.showModal()
  for (const part of [modal, ...modal.querySelectorAll('*')]) if (part.scrollTop) part.scrollTop = 0
  modalTitle.focus()
}

function closeDialog(): void {
  const finishCell = mode === 'cell' && value.decision && lastReviewed !== value
  mode = null
  panel = null
  if (modal.open) modal.close()
  if (finishCell) refresh()
  if (opener) {
    const target = opener.isConnected ? opener : document.getElementById(opener.id)
    const fallback = opener.dataset.cell ? document.getElementById('panel-' + opener.dataset.cell) : null
    if (target) target.focus()
    else fallback?.focus()
  }
  opener = null
}

function download(name: string, type: string, contents: string): void {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function savePlan(): void {
  const body = JSON.stringify(model)
  if (new Blob([body]).size > MAX_IMPORT_BYTES) throw new Error('This plan exceeds the file limit. Shorten card text and try again.')
  download('side-contract-game-' + Math.min(model.bestOf, value.series.nextGame) + '.json', 'application/json', body)
  announce('Plan file exported.')
}

async function saveHandout(): Promise<void> {
  const response = await fetch(new URL('./sheet.css', import.meta.url))
  if (!response.ok) throw new Error('Unable to load the print stylesheet.')
  const css = await response.text()
  const paper = document.querySelector('#print-body')
  if (!paper) throw new Error('Open the decision sheet before exporting it.')
  download('side-contract-handout.html', 'text/html', '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Side Contract handout</title><style>' +
    css + '</style><body class="standalone-sheet">' + paper.outerHTML + '</body></html>')
  announce('Printable handout downloaded.')
}

function changeActiveEditor(editing: 'scenario' | 'card' | null, id = ''): void {
  if (!panel) return
  panel.edit = editing
  panel.id = id
  renderDialog()
  if (editing === 'card') updateGradeHint()
  const field = editing ? modalBody.querySelector<HTMLElement>('input[name="name"]') : null
  const target = field ?? modalTitle
  target.focus()
}

function updateGradeHint(): void {
  const hint = modalBody.querySelector<HTMLElement>('#grade-hint')
  const details = modalBody.querySelector<HTMLDetailsElement>('#grade-why')
  const inputs = modalBody.querySelector<HTMLElement>('#grade-inputs')
  if (!hint || !details || !inputs) return
  hint.replaceChildren()
  inputs.replaceChildren()
  details.hidden = true
  if (!panel || !league || !planTable(league, model.home) || !planTable(league, model.away)) return
  const champions = Array.from(modalBody.querySelectorAll<HTMLSelectElement>('form[data-form="card"] select[name^="pick-"]'))
    .map(select => select.value).filter(Boolean)
  if (!champions.length) return
  const used = new Set(value.series.used.keys())
  const cell = panel.cell
  const suggestions = champions.map(champion => ({
    champion,
    suggestion: suggestGrade(league, { us: model.home, them: model.away, champion, cell, used })
  }))
  const suggested = Math.min(...suggestions.map(row => row.suggestion.grade))
  hint.append('The data suggests ' + suggested + ' of 9. ')
  const use = document.createElement('button')
  use.className = 'text-button'
  use.type = 'button'
  use.dataset.action = 'use-suggestion'
  use.dataset.grade = String(suggested)
  use.textContent = 'Use ' + suggested
  hint.append(use)
  const start = document.createElement('li')
  start.textContent = 'Every champion starts at 5. Each fact adds or removes points.' + (suggestions.length > 1 ? ' The lower champion gives the grade.' : '')
  inputs.append(start)
  for (const { champion, suggestion } of suggestions) {
    for (const input of suggestion.inputs) {
      const item = document.createElement('li')
      item.textContent = (suggestions.length > 1 ? championName(model, champion) + ' · ' : '') + input.label + ': ' + input.value + (input.limit ? ', ' + input.limit : '') +
        ' · ' + (input.points > 0 ? '+' : '') + input.points
      inputs.append(item)
    }
  }
  details.hidden = false
}

function takeAction(button: HTMLElement): void {
  const { action, team, game, cell, id, index } = button.dataset
  switch (action) {
    case 'view':
      if (VIEWS.includes(button.dataset.view as View)) show(button.dataset.view as View)
      break
    case 'holder':
      if (!value.series.clinch) {
        const holder = team as Team
        right = holder === 'away' ? 'blue' : (value.decision?.bestRights[0] ?? 'first')
        edit(draft => { editableDraft(draft).holder = holder }, { notify: model[holder] + ' now has First Selection.' })
      }
      break
    case 'right':
      if (RIGHTS.includes(button.dataset.right as Right)) {
        right = button.dataset.right as Right
        refresh()
      }
      break
    case 'use-suggestion': {
      const input = modalBody.querySelector<HTMLInputElement>('form[data-form="card"] input[name="grade"]')
      const suggested = Number(button.dataset.grade)
      if (input && Number.isInteger(suggested) && suggested >= 1 && suggested <= 9) input.value = String(suggested)
      break
    }
    case 'clear-tracker':
      trackerState.chosen = []
      trackerNotice = ''
      refresh('tracker-step-select-0')
      break
    case 'undo-tracker':
      trackerState.chosen.pop()
      trackerNotice = ''
      refresh('tracker-step-select-' + trackerState.chosen.length)
      break
    case 'panel':
      if (value.series.clinch || !CELLS.includes(cell as CellKey)) return
      panel = {
        cell: cell as CellKey, edit: null, id: '',
        scenario: value.cells[cell as CellKey].weakest[0]?.scenario.id ?? ''
      }
      openDialog('cell', button)
      break
    case 'scenario':
      if (panel && id) {
        panel.scenario = id
        renderDialog()
      }
      break
    case 'edit-scenario':
      changeActiveEditor('scenario', id)
      break
    case 'edit-card':
      changeActiveEditor('card', id)
      break
    case 'cancel-editor':
      changeActiveEditor(null)
      break
    case 'delete-scenario':
      if (panel) {
        const key = panel.cell
        panel.edit = null
        panel.scenario = ''
        edit(draft => {
          const plan = editableDraft(draft).cells[key]
          plan.scenarios = plan.scenarios.filter(row => row.id !== id)
        }, { notify: 'Projection removed. Undo is available from the toolbar.' })
        modalTitle.focus()
      }
      break
    case 'delete-card':
      if (panel) {
        const key = panel.cell
        panel.edit = null
        edit(draft => {
          const plan = editableDraft(draft).cells[key]
          plan.cards = plan.cards.filter(row => row.id !== id)
        }, { notify: 'Response card removed. Undo is available from the toolbar.' })
        modalTitle.focus()
      }
      break
    case 'review-all':
      openDialog('review', button)
      break
    case 'swap':
      if (canSwapPracticePick(model, value.series)) {
        edit(draft => { draft.history[1].home[0] = SWAP_PICK }, {
          captureSwap: true,
          notify: 'Game 2 pick changed. Review the projections to calculate the revised choice.'
        })
        document.getElementById('review-all')?.focus()
      }
      break
    case 'keep-baseline':
    case 'clear-baseline':
      rememberUndo()
      baseline = action === 'keep-baseline' ? structuredClone(model) : null
      announceEdit(action === 'keep-baseline' ? 'Comparison captured.' : 'Comparison cleared.', saveStorage())
      refresh()
      break
    case 'undo-swap':
      undoSwap()
      break
    case 'undo':
      restoreUndo()
      break
    case 'practice-game':
      replace(practiceContract(Number(game)), 'Practice ledger loaded.', 'history')
      break
    case 'add-game':
      editGame = value.series.nextGame
      refresh()
      main.querySelector<HTMLInputElement>('form[data-form="game"] select')?.focus()
      break
    case 'edit-game':
      editGame = Number(game)
      refresh()
      main.querySelector<HTMLInputElement>('form[data-form="game"] select')?.focus()
      break
    case 'close-game':
      editGame = null
      refresh('main-title')
      break
    case 'remove-game':
      edit(draft => { draft.history.pop() }, { notify: 'Last game removed. Review the new opening context.' })
      refresh('main-title')
      break
    case 'print':
      window.print()
      break
    case 'save-handout':
      void saveHandout().catch(error => announce(String(error instanceof Error ? error.message : error), true))
      break
    case 'save-plan':
      savePlan()
      break
    case 'files':
      openDialog('files', button)
      break
    case 'open-loader':
      closeDialog()
      loaderOpen = true
      show('history')
      break
    case 'clear-plan':
      openDialog('clear', button)
      break
    case 'confirm-clear':
      replace(blankContract(), 'Local draft and comparison cleared.', 'setup')
      break
    case 'see-answer':
      closeDialog()
      right = suggestedRight(value)
      refresh('decision-title')
      break
    case 'close-dialog':
      closeDialog()
      break
    case 'load-practice':
      replace(practiceContract(), 'Game 3 practice loaded.')
      break
    case 'loader-all':
      loaderAll = true
      refresh('first-more-series')
      break
    case 'load-series':
      if (!league) break
      {
        if (button.dataset.team) loaderTeam = button.dataset.team
        const selectedUpTo = Number(button.dataset.upTo)
        if (Number.isFinite(selectedUpTo)) loaderUpTo = Math.min(4, Math.max(0, Math.floor(selectedUpTo)))
        const seriesIndex = Number(index)
        const series = league.series[seriesIndex]
        if (!series) throw new Error('That series is no longer available.')
        loaderTeam = seriesTeam(league, seriesIndex, loaderTeam, model.home)
        const upTo = Math.min(4, Math.max(0, Math.floor(loaderUpTo)), Math.max(0, series.g.length - 1))
        replace(starterPlan(league, contractFromSeries(league, seriesIndex, loaderTeam, upTo), seriesIndex),
          'Series loaded. Review the openings and confirm them.')
      }
      break
    case 'create-blank':
      replace(blankContract(), 'Blank plan ready. Enter your event and champion pool.', 'setup')
      break
  }
}

function saveRoster(roster: Contract['roster'], notice: string): void {
  const settings = document.querySelector<HTMLFormElement>('form[data-form="setup"]')
  const pending = settings ? new FormData(settings) : null
  edit(draft => { draft.roster = roster }, { notify: notice })
  if (!pending) return
  for (const field of document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('form[data-form="setup"] [name]')) {
    if (field instanceof HTMLInputElement && field.type === 'checkbox') field.checked = pending.has(field.name)
    else field.value = String(pending.get(field.name) ?? '')
  }
}

function submit(form: HTMLFormElement): void {
  const data = new FormData(form)
  const read = (key: string) => String(data.get(key) ?? '').trim()
  const values = (key: string, length: number) => Array.from({ length }, (_, index) => read(key + '-' + index))
  switch (form.dataset.form) {
    case 'setup': {
      const pending = document.querySelector<HTMLTextAreaElement>('#roster-text')?.value
      edit(draft => {
        draft.title = read('title')
        draft.home = read('home')
        draft.away = read('away')
        draft.bestOf = read('best-of') === '3' ? 3 : 5
        draft.format = read('format') === RULES ? RULES : 'sandbox'
        draft.patch = read('patch')
        draft.formatSource = read('rules-source')
        draft.rulesConfirmed = data.has('verified')
      }, { notify: data.has('verified') ? 'Event settings saved.' : 'Event settings saved. The rules are not marked as verified, so the plan is not ready to hand out.' })
      const roster = document.querySelector<HTMLTextAreaElement>('#roster-text')
      if (roster && pending !== undefined) roster.value = pending
      break
    }
    case 'roster':
      saveRoster(parseRoster(read('roster')), 'Pool saved. Recheck the ledger and opening projections.')
      break
    case 'game': {
      const game = Number(form.dataset.game)
      editGame = null
      edit(draft => {
        draft.history[game - 1] = {
          game,
          winner: (read('winner') || null) as Team | null,
          home: values('home', 5), away: values('away', 5), bans: values('ban', 10).filter(Boolean)
        }
      }, { notify: 'Game saved. Any conflicts are listed in the ledger.' })
      document.getElementById('record-game-' + game)?.focus()
      break
    }
    case 'tracker-record': {
      const chosen = trackerState.chosen.slice(0, 20)
      const steps = trackerSteps(model, trackerState.firstPick, chosen, new Set(value.series.used.keys()))
      if (chosen.length !== 20 || steps.some(step => !step.legal)) throw new Error('Complete a legal draft before recording it.')
      const home = steps.filter(step => step.kind === 'pick' && step.team === 'home').map(step => step.champion).filter((champion): champion is string => !!champion)
      const away = steps.filter(step => step.kind === 'pick' && step.team === 'away').map(step => step.champion).filter((champion): champion is string => !!champion)
      const bans = steps.filter(step => step.kind === 'ban').map(step => step.champion).filter((champion): champion is string => !!champion)
      if (home.length !== 5 || away.length !== 5 || bans.length !== 10) throw new Error('The draft must contain five picks per team and ten bans.')
      const game = value.series.nextGame
      view = 'history'
      edit(draft => {
        draft.history.push({ game, winner: read('winner') as Team, home, away, bans })
      }, { notify: 'Game recorded. Check the ledger for any errors.' })
      editGame = null
      break
    }
    case 'scenario':
      if (panel) {
        const key = panel.cell
        const saved = edit(draft => {
          const plan = editableDraft(draft).cells[key]
          const row: Scenario = {
            id: form.dataset.id || itemId('projection', plan.scenarios.map(row => row.id)),
            name: read('name'), bans: values('ban', 6), opponentOpener: read('opener')
          }
          const index = plan.scenarios.findIndex(scenario => scenario.id === row.id)
          if (index === -1) plan.scenarios.push(row)
          else plan.scenarios[index] = row
          if (panel) panel.scenario = row.id
        }, { notify: 'Projection saved. Confirm the panel after any corrections.' })
        changeActiveEditor(null)
        announceEdit('Projection saved. Confirm the panel after any corrections.', saved)
      }
      break
    case 'card':
      if (panel) {
        const key = panel.cell
        const saved = edit(draft => {
          const plan = editableDraft(draft).cells[key]
          const card: Card = {
            id: form.dataset.id || itemId('response', plan.cards.map(row => row.id)),
            name: read('name'), rationale: read('rationale'), grade: Number(read('grade')),
            picks: Array.from({ length: key.endsWith('first') ? 1 : 2 }, (_, index) => ({
              champion: read('pick-' + index), role: read('role-' + index) as Role
            }))
          }
          const index = plan.cards.findIndex(row => row.id === card.id)
          if (index === -1) plan.cards.push(card)
          else plan.cards[index] = card
        }, { notify: 'Card saved. Confirm the panel after any corrections.' })
        changeActiveEditor(null)
        announceEdit('Card saved. Confirm the panel after any corrections.', saved)
      }
      break
    case 'review-panel':
      if (panel) {
        const key = panel.cell
        edit(draft => { editableDraft(draft).cells[key].review = reviewCell(value.cells[key], data.getAll('gap').map(String)) },
          { snapshot: false, notify: 'Panel reviewed.' })
        const next = modalBody.querySelector<HTMLElement>('.review-panel [data-action="panel"], .review-panel [data-action="see-answer"]') ?? modalTitle
        next.focus()
      }
      break
    case 'review-all': {
      if (!data.has('confirmed')) return
      const saved = edit(draft => {
        const current = editableDraft(draft)
        for (const key of CELLS) current.cells[key].review = reviewCell(value.cells[key], [])
      }, { snapshot: false, notify: 'All four panels reviewed.' })
      closeDialog()
      right = suggestedRight(value)
      refresh('decision-title')
      announceEdit('All four panels reviewed.', saved)
      break
    }
  }
}

// Safari gives no focus to a button that a mouse or a finger presses. The part that gets the focus next then shows a frame, as if a key
// had moved there. So after such a press the frames wait for the next key.
for (const sign of ['pointerdown', 'keydown']) {
  addEventListener(sign, () => document.documentElement.toggleAttribute('data-hand', sign === 'pointerdown'), true)
}

document.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return
  const button = event.target.closest<HTMLElement>('button[data-action]')
  if (!button) return
  try {
    takeAction(button)
  } catch (error) {
    announce(error instanceof Error ? error.message : 'The action failed.', true)
  }
})

document.addEventListener('submit', event => {
  const form = event.target
  if (!(form instanceof HTMLFormElement) || !form.dataset.form) return
  event.preventDefault()
  try {
    submit(form)
  } catch (error) {
    announce(error instanceof Error ? error.message : 'The changes could not be saved.', true)
  }
})

document.addEventListener('change', event => {
  const input = event.target
  if (input instanceof HTMLElement) {
    const form = input.closest<HTMLFormElement>('form[data-form="series-loader"]')
    if (form) {
      const data = new FormData(form)
      const team = String(data.get('team') ?? '')
      const opponent = String(data.get('opponent') ?? '')
      if (team !== loaderTeam || opponent !== loaderOpponent) loaderAll = false
      loaderTeam = team
      loaderOpponent = opponent
      const upTo = Number(data.get('upTo'))
      loaderUpTo = Number.isFinite(upTo) ? Math.min(4, Math.max(0, Math.floor(upTo))) : 2
      loaderOpen = true
      refresh(input.id)
      return
    }
    if (input instanceof HTMLSelectElement && input.hasAttribute('data-opponent-select')) {
      opponentTeam = input.value
      refresh(input.id)
      return
    }
    if (input instanceof HTMLInputElement && input.name === 'first-pick' &&
      (input.value === 'home' || input.value === 'away')) {
      trackerState.firstPick = input.value
      trackerNotice = ''
      refresh(input.id)
      return
    }
    if (input instanceof HTMLSelectElement && input.hasAttribute('data-tracker-step')) {
      const position = Number(input.dataset.trackerStep)
      const selectedChampion = input.value
      if (!Number.isInteger(position) || position !== trackerState.chosen.length || !selectedChampion) return
      const chosen = [...trackerState.chosen, selectedChampion]
      const step = trackerSteps(model, trackerState.firstPick, chosen, new Set(value.series.used.keys()))[position]
      if (!step?.legal) {
        trackerNotice = step?.reason ?? 'That champion is not available.'
        refresh('tracker-step-select-' + position)
        return
      }
      trackerState.chosen = chosen
      trackerNotice = ''
      refresh(chosen.length === 20 ? 'tracker-winner' : 'tracker-step-select-' + chosen.length)
      return
    }
    if (input instanceof HTMLSelectElement && input.name.startsWith('pick-') && input.closest('form[data-form="card"]')) {
      updateGradeHint()
      return
    }
  }
  if (!(input instanceof HTMLInputElement) || !['plan-upload', 'roster-upload'].includes(input.id) || !input.files?.length) return
  const file = input.files[0]
  input.value = ''
  if (file.size > MAX_IMPORT_BYTES) {
    announce('Import files must be at most 1,000,000 bytes.', true)
    return
  }
  void file.text().then(data => {
    if (input.id === 'plan-upload') {
      replace(parseContract(JSON.parse(data)), 'Local plan restored from file.')
    } else {
      saveRoster(parseRoster(data), 'Roster imported and saved.')
    }
  }).catch(error => announce(error instanceof Error ? error.message : 'Import failed.', true))
})

document.addEventListener('toggle', event => {
  const details = event.target
  if (details instanceof HTMLDetailsElement && details.id === 'loader') loaderOpen = details.open
}, true)

modal.addEventListener('cancel', event => {
  event.preventDefault()
  closeDialog()
})

window.addEventListener('storage', event => {
  if (event.key === STORAGE_KEY && event.newValue !== localCopy) {
    storageNote = 'Local save changed in another tab · download this plan to keep it'
    storage.textContent = storageNote
  }
})

refresh()
document.querySelector<HTMLElement>('.topbar')!.inert = false
if ('serviceWorker' in navigator && /^https?:$/u.test(location.protocol)) {
  const shellLabel = document.getElementById('offline-status')!
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    shellLabel.textContent = 'Offline-ready'
  }).catch(() => {
    shellLabel.textContent = 'Local server mode'
  })
}
