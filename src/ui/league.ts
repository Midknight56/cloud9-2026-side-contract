import type { Contract, CellKey } from '../domain/model.js'
import {
  holderResults, panelFor, panelTeams, percent, scopes, seriesEntries, sideReading
} from '../domain/league.js'
import type { League, Scope } from '../domain/league.js'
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
    '</tbody></table><p class="caution">Blue\'s rate mixes the side with the team. The team that won the last game is often the stronger one, and it gets the choice that is left, which is usually blue. The next table is a fairer comparison. It shows no cause.</p></section>'
}

function previousLoserTable(l: League, values: Scope[]): string {
  return '<section class="workspace-panel league-panel"><h2>The previous loser, next game</h2><table><caption>' +
    'In Game 2 and later the team that lost the previous game holds First Selection (LCS rulebook 2.6.5, LEC rulebook 6.8.5). It takes a side or a pick order, and the other team takes what is left.</caption><thead><tr>' +
    '<th scope="col">League</th>' + Object.values(CELL_LABEL).map(label => '<th scope="col">' + h(label) + '</th>').join('') +
    '</tr></thead><tbody>' + values.map(scope => {
      const total = scope.afterLoss.reduce((sum, cell) => sum + cell.games, 0)
      return '<tr><th scope="row">' + h(scope.league) + '</th>' + scope.afterLoss.map(cell =>
        '<td>' + cell.games + ' of ' + total + ' · ' + percent(cell.games, total) + '</td>').join('') + '</tr>'
    }).join('') + '</tbody></table><table class="holder-table"><caption>How each team did, by what it ended up with</caption><thead><tr>' +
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

export function leagueView(l: League, model: Contract): string {
  const headlineScope = readingScope(l, model)
  const yearScopes = scopes(l).filter(scope => scope.year === 2026)
  return '<section class="league-view"><header class="subhero"><div><div class="small-label">First Selection facts</div>' +
    '<h1 id="main-title">' + h(sideReading(headlineScope)) + '</h1><p class="league-source">' + h(sourceLine(l, headlineScope)) +
    '</p></div></header><div class="league-tables">' + firstPickTable(l) + winRateTable(yearScopes) +
    previousLoserTable(l, yearScopes) + '</div><div class="league-actions"><button class="accent" data-action="view" data-view="board">' +
    'Open the board for ' + h(model.home) + '</button><button class="outline" data-action="view" data-view="opponent">' +
    'Look at an opponent</button></div><details class="table-details"><summary>How to read this</summary>' +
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

function championList(title: string, rows: { champion: number; picks?: number; open?: number; times?: number }[], l: League): string {
  return '<section class="workspace-panel league-panel"><h2>' + h(title) + '</h2>' + (rows.length
    ? '<ol class="opponent-rankings">' + rows.slice(0, 8).map(row => {
      const champion = h(l.champions[row.champion]?.name ?? 'Unknown champion')
      const detail = row.picks !== undefined
        ? 'picked ' + row.picks + ' of ' + row.open + ' times it was open'
        : row.times + ' times'
      return '<li><span>' + champion + '</span><span>' + detail + '</span></li>'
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
      championList('First pick when open', panel.firstPicks.slice().sort((a, b) => b.picks - a.picks), l) +
      championList('First three bans', panel.firstBans.slice().sort((a, b) => b.times - a.times), l) + '</div>'
    : '<p class="notice">No 2026 games for this team.</p>'
  return '<section class="opponent-view"><header class="subhero"><div><div class="small-label">Opponent panel</div>' +
    '<h1 id="main-title">' + h(team) + ', 2026</h1><label class="opponent-select">Opponent<select id="opponent-select" aria-label="Opponent" data-opponent-select>' +
    teams.map(name => '<option value="' + h(name) + '"' + selected(name, team) + '>' + h(name) + '</option>').join('') +
    '</select></label></div></header>' + panelContent + '<section class="workspace-panel series-panel"><h2>Series between ' +
    h(model.home) + ' and ' + h(team) + '</h2>' + (series.length
      ? '<div class="table-scroll"><table><thead><tr><th scope="col">Date</th><th scope="col">Event</th><th scope="col">Teams</th>' +
        '<th scope="col">Score</th><th scope="col">Games</th><th scope="col">Load</th></tr></thead><tbody>' +
        series.map(entry => '<tr><td>' + h(entry.date) + '</td><td>' + h(entry.league + ' ' + entry.split + ' ' + entry.year) +
          '</td><td>' + h(entry.teams.join(' vs ')) + '</td><td>' + h(entry.score) + '</td><td>' + entry.games +
          '</td><td><button class="outline" type="button" data-action="load-series" data-index="' + entry.index +
          '" data-team="' + h(model.home) + '" data-up-to="2" aria-label="Load series from ' + h(entry.date) + '">Load</button></td></tr>').join('') +
        '</tbody></table></div>'
      : '<p class="muted">No series between these teams in the data.</p>') + '</section></section>'
}