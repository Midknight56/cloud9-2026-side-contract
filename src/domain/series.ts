import type { Contract, Team } from './model.js'
import { championName, hasDuplicateChampionNames, nameKey } from './model.js'

export interface SeriesState {
  nextGame: number
  wins: Record<Team, number>
  clinch: Team | null
  used: Map<string, number>
  eligible: string[]
  rosterAtStart: number
  errors: string[]
  entries: { game: number, enteringPool: number, errors: string[] }[]
}

export function availabilityReason(model: Contract, used: ReadonlyMap<string, number>, id: string): string {
  if (!id) return 'Choose a champion'
  const champion = model.roster.find(row => row.id === id)
  if (!champion) return 'Outside the event pool'
  if (champion.disabled) return 'Disabled in the event pool'
  const game = used.get(id)
  return game ? 'Already picked in Game ' + game : ''
}

export function replaySeries(model: Contract): SeriesState {
  const errors: string[] = []
  if (hasDuplicateChampionNames(model.roster)) errors.push('The roster needs distinct champion names. Repair duplicates in Setup.')
  const wins: Record<Team, number> = { home: 0, away: 0 }
  const used = new Map<string, number>()
  const pool = model.roster.filter(row => !row.disabled)
  const entries: SeriesState['entries'] = []
  const neededToWin = (model.bestOf + 1) / 2
  const fullDepth = 20 + 10 * (model.bestOf - 1)
  let clinch: Team | null = null

  if (!model.title.trim()) errors.push('Name the series.')
  if (!model.home.trim() || !model.away.trim()) errors.push('Name both teams.')
  if (nameKey(model.home) === nameKey(model.away)) errors.push('Use different team names.')
  if (pool.length < fullDepth) {
    errors.push('A best-of-' + model.bestOf + ' needs ' + fullDepth + ' eligible champions at Game 1 after disables. This pool has ' + pool.length + '.')
  }

  model.history.forEach((game, index) => {
    const expected = index + 1
    const rowErrors: string[] = []
    const enteringPool = pool.length - used.size
    if (game.game !== expected) rowErrors.push('Expected contiguous Game ' + expected + '.')
    if (expected > model.bestOf) rowErrors.push('Game exceeds the series length.')
    if (clinch) rowErrors.push('The series was already clinched.')
    if (!game.winner) rowErrors.push('Choose the winner.')
    if (enteringPool < 20) rowErrors.push('Fewer than 20 champions were eligible before this game.')
    if (game.home.length !== 5 || game.away.length !== 5) rowErrors.push('Both teams need five final picks.')
    const picks = [...game.home, ...game.away]
    const seenPicks = new Set<string>()
    const seenBans = new Set<string>()

    for (const pick of picks) {
      const label = championName(model, pick)
      const reason = availabilityReason(model, used, pick)
      if (reason) rowErrors.push(label + ' cannot be picked. ' + reason + '.')
      if (pick && seenPicks.has(pick)) rowErrors.push(label + ' was picked twice in the same game.')
      if (pick) seenPicks.add(pick)
    }
    for (const ban of game.bans.filter(Boolean)) {
      const label = championName(model, ban)
      const reason = availabilityReason(model, used, ban)
      if (reason) rowErrors.push(label + ' cannot be banned. ' + reason + '.')
      if (seenPicks.has(ban)) rowErrors.push(label + ' was both banned and picked.')
      if (seenBans.has(ban)) rowErrors.push(label + ' was banned twice.')
      seenBans.add(ban)
    }
    for (const pick of seenPicks) {
      if (!availabilityReason(model, used, pick)) used.set(pick, expected)
    }
    if (!clinch && game.winner && ++wins[game.winner] === neededToWin) clinch = game.winner
    entries.push({ game: expected, enteringPool, errors: rowErrors })
    errors.push(...rowErrors.map(error => 'Game ' + expected + ': ' + error))
  })

  const nextGame = model.history.length + 1
  const eligible = pool.filter(champion => !used.has(champion.id)).map(champion => champion.id)
  if (!clinch && nextGame <= model.bestOf && eligible.length < 20) {
    errors.push('Game ' + nextGame + ' needs 20 eligible champions before current-game bans. This pool has ' + eligible.length + '.')
  }
  if (!clinch && nextGame > model.bestOf) errors.push('The series ran out of games without a clinch.')
  return { nextGame, wins, clinch, used, eligible, rosterAtStart: pool.length, errors, entries }
}
