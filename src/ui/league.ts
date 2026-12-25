import type { Contract, CellKey } from '../domain/model.js'
import {
  eventLabel, holderResults, panelFor, panelTeams, percent, scopes, seriesEntries, sideReading
} from '../domain/league.js'
import type { League, Scope } from '../domain/league.js'
import { CELLS } from '../domain/model.js'
import { h, selected } from './html.js'

const CELL_LABEL: Record<CellKey, string> = {
  'blue-first': 'Blue, first pick',
  'blue-second': 'Blue, second pick',
  'red-first': 'Red, first pick',
  'red-second': 'Red, second pick'
}

function cellValue(wins: number, games: number): string {
  return wins + ' of ' + games + ' · ' + percent(wins, games)
}

function readingScope(l: League, model: Contract): Scope {
  const teamPanel = panelFor(l, model.home)
  const values = scopes(l)
  return values.find(row => row.league === (teamPanel?.league ?? 'LCS') && row.year === 2026) ??
    values.find(row => row.league === 'LCS' && row.year === 2026) ??
    values.find(row => row.year === 2026) ?? values[0]
}

function sourceLine(l: League, scope: Scope): string {
  const series = l.series.filter(row => {
    const event = l.events[row.e]
    return event.league === scope.league && event.year === scope.year
  })
  const dates = series.map(row => row.d).sort()
  const dateRange = dates.length ? dates[0] + ' to ' + dates[dates.length - 1] : 'dates unavailable'
  return 'Source: GRID match data, ' + series.length + ' series, ' + dateRange + '.'
}

/** A line must not break inside a date. */
function wholeDates(html: string): string {
  return html.replace(/\d{4}-\d\d-\d\d/gu, '<span class="date">$&</span>')
}

function firstPickTable(l: League): string {
  return '<section class="workspace-panel league-panel"><h2>First pick by side</h2><table><thead><tr>' +
    '<th scope="col">League</th><th scope="col">Year</th><th scope="col">Blue side first pick</th>' +
    '<th scope="col">Red side first pick</th><th scope="col">Total</th></tr></thead><tbody>' +
    scopes(l).map(scope => '<tr><th scope="row">' + h(scope.league) + '</th><td>' + scope.year + '</td><td>' +
      scope.firstPickBlue + '</td><td>' + scope.firstPickRed + '</td><td>' + scope.games + '</td></tr>').join('') +
    '</tbody></table></section>'
}

function winRateTable(values: Scope[]): string {
  return '<section class="workspace-panel league-panel"><h2>Win rate by side and pick order</h2><table><thead><tr>' +
    '<th scope="col">League</th>' + Object.values(CELL_LABEL).map(label => '<th scope="col">' + h(label) + '</th>').join('') +
    '</tr></thead><tbody>' + values.map(scope => '<tr><th scope="row">' + h(scope.league) + '</th>' +
      scope.cells.map(cell => '<td>' + cellValue(cell.wins, cell.games) + '</td>').join('') + '</tr>').join('') +
    '</tbody></table><p class="caution">These rates mix two things: the side, and how strong the team on it is. The team that won the last game is often the stronger one, and it usually ends up on blue. The results by previous game below are a fairer comparison. They do not prove a cause.</p></section>'
}

function previousLoserTable(l: League, values: Scope[]): string {
  return '<section class="workspace-panel league-panel"><h2>After a loss and after a win</h2><table><caption>' +
    'In Game 2 and later the team that lost the previous game holds First Selection (LCS rulebook 2.6.5, LEC rulebook 6.8.5). It takes a side or a pick order, and the other team takes what is left.</caption><thead><tr>' +
    '<th scope="col">League</th>' + Object.values(CELL_LABEL).map(label => '<th scope="col">' + h(label) + '</th>').join('') +
    '</tr></thead><tbody>' + values.map(scope => {
      const total = scope.afterLoss.reduce((sum, cell) => sum + cell.games, 0)
      return '<tr><th scope="row">' + h(scope.league) + '</th>' + scope.afterLoss.map(cell =>
        '<td>' + cell.games + ' of ' + total + ' · ' + percent(cell.games, total) + '</td>').join('') + '</tr>'
    }).join('') + '</tbody></table><table class="holder-table"><caption>Results by side and pick order, after a loss and after a win</caption><thead><tr>' +
    '<th scope="col">League</th><th scope="col">Previous result</th>' +
    Object.values(CELL_LABEL).map(label => '<th scope="col">' + h(label) + '</th>').join('') +
    '<th scope="col">All games</th></tr></thead><tbody>' + values.map(scope => {
      const results = holderResults(l, scope.league, scope.year)
      return (['loss', 'win'] as const).map(after => {
        const label = after === 'loss' ? 'Lost the previous game' : 'Won the previous game'
        const holder = results[after]
        return '<tr><th scope="row">' + h(scope.league) + '</th><th scope="row">' + label + '</th>' +
          holder.cells.map(cell => '<td>' + cellValue(cell.wins, cell.games) + '</td>').join('') +
          '<td>' + cellValue(holder.wins, holder.games) + '</td></tr>'
      }).join('')
    }).join('') + '</tbody></table></section>'
}

function portrait(l: League, champion: number, tone = '', size = 44): string {
  const id = l.champions[champion]?.id
  if (!id || !/^[a-z0-9-]+$/u.test(id)) return ''
  return '<img class="champ' + (tone ? ' is-' + tone : '') + '" src="./c-' + id + '.webp" alt="" width="' + size +
    '" height="' + size + '" style="--size:' + size + 'px" loading="lazy">'
}

function countCell(scope: Scope, cell: CellKey): { games: number; wins: number } {
  return scope.cells.find(row => row.cell === cell) ?? { games: 0, wins: 0 }
}

function versusHero(scope: Scope): string {
  const blue = countCell(scope, 'blue-first')
  const red = countCell(scope, 'red-first')
  const side = (name: 'Blue' | 'Red', count: number, cell: { games: number; wins: number }) =>
    '<div class="versus-side ' + name.toLowerCase() + '"><div class="small-label">' + name + ' side had first pick</div>' +
    '<div class="versus-count"><b data-count="' + count + '">' + count + '</b></div>' +
    '<p class="versus-games">games of ' + scope.games + '</p>' +
    '<p class="versus-won">Won ' + cell.wins + ' · ' + percent(cell.wins, cell.games) + '</p></div>'
  return '<section class="versus" aria-label="First pick by side, ' + h(scope.league) + ' ' + scope.year + '">' +
    side('Blue', scope.firstPickBlue, blue) + '<div class="versus-badge" aria-hidden="true"><b>VS</b><small>' + h(scope.league) + ' ' + scope.year +
    '</small></div>' + side('Red', scope.firstPickRed, red) + '</section>'
}

function sideChart(values: Scope[]): string {
  const groups = CELLS.map(cell => {
    const bars = values.map((scope, index) => {
      const row = countCell(scope, cell)
      const share = row.games === 0 ? 0 : Math.round(row.wins / row.games * 100)
      return '<div class="bar-col' + (index > 0 ? ' faded' : '') + '"><div class="bar-stack"><span class="bar-value">' + percent(row.wins, row.games) +
        '</span><i style="height:' + Math.round(share * 2.6) + 'px"></i></div><small>' + h(scope.league) + '</small><small class="bar-n">' + row.wins + ' of ' + row.games + '</small></div>'
    }).join('')
    return '<div class="bar-group ' + cell.split('-')[0] + '"><h3>' + h(CELL_LABEL[cell].replace(', ', ' · ')) + '</h3><div class="bars">' + bars + '</div></div>'
  }).join('')
  return '<section class="workspace-panel chart-panel"><div class="panel-head"><h2>Win rate by side and pick order</h2><span class="small-label">' +
    values.map((scope, index) => (index === 0 ? 'Bright: ' : 'Faded: ') + h(scope.league)).join(' · ') + '</span></div>' +
    '<div class="side-chart" role="img" aria-label="Win rate by side and pick order, bars. The same numbers are in the table below.">' + groups + '</div></section>'
}

function lossPanel(l: League, model: Contract, scope: Scope): string {
  const total = scope.afterLoss.reduce((sum, row) => sum + row.games, 0)
  if (total === 0) return ''
  const results = holderResults(l, scope.league, scope.year).loss
  const top = scope.afterLoss.reduce((best, row) => row.games > best.games ? row : best, scope.afterLoss[0])
  const topWins = results.cells.find(row => row.cell === top.cell)?.wins ?? 0
  const [side, order] = top.cell.split('-')
  const segments = scope.afterLoss.map(row => '<div class="seg ' + row.cell + '" style="flex:' + Math.max(row.games, 0.0001) + '" title="' + h(CELL_LABEL[row.cell]) + '"><span>' + row.games + '</span></div>').join('')
  const legend = CELLS.map(cell => '<span class="key ' + cell + '">' + h(CELL_LABEL[cell]) + '</span>').join('')
  return '<section class="workspace-panel loss-panel"><div class="panel-head"><h2>Next game for the team that lost</h2><span class="small-label">' + h(scope.league) + ' · ' + total + ' games</span></div>' +
    '<div class="loss-bar" role="img" aria-label="Where the team that lost the previous game ended up. The same numbers are in the table below.">' + segments + '</div><div class="loss-key">' + legend + '</div>' +
    '<p class="loss-text">After a loss, teams played ' + h(side) + ' with ' + h(order) + ' pick in ' + top.games + ' of ' + total + ' next games. They won ' + topWins + ' of those ' + top.games + '.</p>' +
    opponentStrip(l, model) + '</section>'
}

function opponentStrip(l: League, model: Contract): string {
  const panel = model.away ? panelFor(l, model.away) : null
  if (!panel) return ''
  const top = panel.record.slice().sort((a, b) => b.picks - a.picks || a.champion - b.champion).filter(row => row.picks > 0).slice(0, 5)
  if (!top.length) return ''
  return '<div class="opponent-strip"><div class="strip-head"><span class="small-label">Your next opponent: ' + h(model.away) + '</span><span class="small-label gold">Its most picked</span></div><ul class="strip-picks">' +
    top.map(row => '<li>' + portrait(l, row.champion, 'red', 60) + '<strong>' + h(l.champions[row.champion]?.name ?? 'Unknown champion') + '</strong><small>' + row.picks + ' picks</small></li>').join('') + '</ul></div>'
}

function otherLeagueNote(values: Scope[]): string {
  const other = values[1]
  if (!other) return ''
  const first = [countCell(other, 'blue-first'), countCell(other, 'red-first')]
  const games = first[0].games + first[1].games
  const wins = first[0].wins + first[1].wins
  return '<p class="league-note">In ' + h(other.league) + ' ' + other.year + ' blue had first pick in ' + other.firstPickBlue + ' of ' + other.games + ' games. First pick won ' + percent(wins, games) + ' of games from either side.</p>'
}

function emphasise(text: string): string {
  return h(text).replace(/\b(\d+ of \d+|\d+%)/gu, '<em>$1</em>')
}

export function leagueView(l: League, model: Contract): string {
  const headlineScope = readingScope(l, model)
  const yearScopes = scopes(l).filter(scope => scope.year === 2026)
  const chartScopes = [headlineScope, ...yearScopes.filter(scope => scope.league !== headlineScope.league)]
  return '<section class="league-view">' + versusHero(headlineScope) + '<header class="subhero"><div><div class="small-label">First Selection facts</div>' +
    '<h1 id="main-title">' + emphasise(sideReading(headlineScope)) + '</h1><p class="league-source">' + wholeDates(h(sourceLine(l, headlineScope))) +
    '</p></div>' + otherLeagueNote(chartScopes) + '</header><div class="league-visuals">' + sideChart(chartScopes) + lossPanel(l, model, headlineScope) + '</div>' +
    '<div class="league-actions"><button class="accent" data-action="view" data-view="board">' +
    'Open the board for ' + h(model.home) + ' &rarr;</button><button class="outline" data-action="view" data-view="opponent">' +
    'Look at an opponent</button></div><h2 class="tables-title">The numbers as tables</h2><div class="league-tables">' + firstPickTable(l) + winRateTable(yearScopes) +
    previousLoserTable(l, yearScopes) + '</div><details class="table-details"><summary>How to read this</summary>' +
    '<p>Counts are of complete drafts in the data. A cell with fewer than 60 games is a lead, not a law.</p></details></section>'
}

function gamesByCell(panel: NonNullable<ReturnType<typeof panelFor>>): string {
  return '<section class="workspace-panel league-panel"><h2>Games by side and pick order</h2><table><thead><tr>' +
    '<th scope="col">Cell</th><th scope="col">Games</th><th scope="col">Wins</th><th scope="col">Win rate</th>' +
    '</tr></thead><tbody>' + (Object.keys(CELL_LABEL) as CellKey[]).map(cell => {
      const row = panel.cells[cell]
      return '<tr><th scope="row">' + h(CELL_LABEL[cell]) + '</th><td>' + row.games + '</td><td>' + row.wins +
        '</td><td>' + percent(row.wins, row.games) + '</td></tr>'
    }).join('') + '</tbody></table></section>'
}

function afterTable(title: string, values: Record<CellKey, number>): string {
  return '<section class="workspace-panel league-panel"><h2>' + h(title) + '</h2><table><thead><tr>' +
    '<th scope="col">Cell</th><th scope="col">Games</th></tr></thead><tbody>' + (Object.keys(CELL_LABEL) as CellKey[]).map(cell =>
      '<tr><th scope="row">' + h(CELL_LABEL[cell]) + '</th><td>' + values[cell] + '</td></tr>').join('') +
    '</tbody></table></section>'
}

function championList(title: string, rows: { champion: number; picks?: number; open?: number; times?: number }[], l: League, tone: string): string {
  return '<section class="workspace-panel league-panel"><h2>' + h(title) + '</h2>' + (rows.length
    ? '<ol class="opponent-rankings">' + rows.slice(0, 8).map(row => {
      const champion = h(l.champions[row.champion]?.name ?? 'Unknown champion')
      const detail = row.picks !== undefined
        ? row.open === 1 ? 'picked the 1 time it was open' : 'picked ' + row.picks + ' of ' + row.open + ' times it was open'
        : row.times + (row.times === 1 ? ' time' : ' times')
      return '<li class="champ-row">' + portrait(l, row.champion, tone, 40) + '<span class="champ-name">' + champion + '</span><span class="champ-detail">' + detail + '</span></li>'
    }).join('') + '</ol>'
    : '<p class="muted">No recorded champions.</p>') + '</section>'
}

export function opponentView(l: League, model: Contract, selectedTeam: string): string {
  const teams = panelTeams(l).map(row => row.team)
  const team = teams.includes(selectedTeam) ? selectedTeam : teams.includes(model.away) ? model.away : teams[0] ?? ''
  const panel = panelFor(l, team)
  const series = seriesEntries(l, { team: model.home, opponent: team }).slice(0, 8)
  const panelContent = panel
    ? '<p class="opponent-summary">' + panel.games + ' games in ' + panel.year + '.</p><div class="league-tables">' +
      gamesByCell(panel) + afterTable('After a loss', panel.afterLoss) + afterTable('After a win', panel.afterWin) +
      championList('First pick when open', panel.firstPicks.slice().sort((a, b) => b.picks - a.picks), l, 'gold') +
      championList('First three bans', panel.firstBans.slice().sort((a, b) => b.times - a.times), l, 'red') + '</div>'
    : '<p class="notice">No 2026 games for this team.</p>'
  return '<section class="opponent-view"><header class="subhero"><div><div class="small-label">Opponent panel</div>' +
    '<h1 id="main-title">' + h(team) + ', 2026</h1><label class="opponent-select">Opponent<select id="opponent-select" aria-label="Opponent" data-opponent-select>' +
    teams.map(name => '<option value="' + h(name) + '"' + selected(name, team) + '>' + h(name) + '</option>').join('') +
    '</select></label></div></header>' + panelContent + '<section class="workspace-panel series-panel"><h2>Series between ' +
    h(model.home) + ' and ' + h(team) + '</h2>' + (series.length
      ? '<div class="table-scroll"><table><thead><tr><th scope="col">Date</th><th scope="col">Event</th><th scope="col">Teams</th>' +
        '<th scope="col">Score</th><th scope="col">Games</th><th scope="col">Load</th></tr></thead><tbody>' +
        series.map(entry => '<tr><td class="date">' + h(entry.date) + '</td><td>' + h(eventLabel(entry)) +
          '</td><td>' + h(entry.teams.join(' vs ')) + '</td><td>' + h(entry.score) + '</td><td>' + entry.games +
          '</td><td><button class="outline" type="button" data-action="load-series" data-index="' + entry.index +
          '" data-team="' + h(model.home) + '" data-up-to="2" aria-label="Load series from ' + h(entry.date) + '">Load</button></td></tr>').join('') +
        '</tbody></table></div>'
      : '<p class="muted">No series between these teams in the data.</p>') + '</section></section>'
}