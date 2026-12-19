import type { CellKey, Contract } from '../domain/model.js'
import { championName } from '../domain/model.js'

export function h(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/gu, character => {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character
  })
}

const bundledIcons = new Set<string>()

/** The champion pictures bundled with the app are named c-<id>.webp. Call once with the ids of the league data. */
export function setIcons(ids: Iterable<string>): void {
  bundledIcons.clear()
  for (const id of ids) bundledIcons.add(id)
}

export function portraitById(id: string, tone = '', size = 36): string {
  if (!bundledIcons.has(id) || !/^[a-z0-9-]+$/u.test(id)) return ''
  return '<img class="champ' + (tone ? ' is-' + tone : '') + '" src="./c-' + id + '.webp" alt="" width="' + size +
    '" height="' + size + '" style="--size:' + size + 'px" loading="lazy">'
}

export function selected(value: string, current: string): string {
  return value === current ? ' selected' : ''
}

export function checked(value: boolean): string {
  return value ? ' checked' : ''
}

export function championOptions(model: Contract, current: string, eligible?: string[]): string {
  const permitted = eligible ? new Set(eligible) : null
  const retained = model.roster.filter(row => !permitted || permitted.has(row.id) || row.id === current)
  const options = retained.map(row => '<option value="' + h(row.id) + '"' + selected(row.id, current) + '>' +
    h(row.name) + (permitted && !permitted.has(row.id) ? ' · unavailable' : '') + '</option>')
  if (current && !model.roster.some(row => row.id === current)) {
    options.unshift('<option value="' + h(current) + '" selected>' + h(championName(model, current)) + ' · outside pool</option>')
  }
  return '<option value="">Choose champion</option>' + options.join('')
}

export function grade(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : String(value)
}

export function cellName(key: CellKey): string {
  const [side, turn] = key.split('-')
  return side[0].toUpperCase() + side.slice(1) + ' side, ' + turn + ' pick'
}

export function itemId(prefix: string, ids: string[]): string {
  let count = 1
  while (ids.includes(prefix + '-' + count)) count++
  return prefix + '-' + count
}

export function formMessage(list: string[]): string {
  if (!list.length) return ''
  return '<ul class="issues">' + [...new Set(list)].map(text => '<li>' + h(text) + '</li>').join('') + '</ul>'
}
