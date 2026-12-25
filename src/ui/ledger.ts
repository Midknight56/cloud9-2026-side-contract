import type { Assessment } from '../domain/contract.js'
import type { Contract, PlayedGame } from '../domain/model.js'
import type { League } from '../domain/league.js'
import { RULES, championName, rosterText } from '../domain/model.js'
import { eventLabel, seriesEntries } from '../domain/league.js'
import { championOptions, checked, formMessage, h, selected } from './html.js'
import { preparedList } from './board.js'

function gameEditor(model: Contract, game: PlayedGame, adding: boolean): string {
  return '<form class="ledger-form" data-form="game" data-game="' + game.game + '"><h3>' +
    (adding ? 'Record a completed game' : 'Edit completed Game ' + game.game) + '</h3>' +
    '<label>Winner<select name="winner"><option value="">Choose winner</option><option value="home"' +
    selected('home', game.winner ?? '') + '>' + h(model.home || 'Our team') + '</option><option value="away"' +
    selected('away', game.winner ?? '') + '>' + h(model.away || 'Opponent') + '</option></select></label>' +
    '<div class="history-picks">' + (['home', 'away'] as const).map(team =>
      '<fieldset><legend>' + h(model[team] || (team === 'home' ? 'Our team' : 'Opponent')) + ' final picks</legend>' +
      Array.from({ length: 5 }, (_, index) =>
        '<label>Pick ' + (index + 1) + '<select name="' + team + '-' + index + '">' +
        championOptions(model, game[team][index] ?? '') + '</select></label>').join('') + '</fieldset>').join('') + '</div>' +
    '<details><summary>Record bans (optional)</summary><p>Prior bans are checked for legality here. They do not carry into later games.</p>' +
    '<div class="fields-grid">' + Array.from({ length: 10 }, (_, index) => '<label>Ban ' + (index + 1) +
      '<select name="ban-' + index + '">' + championOptions(model, game.bans[index] ?? '') + '</select></label>').join('') +
    '</div></details><div class="editor-actions"><button class="accent" type="submit">Save game</button>' +
    '<button class="outline" type="button" data-action="close-game">Cancel</button></div></form>'
}

const FIRST_ROWS = 12

export function historyView(
  model: Contract,
  assessment: Assessment,
  editGame: number | null,
  league: League | null = null,
  loader: { team: string; opponent: string; upTo: number; all?: boolean } = { team: model.home, opponent: '', upTo: 2 },
  loaderOpen: boolean = model.history.length === 0
): string {
  const { series } = assessment
  const openGame = editGame === series.nextGame && !series.clinch
  // Every team of the data, so that every series can be reached, also those of teams with no 2026 games.
  const teams = league ? [...league.teams].sort((a, b) => a.localeCompare(b)) : []
  const ourTeam = teams.includes(loader.team) ? loader.team : teams.includes(model.home) ? model.home : teams[0] ?? ''
  const opponent = teams.includes(loader.opponent) ? loader.opponent : ''
  const found = league && ourTeam ? seriesEntries(league, { team: ourTeam, ...(opponent ? { opponent } : {}) }) : []
  const entries = loader.all ? found : found.slice(0, FIRST_ROWS)
  const loaderContent = !league ? '<p>League data did not load. Reload the page.</p>' :
    '<form class="ledger-form" data-form="series-loader"><div class="fields-grid"><label>Our team<select id="series-our-team" name="team">' +
    teams.map(team => '<option value="' + h(team) + '"' + selected(team, ourTeam) + '>' + h(team) + '</option>').join('') +
    '</select></label><label>Opponent<select id="series-opponent" name="opponent"><option value="">Any team</option>' +
    teams.map(team => '<option value="' + h(team) + '"' + selected(team, opponent) + '>' + h(team) + '</option>').join('') +
    '</select></label><label>Games already played<input id="series-up-to" name="upTo" type="number" min="0" max="4" step="1" value="' +
    Math.min(4, Math.max(0, loader.upTo)) + '"></label></div></form>' +
    (entries.length ? '<div class="table-scroll"><table><thead><tr><th scope="col">Date</th><th scope="col">Event</th><th scope="col">Teams</th><th scope="col">Score</th><th scope="col">Games</th><th scope="col">Load</th></tr></thead><tbody>' +
      entries.map((entry, row) => '<tr><td class="date">' + h(entry.date) + '</td><td>' + h(eventLabel(entry)) + '</td><td>' +
        h(entry.teams.join(' vs ')) + '</td><td>' + h(entry.score) + '</td><td>' + entry.games + '</td><td><button class="outline" type="button"' +
        (row === FIRST_ROWS ? ' id="first-more-series"' : '') + ' data-action="load-series" data-index="' + entry.index + '" aria-label="' + h('Load ' + entry.teams.join(' vs ') + ' from ' + entry.date) + '">Load</button></td></tr>').join('') +
      '</tbody></table></div>' + (entries.length < found.length
        ? '<button class="outline" type="button" data-action="loader-all">Show all ' + found.length + ' series</button>' : '')
      : '<p class="muted">No matching series.</p>')
  return '<section class="subhero"><div><div class="small-label">Full Fearless</div><h1 id="main-title">Series ledger</h1>' +
    '<p>A picked champion is gone for both teams for the rest of the series. A ban counts for one game only.</p></div>' +
    (model.provenance === 'practice' ? '<div class="preset-game"><span class="small-label">Replay the practice series</span>' +
      '<div aria-label="Practice game" class="preset-buttons">' + [1, 2, 3, 4, 5, 6].map(game =>
        '<button class="outline" data-action="practice-game" data-game="' + game + '" aria-pressed="' +
        (model.history.length === game - 1) + '">' + (game === 6 ? 'Final' : 'Game ' + game) + '</button>').join('') + '</div></div>' : '') +
    '</section><details class="table-details" id="loader"' + (loaderOpen ? ' open' : '') + '><summary>Load a real series</summary>' +
    loaderContent + '</details><div class="ledger-layout"><section class="workspace-panel"><div class="section-head"><div><h2>Completed games</h2><p>' +
    h(model.home) + ' ' + series.wins.home + '–' + series.wins.away + ' ' + h(model.away) + '</p></div>' +
    (!series.clinch && series.nextGame <= model.bestOf ? '<button class="accent" data-action="add-game">Record Game ' + series.nextGame + '</button>' : '') +
    '</div>' + formMessage(series.errors) + (!model.history.length ? '<p class="muted">No games have been recorded.</p>' : '') +
    model.history.map((game, index) => {
      const result = series.entries[index]
      if (editGame === index + 1) return gameEditor(model, { ...game, game: index + 1 }, false)
      const calls = (['home', 'away'] as const).map(team => '<div><strong>' + h(model[team]) + '</strong><p>' +
        game[team].map(id => h(championName(model, id))).join(' · ') + '</p></div>').join('')
      return '<article class="game-record" tabindex="-1" id="record-game-' + (index + 1) + '"><div class="game-record-head"><div><div class="small-label">' +
        (result.errors.length ? 'Needs repair' : 'Winner · ' + h(game.winner ? model[game.winner] : 'Unknown')) + '</div><h3>Game ' +
        game.game + '</h3></div><div><button class="outline" data-action="edit-game" data-game="' + (index + 1) + '">Edit Game ' +
        (index + 1) + '</button>' + (index === model.history.length - 1 ? '<button class="text-button" data-action="remove-game">Remove last game</button>' : '') +
        '</div></div><div class="game-calls">' + calls + '</div>' +
        (game.bans.length ? '<p class="small-note">Recorded bans: ' + game.bans.map(id => h(championName(model, id))).join(' · ') +
          '</p>' : '') + formMessage(result.errors) + '</article>'
    }).join('') + (openGame ? gameEditor(model, { game: series.nextGame, winner: null, home: [], away: [], bans: [] }, true) : '') +
    '</section><aside class="workspace-panel availability"><h2>Pool accounting</h2><dl><div><dt>Eligible at Game 1</dt><dd>' +
    series.rosterAtStart + '</dd></div><div><dt>Fearless exclusions</dt><dd>' + series.used.size +
    '</dd></div><div><dt>' + (series.clinch ? 'Unpicked at close' : 'Eligible before current bans') + '</dt><dd>' + series.eligible.length +
    '</dd></div></dl><h3>Prepared for Game 1, already used</h3>' + preparedList(model, assessment) +
    '<h3>Exclusions by game</h3><table><thead><tr><th scope="col">Before game</th><th scope="col">Excluded</th><th scope="col">Eligible</th></tr></thead><tbody>' +
    series.entries.map(entry => '<tr><th scope="row">' + entry.game + '</th><td>' + (series.rosterAtStart - entry.enteringPool) +
      '</td><td>' + entry.enteringPool + '</td></tr>').join('') + (series.clinch ? '' : '<tr><th scope="row">' + series.nextGame +
      '</th><td>' + series.used.size + '</td><td>' + series.eligible.length + '</td></tr>') + '</tbody></table>' +
    (series.clinch ? '<p class="notice">Series clinched. This record is closed for further draft planning.</p>' : '') + '</aside></div>'
}

export function setupView(model: Contract): string {
  return '<section class="subhero"><div><div class="small-label">Local plan</div><h1 id="main-title">Set up the event</h1>' +
    '<p>Use a verified tournament format, explicit champion roles and your approved local pool.</p></div></section>' +
    '<div class="setup-layout"><section class="workspace-panel"><h2>Rules and teams</h2><form data-form="setup">' +
    '<label>Series name<input name="title" maxlength="120" value="' + h(model.title) + '" required></label>' +
    '<div class="fields-grid"><label>Our team<input name="home" maxlength="60" value="' + h(model.home) +
    '" required></label><label>Opponent<input name="away" maxlength="60" value="' + h(model.away) + '" required></label></div>' +
    '<div class="fields-grid"><label>Series length<select name="best-of"><option value="3"' + selected('3', String(model.bestOf)) +
    '>Best of 3</option><option value="5"' + selected('5', String(model.bestOf)) + '>Best of 5</option></select></label>' +
    '<label>Patch<input name="patch" maxlength="75" value="' + h(model.patch) + '"></label></div>' +
    '<label>Rules format<select name="format"><option value="' + RULES + '"' + selected(RULES, model.format) +
    '>2026 First Selection + Full Fearless · v1</option><option value="sandbox"' + selected('sandbox', model.format) +
    '>Another format · example board only</option></select></label><label>Event rules reference<input name="rules-source" maxlength="240" value="' +
    h(model.formatSource) + '"></label><label class="checkbox"><input type="checkbox" name="verified"' + checked(model.rulesConfirmed) +
    '>I verified the event rules, patch, disables and pick/ban order.</label><button class="accent" type="submit">Save event settings</button></form></section>' +
    '<section class="workspace-panel"><h2>Champion pool</h2><p>One champion per row. Enter four tab-separated fields as shown. ' +
    'Use Top, Jungle, Mid, Bot and Support. Separate flexible roles with a vertical bar.</p>' +
    '<pre class="format-example">aurora\tAurora\tMid|Top\teligible\nvi\tVi\tJungle\tdisabled</pre>' +
    '<form data-form="roster"><label>Import a roster text file<input id="roster-upload" type="file" accept=".tsv,.txt,text/plain,text/tab-separated-values"></label>' +
    '<label>Roster text<textarea name="roster" id="roster-text" spellcheck="false" rows="10">' + h(rosterText(model.roster)) +
    '</textarea></label><button class="accent" type="submit">Save champion pool</button></form>' +
    '<p class="small-note">The opening board needs at least 20 eligible champions per game. For full series depth, a best-of-three needs 40 and a best-of-five needs 60 after disables.</p></section></div>'
}
