import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { checkWebHost } from './web-host.mjs'

// The Versus look: the navy page, the blue and red split in the top bar, Archivo from this site, and the opening portraits when they load.
async function checkLook(page) {
  const look = await page.evaluate(async () => {
    await document.fonts.ready
    const top = getComputedStyle(document.querySelector('.topbar'), '::after')
    return {
      background: getComputedStyle(document.body).backgroundColor,
      brandFont: getComputedStyle(document.querySelector('.brand strong')).fontFamily,
      fonts: [...document.fonts].filter(face => face.status === 'loaded').map(face => face.family),
      stripe: top.backgroundImage
    }
  })
  assert.equal(look.background, 'rgb(9, 14, 42)')
  assert.ok(look.brandFont.startsWith('Archivo'))
  assert.ok(look.fonts.includes('Archivo'), 'the bundled font loads from this site')
  assert.match(look.stripe, /linear-gradient/u, 'blue against red under the top bar')
}


// Runs in the page. Controls of the brand, the menu and the plan buttons that stand closer than 12 px, and the two buttons of the last recorded game.
function tightControls() {
  const groups = ['.brand', '#nav button', '.top-actions button'].map(selector => [...document.querySelectorAll(selector)])
  const last = document.querySelector('[data-action="remove-game"]')
  if (last) groups.push([last], [last.previousElementSibling])
  const tight = []
  groups.forEach((group, index) => {
    for (const a of group) for (const b of groups.slice(index + 1).flat()) {
      const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()]
      const gap = Math.max(q.left - p.right, p.left - q.right, q.top - p.bottom, p.top - q.bottom)
      if (gap < 11.5) tight.push(a.textContent.trim().slice(0, 14) + ' | ' + b.textContent.trim().slice(0, 14) + ' ' + gap.toFixed(1))
    }
  })
  return tight
}

// Runs in the page. Tables that need a sideways scroll inside their card.
function wideTables() {
  const folds = [...document.querySelectorAll('main details:not([open])')]
  for (const fold of folds) fold.open = true
  const wide = [...document.querySelectorAll('.league-panel, .table-scroll')].filter(box => box.scrollWidth > box.clientWidth + 1)
    .map(box => (box.querySelector('h2')?.textContent ?? 'series') + ' ' + (box.scrollWidth - box.clientWidth))
  for (const fold of folds) fold.open = false
  return wide
}

// Runs in the page. Cards that stand in two columns must fill each row: a hole beside a card pushes the next card down.
function emptyPlaces() {
  const holes = []
  for (const grid of document.querySelectorAll('.league-tables')) {
    const area = grid.getBoundingClientRect()
    const rows = new Map()
    for (const card of grid.children) {
      const box = card.getBoundingClientRect()
      const row = rows.get(Math.round(box.top)) ?? { right: 0, title: '' }
      rows.set(Math.round(box.top), { right: Math.max(row.right, box.right), title: card.querySelector('h2')?.textContent ?? '' })
    }
    for (const row of rows.values()) if (area.right - row.right > 2) holes.push(row.title)
  }
  return holes
}

// Runs in the page. Text boxes that cut their text, text that stands closer than 12 px under a button, and roster columns that do not line up.
function crowdedText() {
  const found = [...document.querySelectorAll('main input')].filter(box => innerWidth > 360 && box.type === 'text' && box.scrollWidth > box.clientWidth + 1)
    .map(box => box.name + ' cuts its text')
  for (const text of document.querySelectorAll('main form + .small-note, main .game-calls')) {
    const button = [...text.previousElementSibling.querySelectorAll('button')].at(-1)
    const gap = button ? text.getBoundingClientRect().top - button.getBoundingClientRect().bottom : 12
    if (gap < 11.5) found.push(text.textContent.trim().slice(0, 20) + ' ' + gap.toFixed(1) + ' px under a button')
  }
  const roster = document.querySelector('#roster-text')
  const longest = Math.max(...(roster?.value.split(/[\t\n]/u) ?? []).map(part => part.length))
  if (roster && innerWidth >= 720 && Number(getComputedStyle(roster).tabSize) <= longest) found.push('the roster columns do not line up')
  return found
}

// Runs in the page. Opens every fold of the screen, lists the words and dates that a narrow column cuts in two, then closes the folds again.
function cutWords() {
  const folds = [...document.querySelectorAll('main details:not([open])')]
  for (const fold of folds) fold.open = true
  const cut = new Set()
  const walk = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT)
  for (let text = walk.nextNode(); text; text = walk.nextNode()) {
    if (text.parentElement.closest('select, svg') || !text.parentElement.checkVisibility()) continue
    for (const word of text.data.matchAll(/\d{4}-\d\d-\d\d|[^\s/-]{2,}/gu)) {
      const range = document.createRange()
      range.setStart(text, word.index)
      range.setEnd(text, word.index + word[0].length)
      const tops = [...range.getClientRects()].map(box => box.top)
      if (Math.max(...tops) - Math.min(...tops) > 5) cut.add(word[0])
    }
  }
  for (const fold of folds) fold.open = false
  return [...cut]
}

const require = createRequire(import.meta.url)
const output = resolve('test-results', JSON.parse(await readFile('package.json', 'utf8')).version)
const leagueData = JSON.parse(await readFile('public-data/league.json', 'utf8'))
const leagues2026 = [...new Set(leagueData.facts.firstPickSide.filter(row => row.year === 2026).map(row => row.league))]
const panelTeamIndexes = new Set(leagueData.panels.map(panel => panel.team))
const seriesWithoutPanel = leagueData.series.find(series =>
  series.t.some(team => !panelTeamIndexes.has(team)) && series.t.some(team => panelTeamIndexes.has(team)))
assert.ok(seriesWithoutPanel, 'real data includes a series between a team without a 2026 panel and one with a panel')
const seriesOurTeamIndex = seriesWithoutPanel.t.find(team => !panelTeamIndexes.has(team))
const seriesOurTeam = leagueData.teams[seriesOurTeamIndex]
const seriesOpponent = leagueData.teams[seriesWithoutPanel.t.find(team => team !== seriesOurTeamIndex)]
await mkdir(output, { recursive: true })
const port = Number(process.env.SIDE_CONTRACT_TEST_PORT ?? 43793)
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535)
const base = 'http://127.0.0.1:' + port + '/'
const results = []
const requests = new Set()
const pageErrors = []
let browser
let server
let report
let viewport
const accessibility = {}

try {
  server = spawn(process.execPath, ['scripts/serve.mjs', String(port)], { windowsHide: true, stdio: 'pipe' })
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(([code]) => { throw new Error('Local verification server exited ' + code) })
  ])
  browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--mute-audio'] })
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
  const page = await desktop.newPage()
  page.on('pageerror', error => pageErrors.push(error.message))
  desktop.on('request', request => requests.add(request.url()))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => 'serviceWorker' in navigator && navigator.serviceWorker.controller)
  await page.locator('#files').click()
  await page.getByRole('button', { name: 'Load Game 3 practice', exact: true }).click()
  await checkLook(page)
  const title = page.locator('#decision-title')
  assert.equal(await title.textContent(), 'First pick')
  assert.match(await page.locator('.decision-callout').textContent(), /Keep first pick\. If Harbor Club takes blue side, Cloud9 opens with Ember Lynx from red side\. Lowest prepared grade: 8\/9\./u)
  assert.equal(await page.locator('#panel-red-first .panel-grade').textContent(), '8/9')
  await page.screenshot({ path: resolve(output, '01-board-desktop.png'), fullPage: true })
  await page.locator('#right-first').focus()
  await page.keyboard.press('Enter')
  await page.locator('#panel-red-first').focus()
  await page.keyboard.press('Enter')
  const modal = page.getByRole('dialog')
  await modal.getByRole('heading', { name: 'Red side, first pick', exact: true }).waitFor()
  assert.match(await modal.textContent(), /Rift Stag: Projected ban 6 by Harbor Club\./)
  const lead = await modal.locator('.drawer-lead strong').boundingBox()
  assert.ok(lead.height < 50, 'the grade of the panel stands on one line, not on two: ' + lead.height + ' high')
  assert.match(await modal.textContent(), /Ember Lynx/)
  await page.screenshot({ path: resolve(output, '02-reply.png') })
  await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'panel-red-first')
  results.push('Keyboard path, modal escape, focus return, fallback and projected ban reason')

  await page.getByRole('button', { name: 'Swap the Game 2 pick' }).click()
  assert.equal(await title.textContent(), 'Review the openings')
  await page.getByRole('button', { name: 'Review all projections' }).click()
  await modal.getByRole('checkbox').check()
  await modal.getByRole('button', { name: 'Confirm all four panels' }).click()
  assert.equal(await title.textContent(), 'Second pick')
  assert.equal(await page.locator('#board-status').textContent(), 'All four panels reviewed.')
  assert.equal(await page.locator('#status').textContent(), '')
  assert.equal(await page.locator('#panel-blue-first .panel-grade').textContent(), '2/9')
  assert.equal(await page.locator('#panel-red-first .panel-grade').textContent(), '1/9')
  await page.screenshot({ path: resolve(output, '03-board-revised.png'), fullPage: true })
  await page.getByRole('button', { name: 'Compare both plans' }).click()
  assert.match(await page.locator('.paper-note').textContent(), /Tarn Lark → Ember Lynx/)
  assert.match(await page.locator('.paper-note').textContent(), /lowest grade for keeping first pick drops from 8\/9 to 1\/9/u)
  const [before, after] = await page.locator('.paper-takeaway p').allTextContents()
  assert.match(before, /Keep first pick\. If Harbor Club takes blue side, Cloud9 opens with Ember Lynx from red side\. Lowest prepared grade: 8\/9\./u)
  assert.match(after, /Keep second pick\. If Harbor Club takes red side, Cloud9 opens with Thistle Cat \+ Kettle Drake from blue side\. Lowest prepared grade: 4\/9\./u)
  const comparison = await page.pdf({ path: resolve(output, 'comparison.pdf'), preferCSSPageSize: true, printBackground: false })
  assert.equal((comparison.toString('latin1').match(/\/Type\s*\/Page\b/gu) ?? []).length, 1)
  const handoutStart = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download handout' }).click()
  await (await handoutStart).saveAs(resolve(output, '04-comparison.html'))
  assert.match(await readFile(resolve(output, '04-comparison.html'), 'utf8'), /After the edit.*Keep <strong>second pick/su)
  await page.screenshot({ path: resolve(output, '04-comparison.png'), fullPage: true })
  await page.locator('#undo').click()
  await page.locator('#nav button[data-view="board"]').click()
  assert.equal(await title.textContent(), 'First pick')
  results.push('Single substitution, stale review, confirmation, decision flip, one-page comparison and undo')

  await page.locator('#holder-away').click()
  assert.equal(await title.textContent(), 'Answer their choice')
  assert.match(await page.locator('#board-status').textContent(), /Harbor Club now has First Selection/u)
  assert.equal(await page.locator('#status').textContent(), '')
  assert.match(await page.locator('.reply-preview').textContent(), /Red · First8Our best case/)
  await page.locator('#nav button[data-view="sheet"]').click()
  assert.equal(await page.locator('.handout-branches tbody tr').count(), 4)
  assert.deepEqual(await page.locator('.handout-branches tbody tr td:last-child strong').allTextContents(), ['8', '9', '6', '9'])
  assert.equal(await page.locator('.paper-score strong').textContent(), '6')
  const printout = await page.pdf({ path: resolve(output, 'opponent-handout.pdf'), preferCSSPageSize: true })
  assert.equal((printout.toString('latin1').match(/\/Type\s*\/Page\b/gu) ?? []).length, 1)
  const exportStarted = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save plan JSON' }).click()
  await (await exportStarted).saveAs(resolve(output, 'game-3-plan.json'))
  results.push('Opponent’s four branches, 8/9/6/9 scores, reply floor 6, one page, and JSON download')

  await desktop.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  assert.equal(await title.textContent(), 'Answer their choice')
  assert.equal(await page.locator('#holder-away').getAttribute('aria-pressed'), 'true')
  await desktop.setOffline(false)
  results.push('Offline reload retains plan and selection holder')

  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  fresh.on('request', request => requests.add(request.url()))
  const mobile = await fresh.newPage()
  mobile.on('pageerror', error => pageErrors.push(error.message))
  await mobile.goto(base, { waitUntil: 'networkidle' })
  await mobile.locator('#files').tap()
  await mobile.locator('#plan-upload').setInputFiles(resolve(output, 'game-3-plan.json'))
  await mobile.getByRole('heading', { name: 'Answer their choice', exact: true }).waitFor()
  assert.equal(await mobile.locator('#decision-title').textContent(), 'Answer their choice')
  assert.equal(await mobile.locator('#panel-red-first .panel-grade').textContent(), '8/9')
  await mobile.screenshot({ path: resolve(output, '05-board-touch.png'), fullPage: true })
  await mobile.locator('#panel-red-first').tap()
  await mobile.getByRole('button', { name: 'Edit this projection' }).tap()
  await mobile.getByLabel('Projection name').fill('Squeeze rehearsal')
  await mobile.getByRole('button', { name: 'Save projection' }).tap()
  await mobile.getByRole('button', { name: 'Confirm panel review' }).tap()
  assert.match(await mobile.getByRole('dialog').textContent(), /Squeeze rehearsal/)
  await mobile.screenshot({ path: resolve(output, '06-reply-touch.png') })
  await mobile.getByRole('button', { name: 'Close' }).tap()
  results.push('Fresh mobile profile imports exported plan; touch opens, edits and reconfirms a projection')

  viewport = await mobile.evaluate(() => ({
    width: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    minControl: Math.min(...Array.from(document.querySelectorAll('.holder-group button')).map(button => button.getBoundingClientRect().height))
  }))
  assert.equal(viewport.scrollWidth, viewport.width)
  assert.ok(viewport.minControl >= 44)
  await mobile.locator('#nav button[data-view="history"]').tap()
  for (const [game, count] of [[1, 0], [3, 4], [5, 6]]) {
    await mobile.getByRole('button', { name: 'Game ' + game, exact: true }).tap()
    assert.equal(await mobile.locator('.token-list li').count(), count)
  }
  await mobile.getByRole('button', { name: 'Final', exact: true }).tap()
  assert.match(await mobile.locator('.availability').textContent(), /Series clinched/)
  results.push('390 px viewport, 44 px touch targets, lost preparation 0/4/6 and closed five-game ledger')

  await mobile.locator('#files').tap()
  await mobile.getByRole('button', { name: 'Clear local draft' }).tap()
  await mobile.getByRole('button', { name: 'Clear draft', exact: true }).tap()
  assert.equal(await mobile.locator('input[name="title"]').inputValue(), '')
  await mobile.locator('#undo').tap()
  await mobile.locator('#nav button[data-view="board"]').tap()
  assert.equal(await mobile.locator('#decision-title').textContent(), 'Series complete')
  results.push('Local draft clear and undo')

  await page.setViewportSize({ width: 720, height: 500 })
  await page.addStyleTag({ content: 'html { font-size: 200%; }' })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 720)
  await page.screenshot({ path: resolve(output, '07-large-text.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  for (const view of ['history', 'setup', 'sheet', 'board']) {
    await page.locator('#nav [data-view="' + view + '"]').click()
    const size = await page.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth])
    assert.deepEqual(size, [390, 390], view + ' at 200% text size')
  }
  assert.equal(await page.locator('.panel-middle').evaluateAll(panels =>
    panels.filter(panel => panel.scrollWidth > panel.clientWidth + 2).length), 0)
  await page.screenshot({ path: resolve(output, '08-large-touch-text.png'), fullPage: true })
  results.push('200% text size at 720 and 390 CSS pixels without horizontal scrolling or clipped grades')

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.reload()
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  const axe = () => page.evaluate(async () => {
    const result = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })
    return result.violations.map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => node.target.join(' ')) }))
  })
  accessibility.board = await axe()
  await page.locator('#panel-red-first').click()
  accessibility.reply = await axe()
  await page.keyboard.press('Escape')
  await page.locator('#files').click()
  accessibility.files = await axe()
  await modal.getByRole('button', { name: 'Clear local draft' }).click()
  accessibility.confirmClear = await axe()
  await modal.getByRole('button', { name: 'Cancel' }).click()
  assert.equal(await page.locator('#files:focus').count(), 1)
  await page.locator('#nav button[data-view="history"]').click()
  accessibility.history = await axe()
  await page.getByRole('button', { name: 'Edit Game 2' }).click()
  accessibility.gameEditor = await axe()
  await page.getByRole('button', { name: 'Save game' }).click()
  assert.equal(await page.locator('#record-game-2:focus').count(), 1)
  await page.locator('#nav button[data-view="setup"]').click()
  accessibility.setup = await axe()
  await page.getByLabel('Series name').fill('Unsaved title')
  await page.getByRole('button', { name: 'Save champion pool' }).click()
  assert.equal(await page.getByLabel('Series name').inputValue(), 'Unsaved title')
  await page.locator('#nav button[data-view="sheet"]').click()
  accessibility.handout = await axe()
  await page.locator('#nav button[data-view="board"]').click()
  await page.locator('#swap-pick').click()
  await page.locator('#review-all').click()
  accessibility.recheck = await axe()
  await page.keyboard.press('Escape')
  await page.locator('[data-action=undo-swap]').click()
  assert.deepEqual(Object.values(accessibility).flat(), [])
  results.push('Axe WCAG 2A, 2AA and 2.1AA checks across all views, dialog modes and game editor')

  await page.locator('#nav [data-view="board"]').click()
  await page.locator('#holder-home').click()
  await page.locator('#swap-pick').click()
  await page.locator('#nav [data-view="sheet"]').click()
  await page.getByRole('button', { name: 'Show only current plan' }).click()
  await page.locator('#nav [data-view="board"]').click()
  await page.locator('#holder-away').click()
  await page.reload()
  await page.getByRole('button', { name: 'Undo swap' }).click()
  const savedModel = tab => tab.evaluate(() => JSON.parse(localStorage.getItem('side-contract.plan.v1')).model)
  const restored = await savedModel(page)
  assert.equal(restored.history[1].home[0], 'tarn-lark')
  assert.equal(restored.drafts[2].holder, 'away')
  assert.equal(await title.textContent(), 'Answer their choice')
  results.push('Practice undo survives reload and a cleared comparison while preserving the later holder change')

  await page.locator('#nav [data-view="setup"]').click()
  const otherTab = await desktop.newPage()
  await otherTab.goto(base)
  await otherTab.locator('#holder-home').click()
  const savedTitle = (await savedModel(otherTab)).title
  await page.getByLabel('Series name').fill('Stale-tab edit')
  await page.getByRole('button', { name: 'Save event settings' }).click()
  assert.match(await page.locator('#status').textContent(), /another tab/u)
  assert.equal((await savedModel(page)).title, savedTitle)
  await otherTab.close()
  await page.reload()
  await page.locator('#nav [data-view="setup"]').click()
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('Test quota', 'QuotaExceededError') } })
  await page.getByLabel('Series name').fill('Temporary edit')
  await page.getByRole('button', { name: 'Save event settings' }).click()
  assert.match(await page.locator('#status').textContent(), /storage could not save changes/u)
  assert.equal((await savedModel(page)).title, savedTitle)
  results.push('Stale-tab and storage-quota edits stay temporary with accurate status feedback')
  const check = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' })
  const demo = await check.newPage()
  demo.setDefaultTimeout(5000)
  demo.on('pageerror', error => pageErrors.push(error.message))
  check.on('request', request => requests.add(request.url()))
  await demo.route('**/app.js', route => route.abort())
  await demo.goto(base)
  await demo.locator('.startup a').waitFor()
  await demo.unroute('**/app.js')
  await demo.route('**/c-*.webp', route => route.abort())
  await demo.locator('.startup a').click()
  await demo.locator('#nav [data-view="board"]').click()
  await demo.locator('#panel-red-first').waitFor()
  await demo.locator('#files').click()
  await demo.getByRole('button', { name: 'Load Game 3 practice', exact: true }).click()
  assert.equal(await demo.locator('.fold-panel').count(), 4)
  await demo.waitForLoadState('networkidle')
  await checkLook(demo)
  assert.match(await demo.locator('.decision-callout').textContent(), /Ember Lynx.*8\/9/)
  await demo.screenshot({ path: resolve(output, 'no-illustration.png') })
  await demo.unroute('**/c-*.webp')
  await demo.evaluate(() => localStorage.setItem('side-contract.plan.v1', '{'))
  await demo.reload()
  await demo.locator('#storage-status', { hasText: 'Local save could not be read' }).waitFor()
  assert.match(await demo.locator('#storage-status').textContent(), /League plan loaded/u)
  await demo.locator('#nav [data-view="board"]').click()
  assert.match(await demo.locator('.series-score').textContent(), /Cloud9 Kia/u)
  assert.equal(await demo.locator('#decision-title').textContent(), 'Review the openings')
  const cut = []
  for (const width of [320, 365, 390, 720, 980, 1280, 1366, 1440, 1920]) {
    await demo.setViewportSize({ width, height: 900 })
    for (const view of ['league', 'opponent', 'tracker', 'history', 'setup', 'sheet', 'board']) {
      await demo.locator('#nav [data-view="' + view + '"]').click()
      assert.equal(await demo.evaluate(() => document.documentElement.scrollWidth), width, view + ' ' + width)
      await demo.evaluate(() => document.fonts.ready)
      const words = await demo.evaluate(cutWords)
      if (words.length) cut.push(view + ' ' + width + ': ' + words.join(' '))
      const wide = await demo.evaluate(wideTables)
      if (wide.length && width > 360) cut.push(view + ' ' + width + ': table wider than its card: ' + wide.join(', '))
      const holes = await demo.evaluate(emptyPlaces)
      if (holes.length) cut.push(view + ' ' + width + ': empty place beside ' + holes.join(', '))
      const crowded = await demo.evaluate(crowdedText)
      if (crowded.length) cut.push(view + ' ' + width + ': ' + crowded.join(', '))
      // An iPhone draws a bare arrow sign as a blue picture. The mark U+FE0E behind the sign asks for the plain one.
      const pictures = await demo.evaluate(() => document.body.textContent.match(/[\p{Emoji}--[0-9#*\u00a9\u00ae\u2122]](?!\ufe0e)/gv) ?? [])
      if (pictures.length) cut.push(view + ' ' + width + ': an iPhone draws a picture for ' + pictures.join(' '))
      // Safari counts the hidden end of a long choice as page width, unless the list paints only inside its own box
      const open = await demo.evaluate(() => [...document.querySelectorAll('select')].filter(list => !/paint|strict|content/u.test(getComputedStyle(list).contain)).length)
      if (open) cut.push(view + ' ' + width + ': ' + open + ' lists can make the page wider in Safari')
    }
  }
  assert.deepEqual(cut, [], 'no word is cut in two, every table fits its card, no card has an empty place beside it, and no text is cut or crowded')
  // Safari on a Mac gives a list no inner space and lets it be 18 pixels high. Only a set height counts there. This puts that rule on the page.
  const thin = []
  const heights = () => demo.evaluate(() => [...document.querySelectorAll('select')].filter(list => list.checkVisibility()).map(list => (list.id || 'list') + ' ' + Math.round(list.getBoundingClientRect().height)))
  await demo.setViewportSize({ width: 1440, height: 950 })
  const shown = {}
  for (const mac of [false, true]) {
    if (mac) await demo.evaluate(() => {
      const rule = new CSSStyleSheet()
      rule.replaceSync('select { min-height: 18px !important; padding: 0 !important; line-height: normal !important }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, rule]
    })
    for (const view of ['league', 'opponent', 'tracker', 'history', 'setup', 'sheet', 'board']) {
      await demo.locator('#nav [data-view="' + view + '"]').click()
      const now = await heights()
      if (!mac) shown[view] = now
      else if (String(now) !== String(shown[view])) thin.push(view + ': ' + shown[view] + ' became ' + now)
    }
  }
  assert.ok(Object.values(shown).flat().length > 3, 'the screens have lists to measure: ' + JSON.stringify(shown))
  assert.deepEqual(thin, [], 'each list keeps its height in Safari on a Mac')
  await demo.evaluate(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.slice(0, -1) })
  results.push('Each list keeps its height under the rule of Safari on a Mac, in seven screens')
  // Safari gives no focus to a button that a mouse presses. This does the same. The part that gets the focus next shows no frame then, and a key brings the frame back.
  const safari = await browser.newContext({ viewport: { width: 1440, height: 950 }, serviceWorkers: 'block' })
  const press = await safari.newPage()
  await press.goto(base, { waitUntil: 'networkidle' })
  await press.evaluate(() => document.addEventListener('mousedown', event => event.preventDefault(), true))
  const frame = () => press.evaluate(() => document.activeElement.id + ' ' + getComputedStyle(document.activeElement).outlineStyle)
  await press.locator('#files').click()
  assert.equal(await frame(), 'modal-title none', 'a mouse press leaves no frame in Safari')
  await press.keyboard.press('Escape')
  assert.equal(await frame(), 'files solid', 'a key brings the frame back')
  await safari.close()
  results.push('A heading that gets the focus after a mouse press shows no frame in Safari, and a key brings the frame back')
  await demo.setViewportSize({ width: 1440, height: 950 })
  results.push('No word is cut in two, every table fits its card and no card has an empty place beside it, in seven screens and nine widths')
  // An iPhone zooms in on a box with small letters and stays zoomed. The page stops that there, and only there. The letters keep their size when a phone lies on its side.
  for (const [name, userAgent] of [['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'], ['other', undefined]]) {
    const pocket = await browser.newContext({ viewport: { width: 390, height: 664 }, serviceWorkers: 'block', ...(userAgent ? { userAgent } : {}) })
    const hand = await pocket.newPage()
    await hand.goto(base, { waitUntil: 'networkidle' })
    const seen = await hand.evaluate(() => ({ view: document.querySelector('meta[name="viewport"]').content, letters: getComputedStyle(document.documentElement).textSizeAdjust }))
    assert.equal(seen.view.includes('maximum-scale=1'), name === 'iPhone', name + ': ' + seen.view)
    assert.equal(seen.letters, '100%', name + ': the browser may change the size of the letters')
    await pocket.close()
  }
  results.push('The page asks Safari on an iPhone, and no other browser, not to zoom in on a box, and asks every phone to leave the letters at their size')
  await demo.locator('#files').click()
  await demo.getByRole('button', { name: 'Load Game 3 practice', exact: true }).click()
  results.push('Retry after blocked bundle, optional pictures omitted and corrupt stored model')
  for (const width of [320, 365, 390, 720, 780, 900, 980, 1280, 1440, 1920]) {
    await demo.setViewportSize({ width, height: width === 1280 ? 720 : 950 })
    for (const view of ['history', 'setup', 'sheet', 'board']) {
      await demo.locator('#nav [data-view="' + view + '"]').click()
      assert.equal(await demo.evaluate(() => document.documentElement.scrollWidth), width, view + ' ' + width)
      assert.deepEqual(await demo.evaluate(tightControls), [], view + ' ' + width + ': controls stand at least 12 px apart')
    }
    if (width === 1280) {
      await checkLook(demo)
      for (const id of ['#decision-title', '.fold-panel.decisive']) {
        assert.ok(await demo.locator(id).evaluate(node => node.getBoundingClientRect().bottom <= innerHeight))
      }
      await demo.screenshot({ path: resolve(output, 'board-720.png') })
    }
  }
  await demo.setViewportSize({ width: 1440, height: 950 })
  await demo.emulateMedia({ media: 'print' })
  // Restore automatic media selection for the later PDF capture.
  await demo.emulateMedia({ media: null })
  results.push('The Versus look holds on every width, with the champion pictures blocked, and on paper')
  await demo.locator('#right-blue').click()
  assert.equal(await demo.locator('.decisive.new-reply').getAttribute('id'), 'panel-blue-second')
  await demo.locator('#right-first').click()
  await demo.locator('#swap-pick').click()
  assert.equal(await demo.locator('.decisive,.regraded').count(), 0)
  await demo.locator('#review-all').click()
  await demo.getByRole('dialog').getByRole('checkbox').check()
  await demo.getByRole('button', { name: 'Confirm all four panels' }).click()
  assert.deepEqual(await demo.locator('.regraded').evaluateAll(nodes => nodes.map(n => n.id)), ['panel-blue-first', 'panel-red-first'])
  await demo.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' })
  await demo.locator('[data-action=undo-swap]').click()
  assert.equal(await demo.locator('.decisive').evaluate(node => getComputedStyle(node, '::after').animationName), 'none')
  await demo.locator('#holder-away').click()
  await demo.locator('#panel-red-second').click()
  await demo.locator('.best-card [data-action=edit-card]').click()
  await demo.getByLabel('Coach grade').fill('5')
  await demo.getByRole('button', { name: 'Save opening card' }).click()
  assert.equal(await demo.locator('#decision-title').textContent(), 'Review the openings')
  await demo.getByRole('button', { name: 'Confirm panel review' }).click()
  await demo.keyboard.press('Escape')
  await demo.locator('#nav [data-view="sheet"]').click()
  assert.deepEqual(await demo.locator('.handout-branches tbody tr td:last-child strong').allTextContents(), ['8', '9', '5', '9'])
  results.push('Ten responsive widths, motion and forced colors, original-ledger 6 to 5 sensitivity on the sheet')
  await demo.emulateMedia({ forcedColors: 'none' })
  await demo.locator('#nav [data-view="board"]').click()
  await demo.locator('#right-blue').click()
  for (const side of ['red-first', 'red-second']) {
    await demo.locator('#panel-' + side).click()
    const drawer = demo.getByRole('dialog')
    const cards = drawer.locator('.response-card [data-action=edit-card]')
    const total = await cards.count()
    assert.ok(total > 0)
    for (let index = 0; index < total; index++) {
      await cards.first().click()
      await drawer.locator('[data-action=delete-card]').click()
    }
    const gaps = drawer.locator('[name=gap]')
    assert.equal(await gaps.count(), 2)
    for (const gap of await gaps.all()) await gap.check()
    await drawer.getByRole('button', { name: 'Confirm panel review' }).click()
    await demo.keyboard.press('Escape')
  }
  assert.equal(await demo.locator('#decision-title').textContent(), 'No safe opening')
  assert.match(await demo.locator('.decision-callout').textContent(), /Harbor Club can force a gap by taking blue side/)
  assert.deepEqual(await demo.locator('.reply-option small').allTextContents(), ['Gap either way', 'Gap either way'])
  assert.doesNotMatch(await demo.locator('.board-layout').textContent(), /Our best case|Cloud9 chooses/)
  await demo.screenshot({ path: resolve(output, 'forced-gap.png'), fullPage: true })
  await demo.locator('#nav [data-view="sheet"]').click()
  const gapSheet = await demo.locator('.paper').last().textContent()
  assert.match(gapSheet, /No safe opening.*Red · First or Red · Second.*0\/9/su)
  assert.doesNotMatch(gapSheet, /Our best case|Cloud9 chooses/)
  const gapFile = await demo.pdf({ path: resolve(output, 'forced-gap.pdf'), preferCSSPageSize: true })
  assert.equal((gapFile.toString('latin1').match(/\/Type\s*\/Page\b/gu) ?? []).length, 1)
  results.push('Remove both red openings, confirm every gap and identify the forcing blue right on screen and paper')

  // A new visitor: the way to the board is on the first screen, each reviewed panel leads to the next one, and the answer comes first on a phone.
  const guestContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const guest = await guestContext.newPage()
  await guest.goto(base, { waitUntil: 'networkidle' })
  const hidden = []
  for (const [width, height] of [[1280, 720], [1280, 800], [1366, 768], [1440, 900], [1536, 730], [1920, 945], [1024, 768], [768, 1024], [390, 844]]) {
    await guest.setViewportSize({ width, height })
    const bottom = await guest.locator('.league-actions .accent').evaluate(node => node.getBoundingClientRect().bottom)
    if (bottom > height) hidden.push(`${width}x${height}: ${Math.round(bottom)}`)
  }
  assert.deepEqual(hidden, [], 'the button to the board is on the first screen')
  await guest.locator('.league-actions .accent').click()
  const answerFirst = () => guest.evaluate(() => document.querySelector('.decision-pane').getBoundingClientRect().top < document.querySelector('.map-wrap').getBoundingClientRect().top)
  assert.equal(await answerFirst(), false, 'the cards stand first on a phone while they need a review')
  // Read the place of a button before the test tool scrolls to it
  const inSight = name => guest.evaluate(text => { const button = [...document.querySelectorAll('dialog button')].find(item => item.textContent.trim() === text); const box = button?.getBoundingClientRect(); return Boolean(box && box.top >= 0 && box.bottom <= innerHeight) }, name)
  await guest.locator('#panel-blue-first').click()
  for (const next of ['Blue side, second pick', 'Red side, first pick', 'Red side, second pick']) {
    await guest.getByRole('button', { name: 'Confirm panel review' }).click()
    assert.equal(await inSight('Next panel: ' + next), true, 'the way to the next panel is in sight after a review')
    await guest.getByRole('button', { name: 'Next panel: ' + next }).click()
    assert.equal(await guest.evaluate(() => [document.querySelector('dialog'), ...document.querySelectorAll('dialog *')].every(part => part.scrollTop === 0)), true, 'the next panel opens at its top')
    assert.equal((await guest.locator('#modal-title').textContent()).trim().toLowerCase(), next.toLowerCase())
  }
  await guest.getByRole('button', { name: 'Confirm panel review' }).click()
  assert.equal(await inSight('See the answer'), true, 'the way to the answer is in sight after the last review')
  await guest.getByRole('button', { name: 'See the answer' }).click()
  assert.equal(await guest.getByRole('dialog').count(), 0)
  assert.equal(await guest.locator('#decision-title').textContent(), 'First pick')
  assert.equal(await answerFirst(), true, 'the answer stands first on a phone when all four panels are reviewed')
  await guest.locator('[data-view="setup"]').first().click()
  await guest.locator('[name=verified]').uncheck()
  await guest.locator('form[data-form="setup"] button[type=submit]').click()
  assert.match(await guest.locator('#status').textContent(), /not marked as verified/)
  await guest.setViewportSize({ width: 1280, height: 800 })
  await guest.locator('[data-view="opponent"]').first().click()
  await guest.locator('[data-action="load-series"]').last().click()
  assert.equal(await guest.evaluate(() => scrollY), 0, 'a loaded series opens at the top of the board')
  await guestContext.close()
  results.push('A new visitor finds the board on the first screen, goes from panel to panel, reads the answer first on a phone and is told about unverified rules')

  // The two answers of the page on phones. The round sign covers no number and no word, and no champion name breaks in two after the review.
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const phone = await phoneContext.newPage()
  await phone.goto(base, { waitUntil: 'networkidle' })
  const spoiled = []
  const phoneWidths = [320, 344, 360, 375, 390, 412, 430]
  for (const width of phoneWidths) {
    await phone.setViewportSize({ width, height: 844 })
    const under = await phone.evaluate(() => {
      const sign = document.querySelector('.versus-badge').getBoundingClientRect()
      const [x, y, reach] = [sign.left + sign.width / 2, sign.top + sign.height / 2, sign.width / 2 + 8]
      return [...document.querySelectorAll('.versus-side :is(.small-label, .versus-count b, .versus-games, .versus-won)')].filter(node => {
        const range = document.createRange()
        range.selectNodeContents(node)
        const boxes = node.matches('.versus-won') ? [node.getBoundingClientRect()] : [...range.getClientRects()]
        return boxes.some(box => Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom)) < reach)
      }).map(node => node.textContent)
    })
    if (under.length) spoiled.push(width + ': the round sign covers ' + under.join(', '))
  }
  await phone.locator('.brand').click()
  assert.equal(await phone.locator('#nav [aria-current="page"]').textContent(), 'League', 'the name at the top opens the first screen')
  await phone.locator('#nav [data-view="board"]').click()
  await phone.locator('#review-all').click()
  await phone.getByRole('dialog').getByRole('checkbox').check()
  await phone.getByRole('button', { name: 'Confirm all four panels' }).click()
  // After the review the handout is the next step. On a phone its button was hidden.
  for (const width of [360, 390, 1280]) {
    await phone.setViewportSize({ width, height: 844 })
    assert.ok(await phone.locator('.board-foot').getByRole('button', { name: /Open handout/ }).isVisible(), 'the handout button shows at ' + width)
  }
  for (const names of ['', 'Aurelion Sol + Renata Glasc']) {
    if (names) await phone.locator('.opening-line > span:last-child').evaluateAll((lines, names) => { for (const line of lines) line.textContent = names }, names)
    for (const width of [...phoneWidths, 480, 640, 720, 768, 980, 1100, 1280, 1440, 1920]) {
      await phone.setViewportSize({ width, height: 844 })
      const words = await phone.evaluate(cutWords)
      if (words.length) spoiled.push(width + ': ' + words.join(' ') + ' cut in two')
      assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), width, 'the reviewed board at ' + width)
    }
  }
  assert.deepEqual(spoiled, [], 'on phones no name is cut in two and nothing hides behind the round sign')
  await phoneContext.close()
  results.push('After the review no champion name is cut in two at sixteen widths, and the round sign covers nothing at seven phone widths')

  const emptyStorage = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  emptyStorage.on('request', request => requests.add(request.url()))
  const realSeriesPage = await emptyStorage.newPage()
  realSeriesPage.on('pageerror', error => pageErrors.push(error.message))
  await realSeriesPage.goto(base, { waitUntil: 'networkidle' })
  const initialText = await realSeriesPage.locator('body').textContent()
  assert.match(initialText, /Cloud9 Kia/u)
  assert.doesNotMatch(initialText, /\b(?:practice|invented|sample|demo)\b/iu)
  await realSeriesPage.locator('#nav [data-view="board"]').click()
  const earlierPlanTitle = await realSeriesPage.locator('.case-line').textContent()
  await realSeriesPage.locator('#nav [data-view="history"]').click()
  await realSeriesPage.locator('#loader summary').click()
  await realSeriesPage.getByLabel('Our team').selectOption({ label: 'Team Liquid Alienware' })
  assert.ok(await realSeriesPage.locator('#loader tbody tr').count() > 0)
  await realSeriesPage.locator('#loader tbody button').first().click()
  assert.match(await realSeriesPage.locator('.series-score').textContent(), /Team Liquid Alienware/u)
  assert.doesNotMatch(await realSeriesPage.locator('#decision-title').textContent(), /error|repair/iu)
  assert.equal(await realSeriesPage.locator('#board-status').textContent(), 'Series loaded. Review the openings and confirm them.')
  await realSeriesPage.locator('#undo').click()
  assert.equal(await realSeriesPage.locator('.case-line').textContent(), earlierPlanTitle)
  assert.match(await realSeriesPage.locator('.series-score').textContent(), /Cloud9 Kia/u)
  results.push('Fresh profile starts on real data; Ledger loads a Team Liquid series and Undo restores the prior plan')
  // A team of 2025 with no 2026 panel, and a series far down its list.
  await realSeriesPage.locator('#nav [data-view="history"]').click()
  if (!await realSeriesPage.getByLabel('Our team').isVisible()) await realSeriesPage.locator('#loader summary').click()
  await realSeriesPage.getByLabel('Our team').selectOption({ label: 'T1' })
  assert.equal(await realSeriesPage.locator('#loader tbody tr').count(), 12)
  await realSeriesPage.getByRole('button', { name: /^Show all \d+ series$/ }).click()
  const ofT1 = await realSeriesPage.locator('#loader tbody tr').count()
  assert.ok(ofT1 > 12, 'the whole list of T1')
  assert.equal(await realSeriesPage.evaluate(() => document.activeElement?.dataset.action), 'load-series', 'the focus goes to the first new row')
  await realSeriesPage.locator('#loader tbody button').last().click()
  assert.match(await realSeriesPage.locator('.series-score').textContent(), /T1/u)
  assert.equal(await realSeriesPage.locator('#board-status').textContent(), 'Series loaded. Review the openings and confirm them.')
  await realSeriesPage.locator('#undo').click()
  assert.match(await realSeriesPage.locator('.series-score').textContent(), /Cloud9 Kia/u)
  results.push('Ledger shows all ' + ofT1 + ' series of T1, a team with no 2026 panel, and loads the last one')
  await realSeriesPage.locator('#nav [data-view="setup"]').click()
  await realSeriesPage.getByLabel('Our team').fill(seriesOurTeam)
  await realSeriesPage.getByLabel('Opponent').fill(seriesOpponent)
  await realSeriesPage.getByRole('button', { name: 'Save event settings' }).click()
  await realSeriesPage.locator('#nav [data-view="opponent"]').click()
  await realSeriesPage.locator('#opponent-select').selectOption({ label: seriesOpponent })
  await realSeriesPage.locator('.series-panel button[data-action="load-series"]').first().click()
  assert.equal(await realSeriesPage.locator('.series-score').count(), 1, 'Load opens the board for a team without a 2026 panel')
  assert.equal(await realSeriesPage.locator('.series-score .scoreline > span').first().textContent(), seriesOurTeam)
  assert.doesNotMatch(await realSeriesPage.locator('#status').textContent(), /error|Our team must be one of the teams in the series/u)
  assert.equal(await realSeriesPage.locator('#board-status').textContent(), 'Series loaded. Review the openings and confirm them.')
  results.push('A real series loads for a team without a 2026 panel, and that team stays ours')
  await emptyStorage.close()

  const viewsContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const viewsPage = await viewsContext.newPage()
  const viewsRequests = new Set()
  const viewsErrors = []
  const viewsConsoleErrors = []
  const viewsFailedRequests = []
  const viewAssertions = []
  const verifyView = (condition, message) => {
    viewAssertions.push(message)
    assert.ok(condition, message)
  }
  viewsContext.on('request', request => viewsRequests.add(request.url()))
  viewsContext.on('requestfailed', request => viewsFailedRequests.push(request.url()))
  viewsPage.on('pageerror', error => viewsErrors.push(error.message))
  viewsPage.on('console', message => {
    if (message.type() === 'error') viewsConsoleErrors.push(message.text())
  })
  await viewsPage.goto(base, { waitUntil: 'networkidle' })
  const headline = 'In LCS 2026 the red side had first pick in 139 of 205 games. Blue won 59% of games.'
  verifyView(await viewsPage.locator('#nav [aria-current="page"]').getAttribute('data-view') === 'league', 'Fresh profile opens on League')
  verifyView((await viewsPage.locator('#main-title').textContent()).trim() === headline, 'League title matches its data headline')
  const caution = viewsPage.locator('.caution')
  verifyView(await caution.isVisible(), 'League caution is visible')
  verifyView((await caution.textContent()).trim() === 'These rates mix two things: the side, and how strong the team on it is. The team that won the last game is often the stronger one, and it usually ends up on blue. The results by previous game below are a fairer comparison. They do not prove a cause.', 'League caution text is exact')
  const holderTable = viewsPage.locator('.league-tables table').filter({ hasText: 'Results by side and pick order, after a loss and after a win' })
  const holderRows = await holderTable.locator('tbody tr').evaluateAll(rows => rows.map(row => ({
    league: row.querySelector('th')?.textContent?.trim(),
    result: row.querySelectorAll('th')[1]?.textContent?.trim()
  })))
  verifyView(holderRows.length === leagues2026.length * 2, 'Holder results show two rows per 2026 league')
  for (const name of leagues2026) {
    verifyView(holderRows.filter(row => row.league === name).length === 2, name + ' holder results have two rows')
  }
  const favicon = await fetch(base + 'favicon.ico')
  verifyView(favicon.status === 200 && favicon.headers.get('content-type') === 'image/x-icon', 'Favicon is served with its image type')
  // The stylesheets must parse and apply: a broken block leaves the page with no styles.
  const styled = await viewsPage.evaluate(() => {
    const title = getComputedStyle(document.querySelector('#main-title'))
    return { rules: [...document.styleSheets].reduce((sum, sheet) => sum + sheet.cssRules.length, 0), size: parseFloat(title.fontSize), color: title.color }
  })
  verifyView(styled.rules > 50, 'Stylesheets parsed with ' + styled.rules + ' rules')
  verifyView(styled.size >= 28 && styled.color !== 'rgb(0, 0, 0)', 'League title has its own style')
  // The 50 percent line stays behind the number of each bar: the number looks the same with and without the line.
  const barNumbers = viewsPage.locator('.bar-value')
  const pictures = async () => {
    const list = []
    for (let index = 0; index < await barNumbers.count(); index++) list.push(await barNumbers.nth(index).screenshot())
    return list
  }
  const withLine = await pictures()
  const noLine = await viewsPage.addStyleTag({ content: '.bars::before { border-color: transparent !important; }' })
  const withoutLine = await pictures()
  await noLine.evaluate(style => style.remove())
  verifyView(withLine.length >= 8, 'The chart shows a number on each bar')
  const crossed = withLine.flatMap((picture, index) => picture.equals(withoutLine[index]) ? [] : [index + 1])
  verifyView(crossed.length === 0, 'The 50 percent line runs through no bar number, crossed: ' + crossed.join(', '))
  // Bars that stand beside each other share one base line, also where a long heading breaks into two lines.
  const chartSize = viewsPage.viewportSize(), uneven = []
  for (const width of [320, 390, 768, 1024, 1280, 1366, 1440, 1500, 1536, 1600, 1920]) {
    await viewsPage.setViewportSize({ width, height: 900 })
    const groups = await viewsPage.locator('.side-chart .bar-group').evaluateAll(list => list.map(group => ({ left: Math.round(group.getBoundingClientRect().left), base: Math.round(group.querySelector('.bar-stack').getBoundingClientRect().bottom) })))
    let row = []
    for (const group of [...groups, null]) {
      if (group && (row.length === 0 || group.left > row.at(-1).left)) { row.push(group); continue }
      if (new Set(row.map(item => item.base)).size > 1) uneven.push(width + ': ' + row.map(item => item.base).join(' '))
      row = [group]
    }
  }
  await viewsPage.setViewportSize(chartSize)
  verifyView(uneven.length === 0, 'The bars of a row share one base line, uneven at ' + uneven.join(' | '))
  await viewsPage.screenshot({ path: resolve(output, 'league-view.png'), fullPage: true })

  await viewsPage.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  const viewsAxe = () => viewsPage.evaluate(async () => {
    const result = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })
    return result.violations.map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => node.target.join(' ')) }))
  })
  for (const viewName of ['league', 'opponent', 'board', 'tracker', 'history', 'setup', 'sheet']) {
    const tab = viewsPage.locator('#nav [data-view="' + viewName + '"]')
    await tab.click()
    if (['league', 'opponent', 'tracker'].includes(viewName)) {
      accessibility['view-' + viewName] = await viewsAxe()
      assert.deepEqual(accessibility['view-' + viewName], [], viewName + ' view has no axe violations')
    }
    verifyView(await viewsPage.locator('#nav [aria-current="page"]').getAttribute('data-view') === viewName,
      'Navigation selects ' + viewName)
    verifyView(await tab.getAttribute('aria-current') === 'page', viewName + ' tab exposes current page')
  }

  await viewsPage.locator('#nav [data-view="opponent"]').click()
  await viewsPage.getByLabel('Opponent').selectOption({ label: 'LYON' })
  verifyView((await viewsPage.locator('.opponent-summary').textContent()).includes('59'), 'LYON panel shows 59 games')
  await viewsPage.screenshot({ path: resolve(output, 'opponent-view.png'), fullPage: true })

  await viewsPage.locator('#nav [data-view="tracker"]').click()
  const roleBefore = await viewsPage.locator('.role-card').textContent()
  let bannedChampion = ''
  for (let position = 0; position < 6; position++) {
    const picker = viewsPage.locator('#tracker-step-select-' + position)
    const champion = await picker.locator('option').nth(1).getAttribute('value')
    verifyView(Boolean(champion), 'Tracker offers a champion at step ' + (position + 1))
    if (position === 0) bannedChampion = champion
    await picker.selectOption(champion)
  }
  verifyView((await viewsPage.locator('.role-card').textContent()) !== roleBefore, 'Role counts change as bans are chosen')
  const trackerSize = viewsPage.viewportSize(), tight = []
  for (const width of [320, 390, 768, 1366, 1920]) {
    await viewsPage.setViewportSize({ width, height: 900 })
    const space = await viewsPage.locator('.tracker-controls').evaluate(row => row.nextElementSibling.getBoundingClientRect().top - row.getBoundingClientRect().bottom)
    if (space < 12) tight.push(width + ': ' + space + ' px')
  }
  await viewsPage.setViewportSize(trackerSize)
  verifyView(tight.length === 0, 'The first pick box stands clear of the draft order below it, too close at ' + tight.join(', '))
  await viewsPage.screenshot({ path: resolve(output, 'tracker-view.png'), fullPage: true })
  await viewsPage.locator('#tracker-step-select-6').evaluate((select, champion) => {
    select.add(new Option('Banned choice', champion))
    select.value = champion
    select.dispatchEvent(new Event('change', { bubbles: true }))
  }, bannedChampion)
  verifyView(await viewsPage.locator('.tracker-feedback').textContent() === 'Banned earlier in this game',
    'A banned champion is refused with a visible reason')
  verifyView(await viewsPage.locator('.tracker-step.done').count() === 6, 'Refused pick does not advance the tracker')

  await viewsPage.setViewportSize({ width: 390, height: 844 })
  for (const viewName of ['league', 'opponent', 'board', 'tracker', 'history', 'setup', 'sheet']) {
    await viewsPage.locator('#nav [data-view="' + viewName + '"]').click()
    const size = await viewsPage.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }))
    verifyView(size.width === size.scroll, viewName + ' has no horizontal page scroll at 390 pixels')
    const shortest = await viewsPage.evaluate(() => Math.min(...Array.from(document.querySelectorAll('button'))
      .filter(button => button.getClientRects().length).map(button => button.getBoundingClientRect().height)))
    verifyView(shortest >= 44, viewName + ' buttons are at least 44 pixels high')
    if (viewName === 'league') for (const width of [320, 360, 390, 430]) {
      await viewsPage.setViewportSize({ width, height: 844 })
      const [blue, red] = await viewsPage.locator('.versus-side .small-label').evaluateAll(labels => labels.map(label => {
        const words = document.createRange()
        words.selectNodeContents(label)
        const { left, right, height } = words.getBoundingClientRect()
        return { left, right, height: Math.round(height) }
      }))
      verifyView(blue.height === red.height, 'Both side labels have the same number of lines at ' + width + ' pixels: ' + blue.height + ' and ' + red.height)
      verifyView(blue.right <= width / 2 && red.left >= width / 2 + 16, 'Both side labels stay clear of the middle line at ' + width + ' pixels: ' + blue.right + ' and ' + red.left)
    }
    await viewsPage.setViewportSize({ width: 390, height: 844 })
  }

  await viewsPage.locator('#nav [data-view="board"]').click()
  await viewsPage.locator('#panel-red-first').click()
  const editor = viewsPage.getByRole('dialog')
  await editor.getByRole('button', { name: /Add card/u }).click()
  await editor.getByLabel('Card name').fill('League grade check')
  await editor.getByLabel('Why prepare this line?').fill('Use current team data for this opening.')
  await editor.locator('select[name="pick-0"]').selectOption({ index: 1 })
  const gradeHint = editor.locator('#grade-hint')
  await gradeHint.getByRole('button', { name: /^Use [1-9]$/u }).waitFor()
  verifyView(/^The data suggests [1-9] of 9\./u.test(await gradeHint.textContent()), 'Card editor displays a grade hint')
  const suggestedGrade = await gradeHint.locator('button[data-action="use-suggestion"]').getAttribute('data-grade')
  await gradeHint.getByRole('button', { name: /^Use [1-9]$/u }).click()
  verifyView(await editor.getByLabel('Coach grade').inputValue() === suggestedGrade, 'Use applies the suggested grade')
  verifyView(await editor.locator('#grade-inputs li').count() > 0, 'Grade explanation lists its input facts')
  verifyView(/^Every champion starts at 5\. /u.test(await editor.locator('#grade-inputs li').first().textContent()), 'Grade explanation says where the grade starts')
  verifyView((await editor.locator('#grade-inputs li').allTextContents()).slice(1).every(line => /, (under \d+( games|%)|\d+% or more|\d+% to \d+%) · (0|[+-]\d)$/u.test(line)), 'Each fact says its limit and how many points it gives')
  await editor.getByRole('button', { name: 'Save opening card' }).click()
  verifyView((await editor.textContent()).includes('League grade check'), 'Suggested grade card saves')
  await viewsPage.keyboard.press('Escape')
  await viewsPage.locator('#nav [data-view="tracker"]').click()
  await viewsPage.getByRole('button', { name: 'Clear the draft' }).click()
  for (let position = 0; position < 20; position++) {
    const picker = viewsPage.locator('#tracker-step-select-' + position)
    const champion = await picker.locator('option').nth(1).getAttribute('value')
    verifyView(Boolean(champion), 'Tracker can fill draft position ' + (position + 1))
    await picker.selectOption(champion)
  }
  verifyView(await viewsPage.locator('#tracker-winner').count() === 1, 'Complete draft offers a winner selection')
  await viewsPage.locator('#tracker-winner').selectOption('home')
  await viewsPage.getByRole('button', { name: 'Record as Game 3' }).click()
  const recordedGame = viewsPage.locator('#record-game-3')
  verifyView(await recordedGame.locator('.game-calls p').count() === 2, 'Recorded game has both teams of picks')
  verifyView((await recordedGame.textContent()).includes('Recorded bans:'), 'Recorded game keeps all bans')
  await viewsPage.locator('#undo').click()
  verifyView(await viewsPage.locator('#record-game-3').count() === 0, 'Undo removes the recorded game')
  verifyView(viewsErrors.length === 0, 'New views produce no browser errors')
  verifyView(viewsConsoleErrors.length === 0, 'New views produce no console errors')
  verifyView(viewsFailedRequests.length === 0, 'New views produce no failed requests')
  verifyView([...viewsRequests].every(url => url.startsWith(base)), 'New views make no requests to another origin')
  results.push('League, opponent and tracker views, grade hint, mobile layout (' + viewAssertions.length + ' assertions)')
  await viewsContext.close()

  await checkWebHost(browser)
  results.push('On a web host that redirects index.html the app opens on the second visit, after a reload and with no network, and the host answers an unknown address')

  await check.close()
  assert.deepEqual([...requests].filter(url => !url.startsWith(base)), [])
  assert.deepEqual(pageErrors, [])
} finally {
  report = {
    build: JSON.parse(await readFile('dist/build.json', 'utf8')).buildId,
    browser: browser?.version(),
    completed: results,
    accessibility,
    viewport,
    requests: requests.size,
    externalRequests: [...requests].filter(url => !url.startsWith(base)),
    pageErrors
  }
  await writeFile(resolve(output, 'browser-check.json'), JSON.stringify(report, null, 2) + '\n')
  process.stdout.write(JSON.stringify(report, null, 2) + '\n')
  await browser?.close()
  if (server?.exitCode === null && !server.killed) {
    const closed = once(server, 'exit')
    server.kill()
    await closed
  }
}
