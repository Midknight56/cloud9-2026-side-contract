import type { Card, CellKey, Champion, Contract, GamePlan, PlayedGame, Role } from './model.js'
import { CELLS, RULES, emptyGamePlan } from './model.js'
import { evaluateCell, reviewCell, roleAt } from './openers.js'
import type { SeriesState } from './series.js'
import { replaySeries } from './series.js'

const ARCHIVE_NAMES = [
  'Alder Rook', 'Gale Mariner', 'Ghost Finch', 'Flint Sable', 'Frost Plover',
  'Vesper Eel', 'Sundown Moth', 'Silt Fox', 'Saffron Hart', 'Tide Mantis',
  'Tarn Lark', 'Brass Ray', 'Cloud Weasel', 'Boulder Kite', 'Wheat Stag',
  'Drift Ibex', 'Fog Cobra', 'Shale Badger', 'Coral Heron', 'Hollow Jay',
  'Echo Kestrel', 'Foam Viper', 'Chalk Goat', 'Dusky Reed', 'Copper Dace',
  'Glint Wasp', 'Fern Gecko', 'Cinder Swift', 'Slate Eider', 'Halcyon Crow',
  'Olive Hound', 'Mica Crane', 'Ivory Koel', 'Sand Midge', 'Mist Gull',
  'Onyx Perch', 'Pine Skink', 'Pearl Marlin', 'Plume Shrike', 'Ochre Boar',
  'Torch Lamprey', 'Silver Stoat', 'Dune Marten', 'Rock Swallow', 'Catkin Seal',
  'Oriel Hawk', 'Sea Otter', 'Lava Oriole', 'Nacre Gull', 'Honey Skipper'
]

const ACTIVE_NAMES = [
  'Ember Lynx', 'Briar Ox', 'Ash Wren', 'Thistle Cat', 'Kettle Drake',
  'Mirror Hare', 'Lantern Koi', 'Rift Stag', 'Ivory Moth', 'Copper Tern',
  'Glass Eel', 'Signal Kite', 'Moss Adder', 'Cinder Lark', 'Salt Falcon',
  'Moon Boar', 'Night Ram'
]

const roster: Champion[] = [...ARCHIVE_NAMES, ...ACTIVE_NAMES].map((name, index) => ({
  id: name.toLowerCase().replaceAll(' ', '-'),
  name,
  roles: [roleAt(index), roleAt(index + 1)],
  disabled: index >= 65
}))

export const PRACTICE_AWAY = 'Harbor Club'
export const PRACTICE_TITLE = 'Harbor Invitational'
export const ORIGINAL_PICK = 'tarn-lark'
export const SWAP_PICK = 'ember-lynx'

export function practicePickConflict(model: Contract, pick: typeof ORIGINAL_PICK | typeof SWAP_PICK): string {
  const history = model.history.map((game, index) => index === 1
    ? { ...game, home: [pick, ...game.home.slice(1)] }
    : game)
  return replaySeries({ ...model, history }).errors[0] ?? ''
}

export function canSwapPracticePick(model: Contract, series: SeriesState): boolean {
  if (model.provenance !== 'practice' || series.nextGame !== 3 || series.clinch || series.errors.length) return false
  return model.history[1].home[0] === ORIGINAL_PICK && !practicePickConflict(model, SWAP_PICK)
}

const completeHistory: PlayedGame[] = Array.from({ length: 5 }, (_, index) => ({
  game: index + 1,
  winner: index % 2 ? 'away' : 'home',
  home: roster.slice(index * 10, index * 10 + 5).map(row => row.id),
  away: roster.slice(index * 10 + 5, index * 10 + 10).map(row => row.id),
  bans: ['copper-tern', 'glass-eel']
}))

function card(id: string, name: string, rationale: string, grade: number, picks: [string, Role][]): Card {
  return { id, name, rationale, grade, picks: picks.map(([champion, role]) => ({ champion, role })) }
}

function preparation(game: number): GamePlan {
  const plan = emptyGamePlan(game)
  plan.holder = 'home'
  const standardBans = ['ivory-moth', 'copper-tern', 'glass-eel', 'signal-kite', 'moss-adder', 'cinder-lark']
  for (const key of CELLS) {
    const second = key.endsWith('second')
    plan.cells[key].scenarios = [
      { id: 'standard', name: 'Standard pressure', bans: [...standardBans], opponentOpener: second ? 'salt-falcon' : '' },
      { id: 'squeeze', name: 'Targeted squeeze', bans: [...standardBans.slice(0, 5), 'rift-stag'], opponentOpener: second ? 'cinder-lark' : '' }
    ]
  }

  plan.cells['blue-first'].cards = [
    card('lynx', 'Ember Lynx', 'Keep flex open and claim river priority.', 9, [['ember-lynx', 'Top']]),
    card('briar', 'Briar Ox', 'Reliable early anchor when Lynx is gone.', 2, [['briar-ox', 'Jungle']])
  ]
  plan.cells['red-first'].cards = [
    card('stag', 'Rift Stag', 'Take the preferred pressure line while Stag survives.', 9, [['rift-stag', 'Mid']]),
    card('lynx', 'Ember Lynx', 'Keep the lane assignment open for the next turn.', 8, [['ember-lynx', 'Top']]),
    card('ash', 'Ash Wren', 'Use the rehearsed emergency mid lane.', 1, [['ash-wren', 'Mid']])
  ]
  plan.cells['blue-second'].cards = [
    card('thistle-kettle', 'Thistle Cat + Kettle Drake', 'Secure a bottom threat with a practiced roam.', 4, [['thistle-cat', 'Bot'], ['kettle-drake', 'Support']])
  ]
  plan.cells['red-second'].cards = [
    card('mirror-lantern', 'Mirror Hare + Lantern Koi', 'Keep lane priority and hold early jungle access.', 6, [['mirror-hare', 'Top'], ['lantern-koi', 'Jungle']])
  ]
  const additions: [CellKey, Card][] = [
    ['blue-first', card('alder', 'Alder Rook', 'The original top opening from Game 1 practice.', 7, [['alder-rook', 'Top']])],
    ['blue-second', card('brass-cloud', 'Brass Ray + Cloud Weasel', 'A quick pairing from the early-series book.', 7, [['brass-ray', 'Jungle'], ['cloud-weasel', 'Mid']])],
    ['red-first', card('vesper', 'Vesper Eel', 'Try the secondary lane-pressure opening.', 4, [['vesper-eel', 'Top']])],
    ['red-second', card('olive-mica', 'Olive Hound + Mica Crane', 'An early flex pair reserved for this matchup.', 4, [['olive-hound', 'Top'], ['mica-crane', 'Jungle']])]
  ]
  for (const [key, candidate] of additions) {
    plan.cells[key].cards.push(candidate)
  }
  return plan
}

export function blankContract(): Contract {
  return {
    schemaVersion: 1,
    title: '', home: 'Cloud9', away: '', bestOf: 5, format: RULES,
    provenance: 'custom', patch: '', formatSource: '', rulesConfirmed: false,
    roster: [], history: [], drafts: []
  }
}

export function practiceContract(game = 3): Contract {
  const contract: Contract = {
    schemaVersion: 1,
    title: PRACTICE_TITLE,
    home: 'Cloud9',
    away: PRACTICE_AWAY,
    bestOf: 5,
    format: RULES,
    provenance: 'practice',
    patch: 'Practice patch A',
    formatSource: 'Original scenario using the 2026 rights and Full Fearless format',
    rulesConfirmed: true,
    roster: structuredClone(roster),
    history: structuredClone(completeHistory.slice(0, game - 1)),
    drafts: []
  }
  for (let round = 1; round <= 5; round++) {
    const plan = preparation(round)
    const context = { ...contract, history: structuredClone(completeHistory.slice(0, round - 1)) }
    const series = replaySeries(context)
    for (const key of CELLS) {
      const cell = evaluateCell(context, series, key, plan.cells[key])
      plan.cells[key].review = reviewCell(cell, [])
    }
    contract.drafts.push(plan)
  }
  return contract
}
