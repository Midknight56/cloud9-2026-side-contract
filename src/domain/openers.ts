import type { Card, CellKey, CellPlan, Contract, Role, Scenario, Team } from './model.js'
import { ROLES, championName, nameKey } from './model.js'
import type { SeriesState } from './series.js'
import { availabilityReason } from './series.js'

export interface CardResult {
  card: Card
  reasons: string[]
  ready: boolean
}

export interface ScenarioResult {
  scenario: Scenario
  issues: string[]
  cards: CardResult[]
  best: CardResult[]
  grade: number | null
  gapSuggestion: string
}

export interface CellResult {
  key: CellKey
  scenarios: ScenarioResult[]
  grade: number | null
  weakest: ScenarioResult[]
  issues: string[]
  gaps: ScenarioResult[]
  stamp: string
  reviewed: boolean
  canReview: boolean
}

/** The team with first pick bans first, then the teams take turns. */
export function banTeam(key: CellKey, turn: number): Team {
  return (turn % 2 === 0) === key.endsWith('first') ? 'home' : 'away'
}

// A floor card is useful shorthand only when it remains legal under all projections.
export function replyScenarios(cell: CellResult): ScenarioResult[] {
  const conditional = cell.weakest.some(row => row.best.some(({ card }) =>
    cell.scenarios.some(other => !other.cards.some(candidate =>
      candidate.card.id === card.id && candidate.ready))))
  return conditional ? cell.scenarios : cell.weakest
}

function cardIssues(model: Contract, key: CellKey, card: Card): string[] {
  const issues: string[] = []
  if (!card.name.trim()) issues.push('Name the response card.')
  if (!card.rationale.trim()) issues.push('Give the response card a rationale.')
  if (!Number.isInteger(card.grade) || card.grade < 1 || card.grade > 9) issues.push('Use an integer grade from 1 to 9.')
  const count = key.endsWith('first') ? 1 : 2
  if (card.picks.length !== count || card.picks.some(pick => !pick.champion)) {
    issues.push('Choose ' + count + (count === 1 ? ' champion.' : ' champions.'))
  }
  if (new Set(card.picks.map(pick => pick.champion)).size !== card.picks.length) issues.push('Each champion in a card must be distinct.')
  if (new Set(card.picks.map(pick => pick.role)).size !== card.picks.length) issues.push('Each pick in the same card needs a distinct role.')
  for (const pick of card.picks) {
    const champion = model.roster.find(row => row.id === pick.champion)
    if (champion && !champion.roles.includes(pick.role)) {
      issues.push(champion.name + ' is not annotated for ' + pick.role + '.')
    }
  }
  return issues
}

function scenarioIssues(model: Contract, series: SeriesState, key: CellKey, scenario: Scenario): string[] {
  const issues: string[] = []
  if (!scenario.name.trim()) issues.push('Name the scenario.')
  if (scenario.bans.length !== 6 || scenario.bans.some(ban => !ban)) {
    issues.push('Fill all six projected first-phase bans.')
  }
  if (new Set(scenario.bans.filter(Boolean)).size !== scenario.bans.filter(Boolean).length) {
    issues.push('Projected bans must be distinct.')
  }
  scenario.bans.forEach((ban, index) => {
    if (!ban) return
    const reason = availabilityReason(model, series.used, ban)
    if (reason) issues.push('Projected ban ' + (index + 1) + ', ' + championName(model, ban) + ': ' + reason + '.')
  })
  if (key.endsWith('second')) {
    const opener = scenario.opponentOpener
    if (!opener) issues.push('Set the projected opponent opener.')
    if (opener) {
      const reason = availabilityReason(model, series.used, opener)
      if (reason) issues.push(championName(model, opener) + ' (opponent opener): ' + reason + '.')
      if (scenario.bans.includes(opener)) issues.push('The projected opener is already banned.')
    }
  } else if (scenario.opponentOpener) {
    issues.push('Clear the opponent opener. Your team picks first.')
  }
  return issues
}

function judgeCard(model: Contract, series: SeriesState, key: CellKey, scenario: Scenario, card: Card, issues: string[]): CardResult {
  const reasons = [...issues]
  for (const pick of card.picks) {
    if (!pick.champion) continue
    const banIndex = scenario.bans.indexOf(pick.champion)
    const prevention = availabilityReason(model, series.used, pick.champion)
      || (banIndex !== -1 ? 'Projected ban ' + (banIndex + 1) + ' by ' + (model[banTeam(key, banIndex)] || 'a team with no name') : '')
      || (scenario.opponentOpener === pick.champion ? 'Projected opponent opener' : '')
    if (prevention) reasons.push(championName(model, pick.champion) + ': ' + prevention + '.')
  }
  return { card, reasons, ready: reasons.length === 0 }
}

function gapSuggestion(model: Contract, series: SeriesState, key: CellKey, scenario: Scenario): string {
  const eligible = new Set(series.eligible)
  const choices = model.roster.filter(row => eligible.has(row.id) && row.id !== scenario.opponentOpener && !scenario.bans.includes(row.id))
  if (key.endsWith('first')) {
    const first = choices[0]
    return first ? first.name + ' · ' + first.roles[0] : ''
  }
  for (const first of choices) {
    for (const second of choices) {
      if (first.id === second.id) continue
      const pair = first.roles.flatMap(firstRole => second.roles.map(secondRole => [firstRole, secondRole] as [Role, Role]))
        .find(([firstRole, secondRole]) => firstRole !== secondRole)
      if (pair) return first.name + ' · ' + pair[0] + ' + ' + second.name + ' · ' + pair[1]
    }
  }
  return ''
}

function reviewStamp(model: Contract, key: CellKey, plan: CellPlan): string {
  // Format changes, roster edits and prior results invalidate projections across all four cells.
  const payload = JSON.stringify([
    model.title, model.home, model.away, model.patch, model.formatSource, model.bestOf, model.format, model.rulesConfirmed,
    model.roster.map(row => [row.id, row.name, row.roles, row.disabled]),
    model.history.map(row => [row.game, row.winner, row.home, row.away, row.bans]),
    key,
    plan.scenarios.map(row => [row.id, row.name, row.bans, row.opponentOpener]),
    plan.cards.map(row => [row.id, row.name, row.grade, row.rationale, row.picks.map(pick => [pick.champion, pick.role])])
  ])
  let signature = 0xcbf29ce484222325n
  for (let index = 0; index < payload.length; index++) {
    signature ^= BigInt(payload.charCodeAt(index))
    signature = BigInt.asUintN(64, signature * 0x100000001b3n)
  }
  return 'v1-' + signature.toString(16)
}

export function evaluateCell(model: Contract, series: SeriesState, key: CellKey, plan: CellPlan): CellResult {
  const stamp = reviewStamp(model, key, plan)
  const structural = plan.cards.map(card => cardIssues(model, key, card))
  const issues = plan.cards.flatMap((card, index) => structural[index].map(issue => (card.name || 'Response card') + ': ' + issue))
  if (!plan.scenarios.length) issues.push('Add at least one projected scenario.')
  const labels = plan.scenarios.map(row => nameKey(row.name))
  const scenarios = plan.scenarios.map(scenario => {
    const issues = scenarioIssues(model, series, key, scenario)
    const name = nameKey(scenario.name)
    if (name && labels.indexOf(name) !== labels.lastIndexOf(name)) {
      issues.push('Give each projection in this panel a distinct scenario name.')
    }
    const cards = plan.cards.map((card, index) => judgeCard(model, series, key, scenario, card, structural[index]))
    const legal = cards.filter(result => result.ready)
    const grade = issues.length ? null : Math.max(0, ...legal.map(result => result.card.grade))
    return {
      scenario,
      issues,
      cards,
      grade,
      best: grade ? legal.filter(result => result.card.grade === grade) : [],
      gapSuggestion: grade === 0 ? gapSuggestion(model, series, key, scenario) : ''
    }
  })
  const gaps = scenarios.filter(scenario => scenario.grade === 0)
  const canReview = !series.errors.length && !series.clinch && !issues.length && scenarios.every(scenario => scenario.grade !== null)
  const reviewed = canReview && plan.review?.stamp === stamp && gaps.every(result => plan.review?.gaps.includes(result.scenario.id))
  const grade = reviewed ? Math.min(...scenarios.map(result => result.grade ?? 0)) : null
  return { key, scenarios, grade, weakest: reviewed ? scenarios.filter(result => result.grade === grade) : [], issues, gaps, stamp, canReview, reviewed }
}

export function reviewCell(cell: CellResult, gaps: string[]): CellPlan['review'] {
  if (!cell.canReview) throw new Error('Repair this panel before confirming review.')
  if (cell.gaps.some(result => !gaps.includes(result.scenario.id))) {
    throw new Error('Confirm every scenario with a gap.')
  }
  return { stamp: cell.stamp, gaps: cell.gaps.map(result => result.scenario.id) }
}

export function roleAt(index: number): Role {
  return ROLES[index % ROLES.length]
}
