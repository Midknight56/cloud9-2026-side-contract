import type { CellKey } from './model.js'

export const RIGHTS = ['blue', 'red', 'first', 'second'] as const
export type Right = typeof RIGHTS[number]
export type GradeBoard = Record<CellKey, number>
export const RIGHT_LABEL: Record<Right, string> = {
  blue: 'Blue side', red: 'Red side', first: 'First pick', second: 'Second pick'
}

const KEEP: Record<Right, readonly [CellKey, CellKey]> = {
  blue: ['blue-first', 'blue-second'],
  red: ['red-first', 'red-second'],
  first: ['blue-first', 'red-first'],
  second: ['blue-second', 'red-second']
}

const CONCEDE: Record<Right, Right> = {
  blue: 'red', red: 'blue', first: 'second', second: 'first'
}

export interface Choice {
  right: Right
  responses: { cell: CellKey, grade: number }[]
  grade: number
  decisive: CellKey[]
}

export interface Decision {
  keep: Choice[]
  bestRights: Right[]
  keptFloor: number
  concede: Choice[]
  concededFloor: number
}

function choices(board: GradeBoard, mode: 'keep' | 'concede'): Choice[] {
  return RIGHTS.map(right => {
    const cells = KEEP[mode === 'keep' ? right : CONCEDE[right]]
    const responses = cells.map(cell => ({ cell, grade: board[cell] }))
    const responseGrades = responses.map(response => response.grade)
    const grade = mode === 'keep' ? Math.min(...responseGrades) : Math.max(...responseGrades)
    return { right, responses, grade, decisive: responses.filter(response => response.grade === grade).map(response => response.cell) }
  })
}

export function decide(board: GradeBoard): Decision {
  const keep = choices(board, 'keep')
  const concede = choices(board, 'concede')
  const keptFloor = Math.max(...keep.map(choice => choice.grade))
  const concededFloor = Math.min(...concede.map(choice => choice.grade))
  return { keep, bestRights: keep.filter(choice => choice.grade === keptFloor).map(choice => choice.right), keptFloor, concede, concededFloor }
}
