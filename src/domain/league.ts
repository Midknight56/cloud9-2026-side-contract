import { CELLS, ROLES, RULES, emptyGamePlan } from './model.js'
import type { Card, CellKey, Champion, Contract, GamePlan, Role, Scenario, Team } from './model.js'
import { banTeam } from './openers.js'
import { replaySeries } from './series.js'

export interface LeagueChampion {
  name: string
  id: string
  roles: Role[]
  games: number
  roleGames: Record<Role, number>
}

export interface LeagueEvent {
  name: string
  league: string
  year: number
  split: string
}

export interface LeagueAction {
  side: 'b' | 'r'
  kind: 0 | 1
  champion: number
}

export interface LeagueGame {
  n: number
  p: string
  b: number
  r: number
  w: number
  f: 'b' | 'r'
  a: LeagueAction[]
}

export interface LeagueSeries {
  i: number
  e: number
  d: string
  t: [number, number]
  bo: 0 | 1 | 3 | 5
  g: LeagueGame[]
}

export interface LeagueFacts {
  firstPickSide: { league: string; year: number; blue: number; red: number }[]
  winByCell: { league: string; year: number; cell: CellKey; games: number; wins: number }[]
  afterResult: { league: string; year: number; after: 'loss' | 'win'; cell: CellKey; games: number; wins: number }[]
}

export interface Panel {
  team: number
  league: string
  year: number
  games: number
  cells: Record<CellKey, { games: number; wins: number }>
  afterLoss: Record<CellKey, number>
  afterWin: Record<CellKey, number>
  firstPicks: { champion: number; picks: number; open: number; games: number }[]
  firstBans: { champion: number; times: number }[]
  record: { champion: number; games: number; picks: number; wins: number; bannedBy: number; bannedAgainst: number; firstThreeBans: number }[]
}

export interface League {
  champions: LeagueChampion[]
  teams: string[]
  events: LeagueEvent[]
  series: LeagueSeries[]
  facts: LeagueFacts
  panels: Panel[]
}

export interface Scope {
  league: string
  year: number
  games: number
  firstPickBlue: number
  firstPickRed: number
  cells: { cell: CellKey; games: number; wins: number }[]
  afterLoss: { cell: CellKey; games: number }[]
  afterWin: { cell: CellKey; games: number }[]
}

export interface HolderSide {
  cells: { cell: CellKey; games: number; wins: number }[]
  games: number
  wins: number
}

export interface SeriesEntry {
  index: number
  date: string
  league: string
  split: string
  year: number
  teams: [string, string]
  bestOf: 1 | 3 | 5
  games: number
  score: string
  winner: string
}

export interface GradeSuggestion {
  grade: number
  inputs: { label: string; value: string; points: number; limit?: string }[]
  note: string
}

export interface TrackerStep {
  position: number
  team: Team
  kind: 'ban' | 'pick'
  champion: string | null
  legal: boolean
  reason: string
}

type Entry = Record<string, unknown>
type Reader<T> = (value: unknown, path: string) => T

function invalid(path: string, reason: string): never {
  throw new Error(path + ' ' + reason + '.')
}

function object(value: unknown, path: string): Entry {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) invalid(path, 'must be an object')
  return value as Entry
}

function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim() || /[\u0000-\u001f\u007f]/u.test(value)) invalid(path, 'must be plain text')
  return value
}

function integer(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) invalid(path, 'must be a non-negative integer')
  return value
}

function array<T>(value: unknown, path: string, read: Reader<T>): T[] {
  if (!Array.isArray(value)) invalid(path, 'must be a list')
  return value.map((item, index) => read(item, path + ' #' + (index + 1)))
}

function index(value: unknown, length: number, path: string): number {
  const result = integer(value, path)
  if (result >= length) invalid(path, 'index is outside the available list')
  return result
}

function roles(value: unknown, path: string): Role[] {
  if (!Array.isArray(value) || !value.length || value.length > ROLES.length) invalid(path, 'must be a non-empty list of roles')
  const result = value.map((item, i) => {
    if (!ROLES.includes(item as Role)) invalid(path + ' #' + (i + 1), 'is not a supported role')
    return item as Role
  })
  if (new Set(result).size !== result.length) invalid(path, 'contains duplicate roles')
  return result
}

function cell(value: unknown, path: string): CellKey {
  if (!CELLS.includes(value as CellKey)) invalid(path, 'is not a supported cell')
  return value as CellKey
}

function nonnegativeMap(value: unknown, path: string): Record<CellKey, number> {
  const row = object(value, path)
  return Object.fromEntries(CELLS.map(key => [key, integer(row[key], path + ' ' + key)])) as Record<CellKey, number>
}

function readFacts(value: unknown): LeagueFacts {
  const row = object(value, 'facts')
  const firstPickSide = array(row.firstPickSide, 'facts firstPickSide', (item, path) => {
    const entry = object(item, path)
    return { league: text(entry.league, path + ' league'), year: integer(entry.year, path + ' year'), blue: integer(entry.blue, path + ' blue'), red: integer(entry.red, path + ' red') }
  })
  const winByCell = array(row.winByCell, 'facts winByCell', (item, path) => {
    const entry = object(item, path)
    return { league: text(entry.league, path + ' league'), year: integer(entry.year, path + ' year'), cell: cell(entry.cell, path + ' cell'), games: integer(entry.games, path + ' games'), wins: integer(entry.wins, path + ' wins') }
  })
  const afterResult = array(row.afterResult, 'facts afterResult', (item, path) => {
    const entry = object(item, path)
    if (entry.after !== 'loss' && entry.after !== 'win') invalid(path + ' after', 'must be loss or win')
    const after = entry.after as 'loss' | 'win'
    const games = integer(entry.games, path + ' games')
    const wins = integer(entry.wins, path + ' wins')
    if (wins > games) invalid(path + ' wins', 'must not exceed games')
    return { league: text(entry.league, path + ' league'), year: integer(entry.year, path + ' year'), after, cell: cell(entry.cell, path + ' cell'), games, wins }
  })
  return { firstPickSide, winByCell, afterResult }
}

function readPanel(value: unknown, path: string, teams: string[], champions: LeagueChampion[]): Panel {
  const row = object(value, path)
  const team = index(row.team, teams.length, path + ' team')
  const rawCells = object(row.cells, path + ' cells')
  const cells = Object.fromEntries(CELLS.map(key => {
    const entry = object(rawCells[key], path + ' cells ' + key)
    return [key, { games: integer(entry.games, path + ' cells ' + key + ' games'), wins: integer(entry.wins, path + ' cells ' + key + ' wins') }]
  })) as Panel['cells']
  const readChampionIndex = (source: unknown, sourcePath: string): number => index(source, champions.length, sourcePath)
  return {
    team,
    league: text(row.league, path + ' league'),
    year: integer(row.year, path + ' year'),
    games: integer(row.games, path + ' games'),
    cells,
    afterLoss: nonnegativeMap(row.afterLoss, path + ' afterLoss'),
    afterWin: nonnegativeMap(row.afterWin, path + ' afterWin'),
    firstPicks: array(row.firstPicks, path + ' firstPicks', (item, itemPath) => {
      const entry = object(item, itemPath)
      return { champion: readChampionIndex(entry.champion, itemPath + ' champion'), picks: integer(entry.picks, itemPath + ' picks'), open: integer(entry.open, itemPath + ' open'), games: integer(entry.games, itemPath + ' games') }
    }),
    firstBans: array(row.firstBans, path + ' firstBans', (item, itemPath) => {
      const entry = object(item, itemPath)
      return { champion: readChampionIndex(entry.champion, itemPath + ' champion'), times: integer(entry.times, itemPath + ' times') }
    }),
    record: array(row.record, path + ' record', (item, itemPath) => {
      const entry = object(item, itemPath)
      return {
        champion: readChampionIndex(entry.champion, itemPath + ' champion'),
        games: integer(entry.games, itemPath + ' games'),
        picks: integer(entry.picks, itemPath + ' picks'),
        wins: integer(entry.wins, itemPath + ' wins'),
        bannedBy: integer(entry.bannedBy, itemPath + ' bannedBy'),
        bannedAgainst: integer(entry.bannedAgainst, itemPath + ' bannedAgainst'),
        firstThreeBans: integer(entry.firstThreeBans, itemPath + ' firstThreeBans')
      }
    })
  }
}

export function parseLeague(value: unknown): League {
  const root = object(value, 'League data')
  if (root.version !== 1) invalid('League data version', 'is unsupported')
  const champions = array(root.champions, 'champions', (item, path) => {
    const row = object(item, path)
    const roleGames = object(row.roleGames, path + ' roleGames')
    return {
      name: text(row.name, path + ' name'),
      id: text(row.id, path + ' id'),
      roles: roles(row.roles, path + ' roles'),
      games: integer(row.games, path + ' games'),
      roleGames: Object.fromEntries(ROLES.map(role => [role, integer(roleGames[role], path + ' roleGames ' + role)])) as Record<Role, number>
    }
  })
  const teams = array(root.teams, 'teams', text)
  const events = array(root.events, 'events', (item, path) => {
    const row = object(item, path)
    return { name: text(row.name, path + ' name'), league: text(row.league, path + ' league'), year: integer(row.year, path + ' year'), split: text(row.split, path + ' split') }
  })
  const series = array(root.series, 'series', (item, path) => {
    const row = object(item, path)
    const event = index(row.e, events.length, path + ' event')
    if (!Array.isArray(row.t) || row.t.length !== 2) invalid(path + ' teams', 'must contain two team indexes')
    const teamsInSeries = [index(row.t[0], teams.length, path + ' blue team'), index(row.t[1], teams.length, path + ' red team')] as [number, number]
    const bo = row.bo
    if (bo !== 0 && bo !== 1 && bo !== 3 && bo !== 5) invalid(path + ' best of', 'must be 0, 1, 3, or 5')
    const bestOf = bo as LeagueSeries['bo']
    return {
      i: integer(row.i, path + ' index'),
      e: event,
      d: text(row.d, path + ' date'),
      t: teamsInSeries,
      bo: bestOf,
      g: array(row.g, path + ' games', (gameValue, gamePath) => {
        const game = object(gameValue, gamePath)
        const blue = index(game.b, teams.length, gamePath + ' blue team')
        const red = index(game.r, teams.length, gamePath + ' red team')
        const winner = game.w === -1 ? -1 : index(game.w, teams.length, gamePath + ' winner')
        if (game.f !== 'b' && game.f !== 'r') invalid(gamePath + ' first pick', 'must be blue or red')
        const firstPick = game.f as 'b' | 'r'
        return {
          n: integer(game.n, gamePath + ' number'),
          p: text(game.p, gamePath + ' patch'),
          b: blue,
          r: red,
          w: winner,
          f: firstPick,
          a: (() => {
            if (!Array.isArray(game.a) || game.a.length !== 20) invalid(gamePath + ' actions', 'must contain exactly 20 actions')
            return game.a.map((action, actionIndex) => {
              const actionPath = gamePath + ' action #' + (actionIndex + 1)
              if (!Array.isArray(action) || action.length !== 3) invalid(actionPath, 'must contain side, kind, and champion index')
              if (action[0] !== 'b' && action[0] !== 'r') invalid(actionPath + ' side', 'must be blue or red')
              if (action[1] !== 0 && action[1] !== 1) invalid(actionPath + ' kind', 'must be ban or pick')
              return { side: action[0], kind: action[1], champion: index(action[2], champions.length, actionPath + ' champion') }
            })
          })()
        }
      })
    }
  })
  const facts = readFacts(root.facts)
  const panels = array(root.panels, 'panels', (item, path) => readPanel(item, path, teams, champions))
  return { champions, teams, events, series, facts, panels }
}

export function percent(wins: number, games: number): string {
  return games === 0 ? 'none' : Math.floor(wins / games * 100 + 0.5) + '%'
}

const zeroCells = (): Record<CellKey, number> => Object.fromEntries(CELLS.map(key => [key, 0])) as Record<CellKey, number>

export function scopes(l: League): Scope[] {
  const keys = new Map<string, { league: string; year: number }>()
  for (const row of l.facts.firstPickSide) keys.set(row.league + '|' + row.year, { league: row.league, year: row.year })
  const result = [...keys.values()].map(({ league, year }) => {
    const first = l.facts.firstPickSide.find(row => row.league === league && row.year === year)
    const cells = Object.fromEntries(CELLS.map(cellKey => [cellKey, { games: 0, wins: 0 }])) as Record<CellKey, { games: number; wins: number }>
    for (const row of l.facts.winByCell) {
      if (row.league === league && row.year === year) cells[row.cell] = { games: row.games, wins: row.wins }
    }
    const after = (kind: 'loss' | 'win') => {
      const values = zeroCells()
      for (const row of l.facts.afterResult) if (row.league === league && row.year === year && row.after === kind) values[row.cell] = row.games
      return CELLS.map(cell => ({ cell, games: values[cell] }))
    }
    const firstPickBlue = first?.blue ?? 0
    const firstPickRed = first?.red ?? 0
    return {
      league, year, games: firstPickBlue + firstPickRed, firstPickBlue, firstPickRed,
      cells: CELLS.map(cell => ({ cell, ...cells[cell] })),
      afterLoss: after('loss'), afterWin: after('win')
    }
  })
  return result.sort((a, b) => b.year - a.year || a.league.localeCompare(b.league))
}

export function holderResults(l: League, league: string, year: number): { loss: HolderSide; win: HolderSide } {
  const createSide = () => Object.fromEntries(CELLS.map(cell => [cell, { games: 0, wins: 0 }])) as Record<CellKey, { games: number; wins: number }>
  const totals = { loss: createSide(), win: createSide() }
  for (const row of l.facts.afterResult) {
    if (row.league !== league || row.year !== year) continue
    totals[row.after][row.cell].games += row.games
    totals[row.after][row.cell].wins += row.wins
  }
  const side = (values: Record<CellKey, { games: number; wins: number }>): HolderSide => {
    const cells = CELLS.map(cell => ({ cell, ...values[cell] }))
    return {
      cells,
      games: cells.reduce((sum, row) => sum + row.games, 0),
      wins: cells.reduce((sum, row) => sum + row.wins, 0)
    }
  }
  return { loss: side(totals.loss), win: side(totals.win) }
}

export function sideReading(scope: Scope): string {
  const { league, year, games, firstPickBlue, firstPickRed } = scope
  if (firstPickBlue === 0 || firstPickRed === 0) {
    const side = firstPickBlue > 0 ? 'blue' : 'red'
    return 'In ' + league + ' ' + year + ' the ' + side + ' side had first pick in all ' + games + ' games.'
  }
  const side = firstPickBlue > firstPickRed ? 'blue' : 'red'
  const count = side === 'blue' ? firstPickBlue : firstPickRed
  const blueGames = scope.cells.filter(row => row.cell.startsWith('blue-')).reduce((sum, row) => sum + row.games, 0)
  const blueWins = scope.cells.filter(row => row.cell.startsWith('blue-')).reduce((sum, row) => sum + row.wins, 0)
  return 'In ' + league + ' ' + year + ' the ' + side + ' side had first pick in ' + count + ' of ' + games + ' games. Blue won ' + percent(blueWins, blueGames) + ' of games.'
}

export function panelTeams(l: League): { team: string; league: string; games: number }[] {
  return l.panels.map(panel => ({ team: l.teams[panel.team], league: panel.league, games: panel.games }))
    .sort((a, b) => a.team.localeCompare(b.team) || a.league.localeCompare(b.league))
}

export function panelFor(l: League, team: string): Panel | null {
  return l.panels.find(panel => l.teams[panel.team] === team) ?? null
}

export function seriesTeam(l: League, seriesIndex: number, asked: string, ours: string): string {
  const series = l.series[seriesIndex]
  if (!series) return ''
  const teams = series.t.map(index => l.teams[index])
  if (teams.includes(asked)) return asked
  if (teams.includes(ours)) return ours
  return teams[0] ?? ''
}

export function rosterFor(l: League): Champion[] {
  return l.champions.map(champion => ({ id: champion.id, name: champion.name, roles: [...champion.roles], disabled: false }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

function seriesBestOf(series: LeagueSeries): 3 | 5 {
  if (series.bo === 3 || series.bo === 5) return series.bo
  if (series.bo === 1) return 3
  return series.g.length > 3 ? 5 : 3
}

function entryFor(l: League, series: LeagueSeries, index: number): SeriesEntry {
  const event = l.events[series.e]
  const teams: [string, string] = [l.teams[series.t[0]], l.teams[series.t[1]]]
  const wins = [0, 0]
  for (const game of series.g) {
    if (game.w === series.t[0]) wins[0]++
    if (game.w === series.t[1]) wins[1]++
  }
  const winner = wins[0] === wins[1] ? '' : teams[wins[0] > wins[1] ? 0 : 1]
  return { index, date: series.d, league: event.league, split: event.split, year: event.year, teams, bestOf: seriesBestOf(series), games: series.g.length, score: wins[0] + '-' + wins[1], winner }
}

/** "LEC Versus" and "LCK Cup" hold the name of their league already. */
export function eventLabel(entry: { league: string; split: string; year: number }): string {
  return (entry.split.startsWith(entry.league + ' ') ? '' : entry.league + ' ') + entry.split + ' ' + entry.year
}

export function seriesEntries(l: League, filter: { team?: string; opponent?: string; league?: string; year?: number } = {}): SeriesEntry[] {
  return l.series.map((series, index) => entryFor(l, series, index)).filter(entry => {
    if (filter.team && !entry.teams.includes(filter.team)) return false
    if (filter.opponent && !entry.teams.includes(filter.opponent)) return false
    if (filter.team && filter.opponent && filter.team === filter.opponent) return false
    return (!filter.league || entry.league === filter.league) && (filter.year === undefined || entry.year === filter.year)
  }).sort((a, b) => b.date.localeCompare(a.date) || a.index - b.index)
}

function historyGame(l: League, game: LeagueGame, gameNumber: number, homeTeam: number): Contract['history'][number] {
  const homeSide = game.b === homeTeam ? 'b' : 'r'
  const awaySide = homeSide === 'b' ? 'r' : 'b'
  const picks = game.a.filter(action => action.kind === 1)
  const bans = game.a.filter(action => action.kind === 0).map(action => l.champions[action.champion].id)
  const home = picks.filter(action => action.side === homeSide).map(action => l.champions[action.champion].id)
  const away = picks.filter(action => action.side === awaySide).map(action => l.champions[action.champion].id)
  const winner: Team | null = game.w === -1 ? null : game.w === homeTeam ? 'home' : 'away'
  return { game: gameNumber, winner, home, away, bans }
}

export function contractFromSeries(l: League, seriesIndex: number, ourTeam: string, upTo?: number): Contract {
  const series = l.series[seriesIndex]
  if (!series) throw new Error('Series index is outside the league data.')
  const homeIndex = series.t.find(index => l.teams[index] === ourTeam)
  if (homeIndex === undefined) throw new Error('Our team must be one of the teams in the series.')
  const awayIndex = series.t.find(index => index !== homeIndex) as number
  const event = l.events[series.e]
  const bestOf = seriesBestOf(series)
  const defaultCount = Math.max(0, series.g.length - 1)
  const requested = upTo === undefined ? defaultCount : Number.isFinite(upTo) ? Math.floor(upTo) : 0
  const historyCount = Math.min(Math.max(0, requested), series.g.length, bestOf - 1)
  const history = series.g.slice(0, historyCount).map((game, index) => historyGame(l, game, index + 1, homeIndex))
  const drafts: GamePlan[] = Array.from({ length: bestOf }, (_, index) => emptyGamePlan(index + 1))
  if (history.length > 0) {
    const previous = series.g[history.length - 1]
    drafts[history.length].holder = previous.w === homeIndex ? 'away' : previous.w === awayIndex ? 'home' : null
  }
  return {
    schemaVersion: 1,
    title: l.teams[homeIndex] + ' vs ' + l.teams[awayIndex] + ' · ' + event.split + ' ' + event.year,
    home: l.teams[homeIndex],
    away: l.teams[awayIndex],
    bestOf,
    format: RULES,
    provenance: 'league',
    patch: series.g[Math.max(0, historyCount - 1)]?.p ?? series.g[0]?.p ?? '',
    formatSource: 'LCS 2.6.5 and LEC 6.8.5 rulebooks',
    rulesConfirmed: true,
    roster: rosterFor(l),
    history,
    drafts
  }
}

/** What a starter plan has to know about a team. */
export type PlanTable = Pick<Panel, 'year' | 'games' | 'cells' | 'firstBans' | 'record'> & { firstPicks: { champion: number; picks: number }[] }

/** Counts the picks, the wins and the bans of one team from its games of one year, and its games in each of the four cases. */
export function countTable(l: League, team: string, year: number): PlanTable | null {
  const own = l.teams.indexOf(team)
  const firstPicks = new Map<number, number>()
  const firstBans = new Map<number, number>()
  const record = new Map<number, Panel['record'][number]>()
  const row = (champion: number) => {
    const counts = record.get(champion) ??
      { champion, games: 0, picks: 0, wins: 0, bannedBy: 0, bannedAgainst: 0, firstThreeBans: 0 }
    record.set(champion, counts)
    return counts
  }
  const add = (counts: Map<number, number>, champion: number) => counts.set(champion, (counts.get(champion) ?? 0) + 1)
  const cells = Object.fromEntries(CELLS.map(key => [key, { games: 0, wins: 0 }])) as Panel['cells']
  let games = 0
  for (const series of l.series) {
    if (!series.t.includes(own) || l.events[series.e].year !== year) continue
    for (const game of series.g) {
      games++
      const side = game.b === own ? 'b' : 'r'
      const count = cells[((side === 'b' ? 'blue' : 'red') + (game.f === side ? '-first' : '-second')) as CellKey]
      count.games++
      if (game.w === own) count.wins++
      const picks = game.a.filter(action => action.kind === 1)
      if (picks[0]?.side === side) add(firstPicks, picks[0].champion)
      for (const pick of picks.filter(action => action.side === side)) {
        row(pick.champion).picks++
        if (game.w === own) row(pick.champion).wins++
      }
      const bans = game.a.filter(action => action.kind === 0)
      bans.filter(action => action.side !== side).forEach(ban => row(ban.champion).bannedAgainst++)
      bans.filter(action => action.side === side).forEach((ban, order) => {
        row(ban.champion).bannedBy++
        if (order < 3) {
          row(ban.champion).firstThreeBans++
          add(firstBans, ban.champion)
        }
      })
    }
  }
  if (!games) return null
  const byName = (a: number, b: number) => l.champions[a].name < l.champions[b].name ? -1 : 1
  return {
    year, games, cells,
    firstPicks: [...firstPicks].map(([champion, picks]) => ({ champion, picks }))
      .sort((a, b) => b.picks - a.picks || byName(a.champion, b.champion)),
    firstBans: [...firstBans].map(([champion, times]) => ({ champion, times }))
      .sort((a, b) => b.times - a.times || byName(a.champion, b.champion)),
    record: [...record.values()].map(counts => ({ ...counts, games }))
      .sort((a, b) => b.picks - a.picks || b.bannedAgainst - a.bannedAgainst || byName(a.champion, b.champion))
  }
}

const countedTables = new WeakMap<League, Map<string, PlanTable | null>>()

/** The 2026 panel of a team. A team with no 2026 games is counted from its last year in the data. */
export function planTable(l: League, team: string): PlanTable | null {
  const panel = panelFor(l, team)
  if (panel) return panel
  const known = countedTables.get(l) ?? new Map<string, PlanTable | null>()
  countedTables.set(l, known)
  if (!known.has(team)) {
    const own = l.teams.indexOf(team)
    const years = l.series.filter(series => series.t.includes(own)).map(series => l.events[series.e].year)
    known.set(team, years.length ? countTable(l, team, Math.max(...years)) : null)
  }
  return known.get(team) ?? null
}

/** The forecast on real drafts with only earlier games: in this share of the cases (%) at least one of a team's three bans came true. tests/starter.test.mjs counts it again. */
export const FORECAST_TRIED = { drafts: 1359, share: 78, average: '1.2' }

/** Days after which a ban of a team counts half, and the days that count for all teams together. */
const LATELY = 30

/**
 * What a team will probably ban with its first three bans, the most likely first. Three shares count alike:
 * its own earlier games (a game 30 days back counts half), its earlier games of this series, and all teams in the last 30 days.
 */
export function banForecast(l: League, team: string, day: string, played: readonly LeagueGame[] = []): number[] {
  const own = l.teams.indexOf(team)
  const score = new Map<number, number>()
  const lately = { bans: new Map<number, number>(), games: 0 }
  const series = { bans: new Map<number, number>(), games: 0 }
  const everyone = { bans: new Map<number, number>(), games: 0 }
  const add = (share: typeof lately, game: LeagueGame, side: 'b' | 'r', weight = 1) => {
    share.games += weight
    for (const ban of game.a.filter(action => action.kind === 0 && action.side === side).slice(0, 3)) {
      share.bans.set(ban.champion, (share.bans.get(ban.champion) ?? 0) + weight)
    }
  }
  for (const row of l.series) {
    const daysBack = (Date.parse(day) - Date.parse(row.d)) / 86_400_000
    if (daysBack <= 0) continue
    for (const game of row.g) {
      if (game.b === own || game.r === own) add(lately, game, game.b === own ? 'b' : 'r', 0.5 ** (daysBack / LATELY))
      if (daysBack <= LATELY) for (const side of ['b', 'r'] as const) add(everyone, game, side)
    }
  }
  for (const game of played) add(series, game, game.b === own ? 'b' : 'r')
  for (const share of [lately, series, everyone]) {
    for (const [champion, bans] of share.bans) score.set(champion, (score.get(champion) ?? 0) + bans / share.games)
  }
  return [...score].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([champion]) => champion)
}

/** Six bans in turn order, each from the list of the team whose turn it is. We never ban our own opening. `last` takes the third ban of the opponent. */
export function projectBans(key: CellKey, ours: string[], theirs: string[], planned: ReadonlySet<string> = new Set(), last = ''): string[] {
  const bans: string[] = []
  for (let turn = 0; turn < 6; turn++) {
    const own = banTeam(key, turn) === 'home'
    const usual = (own ? ours : theirs).find(champion => !bans.includes(champion) && champion !== last && !(own && planned.has(champion)))
    bans.push(last && !own && turn >= 4 ? last : usual ?? '')
  }
  return bans
}

function panelRecord(l: League, panel: PlanTable, championId: string): Panel['record'][number] | undefined {
  const champion = l.champions.findIndex(row => row.id === championId)
  return panel.record.find(row => row.champion === champion)
}

function percentageValue(count: number, total: number): string {
  return total === 0 ? '0%' : percent(count, total)
}

export function suggestGrade(l: League, opts: { us: string; them: string; champion: string; cell: CellKey; used: ReadonlySet<string> }): GradeSuggestion {
  if (opts.used.has(opts.champion)) return { grade: 1, inputs: [{ label: 'Already used', value: 'Already picked earlier in this series', points: -4 }], note: 'Already picked earlier in this series' }
  const us = planTable(l, opts.us)
  if (!us) return { grade: 5, inputs: [], note: 'No games of this team in the data' }
  const them = planTable(l, opts.them)
  const our = panelRecord(l, us, opts.champion)
  const opponent = them ? panelRecord(l, them, opts.champion) : undefined
  const ourPicks = our?.picks ?? 0
  const ourWins = our?.wins ?? 0
  const opponentPicks = opponent?.picks ?? 0
  const bans = opponent?.firstThreeBans ?? 0
  const winRate = ourPicks >= 3 ? ourWins / ourPicks : null
  const banShare = them ? bans / them.games : 0
  const own = us.cells[opts.cell]
  const ownShare = own.games >= 5 ? own.wins / own.games : null
  const [side, order] = opts.cell.split('-')
  const inputs = [
    { label: 'Our record', value: our ? our.wins + ' wins in ' + our.picks + ' games' : '0 wins in 0 games',
      limit: winRate === null ? 'under 3 games' : winRate >= 0.6 ? '60% or more' : winRate >= 0.5 ? '50% or more' : winRate < 0.4 ? 'under 40%' : '40% to 50%',
      points: winRate === null ? 0 : winRate >= 0.6 ? 2 : winRate >= 0.5 ? 1 : winRate < 0.4 ? -1 : 0 },
    { label: 'How often we play it', value: ourPicks + ' picks in ' + us.games + ' games (' + percentageValue(ourPicks, us.games) + ')',
      limit: us.games > 0 && ourPicks / us.games >= 0.2 ? '20% or more' : 'under 20%',
      points: us.games > 0 && ourPicks / us.games >= 0.2 ? 1 : 0 },
    { label: 'Our team in this case, any champion', value: own.wins + ' wins in ' + own.games + ' games on ' + side + ' side with ' + order + ' pick',
      limit: ownShare === null ? 'under 5 games' : ownShare >= 0.6 ? '60% or more' : ownShare < 0.4 ? 'under 40%' : '40% to 60%',
      points: ownShare === null ? 0 : ownShare >= 0.6 ? 1 : ownShare < 0.4 ? -1 : 0 },
    { label: 'Opponent ban pressure', value: bans + ' first three bans in ' + (them?.games ?? 0) + ' games (' + percentageValue(bans, them?.games ?? 0) + ')',
      limit: banShare >= 0.3 ? '30% or more' : banShare >= 0.15 ? '15% or more' : 'under 15%',
      points: banShare >= 0.3 ? -2 : banShare >= 0.15 ? -1 : 0 },
    { label: 'Opponent plays it', value: opponentPicks + ' picks in ' + (them?.games ?? 0) + ' games (' + percentageValue(opponentPicks, them?.games ?? 0) + ')',
      limit: them && them.games > 0 && opponentPicks / them.games >= 0.25 ? '25% or more' : 'under 25%',
      points: them && them.games > 0 && opponentPicks / them.games >= 0.25 ? -1 : 0 }
  ]
  const grade = inputs.reduce((sum, input) => sum + input.points, 5)
  return { grade: Math.min(9, Math.max(1, grade)), inputs, note: 'The grade uses the teams’ pick and ban results of ' + [...new Set([us.year, them?.year ?? us.year])].sort().join(' and ') + '.' }
}

/** Fills the plan for the next game of a real series: likely bans, openings and suggested grades. */
export function starterPlan(l: League, contract: Contract, seriesIndex: number): Contract {
  const source = l.series[seriesIndex]
  if (!source) throw new Error('Series index is outside the league data.')
  const result = structuredClone(contract)
  const series = replaySeries(result)
  if (series.clinch || series.nextGame > result.bestOf) return result

  const us = result.home
  const them = result.away
  const ourPanel = planTable(l, us)
  const opponentPanel = planTable(l, them)
  const used = new Set(series.used.keys())
  const eligible = new Set(result.roster.filter(champion => !champion.disabled && !used.has(champion.id)).map(champion => champion.id))
  const rosterById = new Map(result.roster.map(champion => [champion.id, champion]))
  const panelChampion = (index: number) => l.champions[index]
  const opponentRecords = (opponentPanel?.record ?? []).slice().sort((a, b) => b.picks - a.picks)
  const everyone = result.roster.map(champion => champion.id)
  // When a team has too few likely bans: what the other team plays most, then any champion.
  const bansOf = (team: string, other: PlanTable | null) => banForecast(l, team, source.d, source.g.slice(0, result.history.length))
    .concat((other?.record ?? []).filter(row => row.picks > 0).sort((a, b) => b.picks - a.picks).map(row => row.champion))
    .map(champion => panelChampion(champion).id).concat(everyone).filter(champion => eligible.has(champion))
  const ourBans = bansOf(us, opponentPanel)
  const theirBans = bansOf(them, ourPanel)
  const ownRecords = (ourPanel?.record ?? []).slice().sort((a, b) =>
    b.picks - a.picks || b.wins - a.wins || panelChampion(a.champion).name.localeCompare(panelChampion(b.champion).name))
  const firstPicks = (opponentPanel?.firstPicks ?? []).slice().sort((a, b) => b.picks - a.picks)
  const mostPicked = opponentRecords
  const openerFor = (bans: string[]) => {
    const banned = new Set(bans)
    const firstPick = firstPicks.map(row => panelChampion(row.champion).id)
      .find(champion => eligible.has(champion) && !banned.has(champion))
    if (firstPick) return firstPick
    const recordPick = mostPicked.map(row => panelChampion(row.champion).id)
      .find(champion => eligible.has(champion) && !banned.has(champion))
    if (recordPick) return recordPick
    return result.roster.find(champion => eligible.has(champion.id) && !banned.has(champion.id))?.id ?? ''
  }

  const rankedIds = ownRecords.map(row => panelChampion(row.champion).id).filter(champion => eligible.has(champion))
  const ranked = rankedIds.map(id => rosterById.get(id)!).filter((champion, index) => rankedIds.indexOf(champion.id) === index)
  for (const champion of result.roster) {
    if (eligible.has(champion.id) && !ranked.some(candidate => candidate.id === champion.id)) ranked.push(champion)
  }
  const statsFor = (champion: Champion) => ourPanel?.record.find(row => panelChampion(row.champion).id === champion.id)
  const count = (value: number, word: string) => value + ' ' + word + (value === 1 ? '' : 's')
  const recordOf = (champion: Champion) => {
    const stats = statsFor(champion)
    return stats?.picks ? count(stats.picks, 'pick') + ' and ' + count(stats.wins, 'win') : ''
  }
  /** One champion: its record. Two champions: each name stands beside its own numbers. */
  const rationaleFor = (champions: Champion[]) => champions.length === 1
    ? recordOf(champions[0]) ? recordOf(champions[0]) + ' for ' + us + ' in ' + ourPanel?.year : 'No ' + (ourPanel?.year ?? '') + ' games for ' + us + ' with this champion yet'
    : us + ' in ' + (ourPanel?.year ?? '') + ': ' + champions.map(champion => champion.name + ' ' + (recordOf(champion) || 'no games yet')).join(', ')
  const makeCard = (id: string, cell: CellKey, champions: Champion[]): Card => ({
    id,
    name: champions.map(champion => champion.name).join(' + '),
    rationale: rationaleFor(champions).slice(0, 240),
    grade: Math.min(...champions.map(champion => suggestGrade(l, { us, them, champion: champion.id, cell, used }).grade)),
    picks: champions.map(champion => ({ champion: champion.id, role: champion.roles[0] }))
  })

  const game = result.drafts.find(draft => draft.game === series.nextGame) ?? emptyGamePlan(series.nextGame)
  if (!result.drafts.includes(game)) result.drafts.push(game)
  for (const key of CELLS) {
    const second = key.endsWith('second')
    const picks: Champion[][] = []
    if (!second) {
      ranked.slice(0, 3).forEach(champion => picks.push([champion]))
    } else {
      // Pairs share no champion, so one ban cannot remove every card.
      const taken = new Set<string>()
      for (const first of ranked) {
        if (picks.length === 3) break
        if (taken.has(first.id)) continue
        const mate = ranked.find(candidate => candidate.id !== first.id && !taken.has(candidate.id) &&
          candidate.roles[0] !== first.roles[0])
        if (!mate) continue
        taken.add(first.id)
        taken.add(mate.id)
        picks.push([first, mate])
      }
    }
    const planned = new Set(picks.flat().map(champion => champion.id))
    const usual = projectBans(key, ourBans, theirBans, planned)
    const mostPlayed = ranked.find(champion => !usual.includes(champion.id))?.id
    const scenarios: Scenario[] = [
      { id: 'usual', name: 'Likely bans of both teams', bans: usual, opponentOpener: '' },
      { id: 'squeeze', name: ourPanel ? 'They also ban our most played' : 'A second set of bans', bans: projectBans(key, ourBans, theirBans, planned, mostPlayed), opponentOpener: '' }
    ]
    if (second) for (const scenario of scenarios) scenario.opponentOpener = openerFor(scenario.bans)

    // A card stands in a projection when nobody bans its champions and the opponent does not open with them.
    const stands = (champions: Champion[], scenario: Scenario) => champions.every(champion =>
      !scenario.bans.includes(champion.id) && scenario.opponentOpener !== champion.id)
    const safe = (champion: Champion) => scenarios.every(scenario => stands([champion], scenario))
    // When the bans remove all three cards, the third one makes room for the best opening that stands in both projections.
    if (scenarios.some(scenario => !picks.some(champions => stands(champions, scenario)))) {
      const kept = new Set(picks.slice(0, 2).flat().map(champion => champion.id))
      const free = ranked.filter(champion => !kept.has(champion.id) && safe(champion))
      const mate = free.find(champion => champion.roles[0] !== free[0].roles[0])
      if (free[0] && (!second || mate)) picks[2] = second ? [free[0], mate!] : [free[0]]
    }
    game.cells[key] = {
      scenarios,
      cards: picks.map((champions, index) => makeCard('c' + (index + 1), key, champions)),
      review: null
    }
  }
  return result
}

export function defaultContract(l: League): Contract {
  const cloud9 = seriesEntries(l, { team: 'Cloud9 Kia' }).find(entry => entry.games >= 3)
  if (cloud9) return starterPlan(l, contractFromSeries(l, cloud9.index, 'Cloud9 Kia', 2), cloud9.index)

  const team = panelTeams(l).sort((a, b) => b.games - a.games || a.team.localeCompare(b.team))[0]?.team
  const fallback = team ? seriesEntries(l, { team }).find(entry => entry.games >= 3) : undefined
  if (!team || !fallback) throw new Error('League data has no series with at least three games.')
  return starterPlan(l, contractFromSeries(l, fallback.index, team, 2), fallback.index)
}

const BAN_PICK_ORDER = 'bbbbbbppppppbbbbpppp'
const TEAM_ORDER = 'ABABABABBAABBABABAAB'

function previousGame(l: Contract, champion: string): number | undefined {
  return l.history.find(game => game.home.includes(champion) || game.away.includes(champion))?.game
}

export function trackerSteps(model: Contract, firstPick: Team, chosen: string[], used: ReadonlySet<string>): TrackerStep[] {
  const roster = new Map(model.roster.map(champion => [champion.id, champion]))
  const steps: TrackerStep[] = []
  for (let position = 0; position < 20; position++) {
    const team: Team = TEAM_ORDER[position] === 'A' ? firstPick : firstPick === 'home' ? 'away' : 'home'
    const kind = BAN_PICK_ORDER[position] === 'b' ? 'ban' : 'pick'
    const champion = chosen[position] ?? null
    let reason = ''
    if (champion !== null) {
      const entry = roster.get(champion)
      if (!entry || entry.disabled) reason = 'Outside the event pool'
      else if (used.has(champion)) {
        const game = previousGame(model, champion)
        reason = game ? 'Already picked in Game ' + game : 'Already picked earlier in this series'
      } else {
        const previous = chosen.slice(0, position).findIndex(value => value === champion)
        if (previous !== -1) reason = BAN_PICK_ORDER[previous] === 'b' ? 'Banned earlier in this game' : 'Picked earlier in this game'
      }
    }
    steps.push({ position, team, kind, champion, legal: !reason, reason })
  }
  return steps
}

export function leftByRole(model: Contract, used: ReadonlySet<string>, inGame: ReadonlySet<string>): { role: Role; left: number; total: number }[] {
  return ROLES.map(role => {
    const eligible = model.roster.filter(champion => !champion.disabled && champion.roles[0] === role)
    return { role, left: eligible.filter(champion => !used.has(champion.id) && !inGame.has(champion.id)).length, total: eligible.length }
  })
}