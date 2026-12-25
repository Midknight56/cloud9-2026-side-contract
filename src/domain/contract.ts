import type { CellKey, Contract, GamePlan } from './model.js'
import { CELLS, RULES, emptyGamePlan } from './model.js'
import type { CellResult } from './openers.js'
import { evaluateCell } from './openers.js'
import { replaySeries } from './series.js'
import type { Decision, GradeBoard } from './selection.js'
import { decide } from './selection.js'

export interface Assessment {
  series: ReturnType<typeof replaySeries>
  draft: GamePlan
  cells: Record<CellKey, CellResult>
  decision: Decision | null
  rulesReady: boolean
  rulesIssue: string
  retained: { total: number, lost: { id: string, game: number }[] }
}

export function currentDraft(model: Contract, game = model.history.length + 1): GamePlan {
  return model.drafts.find(draft => draft.game === game) ?? emptyGamePlan(game)
}

export function assess(model: Contract): Assessment {
  const series = replaySeries(model)
  const draft = currentDraft(model, series.nextGame)
  const cells = Object.fromEntries(CELLS.map(key => [key, evaluateCell(model, series, key, draft.cells[key])])) as Record<CellKey, CellResult>
  const results = CELLS.map(key => cells[key].grade)
  const ready = !!draft.holder && !series.clinch && !series.errors.length && results.every(grade => grade !== null)
  const board = Object.fromEntries(CELLS.map(key => [key, cells[key].grade])) as GradeBoard
  const rulesIssue = model.format !== RULES
    ? 'This format has other rules. The board shows the 2026 rules as an example only.'
    : !model.rulesConfirmed || !model.patch.trim() || !model.formatSource.trim()
      ? 'Confirm the event format, patch, disabled champions and pick/ban order in Setup.'
      : ''
  const original = currentDraft(model, 1)
  const initialPicks = new Set(CELLS.flatMap(key => original.cells[key].cards.flatMap(card => card.picks.map(pick => pick.champion))).filter(Boolean))
  const lost = [...initialPicks].flatMap(id => {
    const game = series.used.get(id)
    return game ? [{ id, game }] : []
  })
  return {
    series, draft, cells, decision: ready ? decide(board) : null, rulesReady: !rulesIssue, rulesIssue,
    retained: { total: initialPicks.size, lost }
  }
}

export function editableDraft(model: Contract): GamePlan {
  const game = model.history.length + 1
  if (game > model.bestOf) throw new Error('The series has run out of games.')
  const draft = currentDraft(model, game)
  if (!model.drafts.includes(draft)) model.drafts.push(draft)
  return draft
}

export function invalidateEditedReviews(previous: Contract, next: Contract): void {
  const eventFields = (model: Contract) => [
    model.title, model.home, model.away, model.bestOf, model.format, model.patch,
    model.formatSource, model.rulesConfirmed, model.roster
  ]
  const eventChanged = JSON.stringify(eventFields(previous)) !== JSON.stringify(eventFields(next))
  for (const draft of next.drafts) {
    const prior = previous.drafts.find(row => row.game === draft.game)
    const preceding = (model: Contract) => JSON.stringify(model.history.slice(0, draft.game - 1))
    const ledgerChanged = preceding(previous) !== preceding(next)
    // The previous loser holds First Selection, so a changed result moves the right with it.
    const lastWinner = (model: Contract) => model.history[draft.game - 2]?.winner
    const winner = lastWinner(next)
    if (lastWinner(previous) !== winner && draft.holder === prior?.holder) draft.holder = winner === 'home' ? 'away' : winner === 'away' ? 'home' : null
    for (const key of CELLS) {
      const cell = draft.cells[key]
      const before = prior?.cells[key]
      const preparation = (plan: typeof cell | undefined) => JSON.stringify([plan?.scenarios, plan?.cards])
      if (eventChanged || ledgerChanged || preparation(before) !== preparation(cell)) cell.review = null
    }
  }
}
