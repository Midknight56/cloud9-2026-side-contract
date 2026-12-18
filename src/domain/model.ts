export const CELLS = ['blue-first', 'blue-second', 'red-first', 'red-second'] as const
export const ROLES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'] as const
export const RULES = 'first-selection-2026-full-fearless-v1'
export const MAX_IMPORT_BYTES = 1_000_000
export const MAX_SCENARIOS = 12
export const MAX_CARDS = 18
export type CellKey = typeof CELLS[number]
export type Role = typeof ROLES[number]
export type Team = 'home' | 'away'
export type Format = typeof RULES | 'sandbox'

export interface Champion {
  id: string
  name: string
  roles: Role[]
  disabled: boolean
}

export interface PlayedGame {
  game: number
  winner: Team | null
  home: string[]
  away: string[]
  bans: string[]
}

export interface Scenario {
  id: string
  name: string
  bans: string[]
  opponentOpener: string
}

export interface Card {
  id: string
  name: string
  rationale: string
  grade: number
  picks: { champion: string, role: Role }[]
}

export interface CellPlan {
  scenarios: Scenario[]
  cards: Card[]
  review: { stamp: string, gaps: string[] } | null
}

export interface GamePlan {
  game: number
  holder: Team | null
  cells: Record<CellKey, CellPlan>
}

export interface Contract {
  schemaVersion: 1
  title: string
  home: string
  away: string
  bestOf: 3 | 5
  format: Format
  provenance: 'practice' | 'custom' | 'league'
  patch: string
  formatSource: string
  rulesConfirmed: boolean
  roster: Champion[]
  history: PlayedGame[]
  drafts: GamePlan[]
}

export const CELL_LABEL: Record<CellKey, string> = {
  'blue-first': 'Blue · First',
  'blue-second': 'Blue · Second',
  'red-first': 'Red · First',
  'red-second': 'Red · Second'
}

export function emptyGamePlan(game: number): GamePlan {
  const cell = (): CellPlan => ({ scenarios: [], cards: [], review: null })
  return {
    game,
    holder: null,
    cells: {
      'blue-first': cell(), 'blue-second': cell(),
      'red-first': cell(), 'red-second': cell()
    }
  }
}

type Entry = Record<string, unknown>
type Reader<T> = (value: unknown, path: string) => T

function invalid(path: string, expectation: string): never {
  throw new Error(path + ' ' + expectation + '.')
}

function record(value: unknown, path: string): Entry {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    invalid(path, 'must be an object')
  }
  return value as Entry
}

function string(value: unknown, path: string, max = 120): string {
  if (typeof value !== 'string' || value.length > max || /[\u0000-\u001f\u007f]/u.test(value)) {
    invalid(path, 'must be plain single-line text up to ' + max + ' characters')
  }
  return value
}

function bool(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') invalid(path, 'must be true or false')
  return value
}

function number(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) invalid(path, 'must be an integer')
  return value
}

function oneOf<T>(value: unknown, path: string, values: readonly T[]): T {
  if (!values.includes(value as T)) invalid(path, 'has an unsupported value')
  return value as T
}

function list<T>(value: unknown, path: string, max: number, read: Reader<T>): T[] {
  if (!Array.isArray(value) || value.length > max) invalid(path, 'must be a list of up to ' + max)
  return value.map((item, index) => read(item, path + ' #' + (index + 1)))
}

const CHAMPION_ID = /^[a-z0-9][a-z0-9-]{0,39}$/u
const ENTITY_ID = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,79}$/u

function id(value: unknown, path: string): string {
  if (typeof value !== 'string' || !ENTITY_ID.test(value)) invalid(path, 'needs a valid ID')
  return value
}

function championId(value: unknown, path: string): string {
  if (typeof value !== 'string' || !CHAMPION_ID.test(value)) invalid(path, 'needs a valid champion ID')
  return value
}

function championRef(value: unknown, path: string): string {
  return value === '' ? '' : championId(value, path)
}

function uniqueIds<T extends { id: string }>(items: T[], path: string): T[] {
  if (new Set(items.map(item => item.id)).size !== items.length) invalid(path, 'contains duplicate IDs')
  return items
}

function team(value: unknown, path: string): Team | null {
  return oneOf(value, path, ['home', 'away', null])
}

function role(value: unknown, path: string): Role {
  return oneOf(value, path, ROLES)
}

function readChampion(value: unknown, path: string): Champion {
  const row = record(value, path)
  const name = string(row.name, path + ' name', 60).trim()
  const roles = list(row.roles, path + ' roles', 5, role)
  if (!name || !roles.length || roles.length !== new Set(roles).size) {
    invalid(path, 'needs a name and distinct supported roles')
  }
  return {
    id: championId(row.id, path + ' ID'),
    name,
    roles,
    disabled: bool(row.disabled, path + ' disabled')
  }
}

function readHistory(value: unknown, path: string): PlayedGame {
  const row = record(value, path)
  return {
    game: number(row.game, path + ' game'),
    winner: team(row.winner, path + ' winner'),
    home: list(row.home, path + ' our picks', 5, championRef),
    away: list(row.away, path + ' opponent picks', 5, championRef),
    bans: list(row.bans, path + ' bans', 10, championRef)
  }
}

function readScenario(value: unknown, path: string): Scenario {
  const row = record(value, path)
  return {
    id: id(row.id, path + ' ID'),
    name: string(row.name, path + ' name', 65),
    bans: list(row.bans, path + ' bans', 6, championRef),
    opponentOpener: championRef(row.opponentOpener, path + ' opponent opener')
  }
}

function readCard(value: unknown, path: string): Card {
  const row = record(value, path)
  return {
    id: id(row.id, path + ' ID'),
    name: string(row.name, path + ' name', 65),
    rationale: string(row.rationale, path + ' rationale', 240),
    grade: number(row.grade, path + ' grade'),
    picks: list(row.picks, path + ' picks', 2, (pick, pickPath) => {
      const row = record(pick, pickPath)
      return {
        champion: championRef(row.champion, pickPath + ' champion'),
        role: role(row.role, pickPath + ' role')
      }
    })
  }
}

function readCell(value: unknown, path: string): CellPlan {
  const row = record(value, path)
  const review = row.review === null ? null : record(row.review, path + ' review')
  return {
    scenarios: uniqueIds(list(row.scenarios, path + ' scenarios', MAX_SCENARIOS, readScenario), path + ' scenarios'),
    cards: uniqueIds(list(row.cards, path + ' cards', MAX_CARDS, readCard), path + ' cards'),
    review: review && {
      stamp: string(review.stamp, path + ' review stamp', 40),
      gaps: list(review.gaps, path + ' reviewed gaps', MAX_SCENARIOS, id)
    }
  }
}

function readDraft(value: unknown, path: string): GamePlan {
  const row = record(value, path)
  const cells = record(row.cells, path + ' cells')
  return {
    game: oneOf(row.game, path + ' game', [1, 2, 3, 4, 5]),
    holder: team(row.holder, path + ' selection holder'),
    cells: {
      'blue-first': readCell(cells['blue-first'], path + ' Blue first'),
      'blue-second': readCell(cells['blue-second'], path + ' Blue second'),
      'red-first': readCell(cells['red-first'], path + ' Red first'),
      'red-second': readCell(cells['red-second'], path + ' Red second')
    }
  }
}

export function parseContract(value: unknown): Contract {
  const row = record(value, 'Plan')
  const drafts = list(row.drafts, 'Game plans', 5, readDraft)
  if (new Set(drafts.map(draft => draft.game)).size !== drafts.length) invalid('Game plans', 'contains duplicate game numbers')
  return {
    schemaVersion: oneOf(row.schemaVersion, 'Plan version', [1]),
    title: string(row.title, 'Series name'),
    home: string(row.home, 'Our team', 60),
    away: string(row.away, 'Opponent', 60),
    bestOf: oneOf(row.bestOf, 'Series length', [3, 5]),
    format: oneOf(row.format, 'Rules format', [RULES, 'sandbox']),
    provenance: oneOf(row.provenance, 'Plan origin', ['practice', 'custom', 'league']),
    patch: string(row.patch, 'Patch', 75),
    formatSource: string(row.formatSource, 'Tournament rules reference', 240),
    rulesConfirmed: bool(row.rulesConfirmed, 'Rules confirmation'),
    roster: uniqueIds(list(row.roster, 'Roster', 250, readChampion), 'Roster'),
    history: list(row.history, 'Completed games', 5, readHistory),
    drafts
  }
}

export function parseRoster(text: string): Champion[] {
  const rows = text.split(/\r?\n/u).filter(row => row.trim())
  if (!rows.length) invalid('Roster', 'needs at least one champion')
  const champions = uniqueIds(list(rows, 'Roster', 250, (value, path) => {
    const fields = (value as string).split('\t').map(field => field.trim())
    if (fields.length !== 4) invalid(path, 'needs four tab-separated fields')
    const [id, name, rawRoles, status] = fields
    const disabled = oneOf(status, path + ' status', ['eligible', 'disabled']) === 'disabled'
    const roles = rawRoles.split('|').map(role => role.trim())
    return readChampion({ id, name, roles, disabled }, path)
  }), 'Roster')
  if (hasDuplicateChampionNames(champions)) invalid('Roster', 'needs distinct champion names')
  return champions
}

export function nameKey(name: string): string {
  return name.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
}

export function hasDuplicateChampionNames(champions: Champion[]): boolean {
  const names = new Set(champions.map(champion => nameKey(champion.name)))
  return names.size !== champions.length
}

export function rosterText(roster: Champion[]): string {
  return roster.map(row => [row.id, row.name, row.roles.join('|'), row.disabled ? 'disabled' : 'eligible'].join('\t')).join('\n')
}

export function championName(model: Contract, id: string): string {
  return model.roster.find(champion => champion.id === id)?.name ?? (id || 'Unassigned')
}
