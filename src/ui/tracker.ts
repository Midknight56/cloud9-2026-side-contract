import type { Assessment } from '../domain/contract.js'
import { leftByRole, trackerSteps } from '../domain/league.js'
import type { Contract, Team } from '../domain/model.js'
import { championName } from '../domain/model.js'
import { h, portraitById } from './html.js'

export interface TrackerState {
  firstPick: Team
  chosen: string[]
}

function choices(model: Contract, value: Assessment, state: TrackerState): string {
  const used = new Set(value.series.used.keys())
  const alreadyChosen = new Set(state.chosen)
  return '<option value="">Choose champion</option>' + model.roster
    .filter(champion => !champion.disabled && !used.has(champion.id) && !alreadyChosen.has(champion.id))
    .map(champion => '<option value="' + h(champion.id) + '">' + h(champion.name) + '</option>').join('')
}

function trackerStepRows(model: Contract, value: Assessment, state: TrackerState): string {
  const used = new Set(value.series.used.keys())
  const steps = trackerSteps(model, state.firstPick, state.chosen, used)
  const next = Math.min(state.chosen.length, steps.length)
  return '<ol class="tracker-steps">' + steps.map(step => {
    const done = step.champion !== null
    const isNext = step.position === next && !done
    const lastDone = done && step.position === state.chosen.length - 1
    return '<li class="tracker-step' + (done ? ' done' : '') + (step.legal ? '' : ' invalid') + '"><div class="tracker-step-head">' +
      '<span class="tracker-position">' + (step.position + 1) + ' of 20</span><strong>' + h(model[step.team]) +
      '</strong><span class="tracker-kind">' + (step.kind === 'ban' ? 'Ban' : 'Pick') + '</span></div>' +
      (done ? '<p class="tracker-champion"><span class="champ-line">' + portraitById(step.champion!, step.team === 'home' ? 'blue' : 'red', 36) + h(championName(model, step.champion!)) + '</span></p>' + (lastDone
        ? '<button class="outline" type="button" data-action="undo-tracker">Undo last</button>' : '') : '') +
      (isNext ? '<label>Choose a champion<select id="tracker-step-select-' + step.position + '" data-tracker-step="' +
        step.position + '">' + choices(model, value, state) + '</select></label>' : '') +
      (!step.legal ? '<p class="tracker-reason" role="alert">' + h(step.reason) + '</p>' : '') + '</li>'
  }).join('') + '</ol>'
}

function roleCard(model: Contract, value: Assessment, state: TrackerState): string {
  const used = new Set(value.series.used.keys())
  const inGame = new Set(state.chosen)
  const rows = leftByRole(model, used, inGame)
  const game = value.series.nextGame
  return '<aside class="workspace-panel role-card"><h2>What is left by role</h2>' + rows.map(row =>
    '<div class="role-count"><div><span>' + h(row.role) + '</span><strong>' + row.left + ' of ' + row.total +
    '</strong></div><progress max="' + row.total + '" value="' + row.left + '" aria-label="' + h(row.role) + ' champions left">' +
    row.left + '</progress></div>').join('') + (model.history.length >= 2 && game >= 3 && game <= 5
      ? '<p class="small-note">Game ' + game + ': ' + used.size + ' champions are out of the pool because of Fearless Draft.</p>'
      : '') + '</aside>'
}

function recordForm(model: Contract, value: Assessment, state: TrackerState): string {
  const steps = trackerSteps(model, state.firstPick, state.chosen, new Set(value.series.used.keys()))
  if (state.chosen.length < 20 || steps.some(step => !step.legal) || value.series.clinch || value.series.nextGame > model.bestOf) return ''
  return '<form class="workspace-panel tracker-record" data-form="tracker-record"><h2>Record as Game ' + value.series.nextGame +
    '</h2><label>Winner<select name="winner" id="tracker-winner" required><option value="">Choose winner</option>' +
    '<option value="home">' + h(model.home) + '</option><option value="away">' + h(model.away) +
    '</select></label><button class="accent" type="submit">Record as Game ' + value.series.nextGame + '</button></form>'
}

export function trackerView(model: Contract, value: Assessment, state: TrackerState, notice = ''): string {
  return '<section class="tracker-view"><header class="subhero"><div><div class="small-label">Draft tracker</div>' +
    '<h1 id="main-title">Track a draft</h1><p>Follow the bans and picks in order. Earlier picks stay out of the series pool.</p></div></header>' +
    '<div class="tracker-controls"><fieldset class="first-pick" aria-label="First pick"><legend>First pick</legend><label><input id="tracker-first-pick-home" type="radio" name="first-pick" value="home"' +
      (state.firstPick === 'home' ? ' checked' : '') + '> ' + h(model.home) + '</label><label><input id="tracker-first-pick-away" type="radio" name="first-pick" value="away"' +
      (state.firstPick === 'away' ? ' checked' : '') + '> ' + h(model.away) + '</label></fieldset>' +
      '<button class="outline" type="button" data-action="clear-tracker">Clear the draft</button></div>' +
    (notice ? '<p class="notice tracker-feedback" role="alert">' + h(notice) + '</p>' : '') +
    '<div class="tracker-layout"><section class="workspace-panel tracker-panel"><h2>Draft order</h2>' +
      trackerStepRows(model, value, state) + '</section>' + roleCard(model, value, state) + '</div>' +
    recordForm(model, value, state) + '</section>'
}