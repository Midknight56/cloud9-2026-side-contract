import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const require = createRequire(import.meta.url)
const output = resolve('test-results')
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
  browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] })
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
  const page = await desktop.newPage()
  page.on('pageerror', error => pageErrors.push(error.message))
  desktop.on('request', request => requests.add(request.url()))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => 'serviceWorker' in navigator && navigator.serviceWorker.controller)
  const title = page.locator('#decision-title')
  assert.equal(await title.textContent(), 'First pick')
  assert.match(await page.locator('.decision-callout').textContent(), /Keep first pick\. If Harbor Club takes blue side, Cloud9 opens with Ember Lynx from red side\. Worst prepared grade 8\/9\./u)
  assert.equal(await page.locator('#panel-red-first .panel-grade').textContent(), '8/9')
  await page.screenshot({ path: resolve(output, '01-board-desktop.png'), fullPage: true })
  await page.locator('#right-first').focus()
  await page.keyboard.press('Enter')
  await page.locator('#panel-red-first').focus()
  await page.keyboard.press('Enter')
  const modal = page.getByRole('dialog')
  await modal.getByRole('heading', { name: 'Red side, first pick', exact: true }).waitFor()
  assert.match(await modal.textContent(), /Rift Stag — Projected ban 6/)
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
  assert.match(await page.locator('.paper-note').textContent(), /floor for keeping first pick drops from 8\/9 to 1\/9/u)
  const [before, after] = await page.locator('.paper-takeaway p').allTextContents()
  assert.match(before, /Keep first pick\. If Harbor Club takes blue side, Cloud9 opens with Ember Lynx from red side\. Worst prepared grade 8\/9\./u)
  assert.match(after, /Keep second pick\. If Harbor Club takes red side, Cloud9 opens with Thistle Cat \+ Kettle Drake from blue side\. Worst prepared grade 4\/9\./u)
  const comparison = await page.pdf({ path: resolve(output, 'comparison.pdf'), preferCSSPageSize: true, printBackground: true })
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
  assert.equal(await title.textContent(), 'Play the reply')
  assert.match(await page.locator('#board-status').textContent(), /Harbor Club now has First Selection/u)
  assert.equal(await page.locator('#status').textContent(), '')
  assert.match(await page.locator('.reply-preview').textContent(), /Red · First8Better reply/)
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
  assert.equal(await title.textContent(), 'Play the reply')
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
  await mobile.getByRole('heading', { name: 'Play the reply', exact: true }).waitFor()
  assert.equal(await mobile.locator('#decision-title').textContent(), 'Play the reply')
  assert.equal(await mobile.locator('#panel-red-first .panel-grade').textContent(), '8/9')
  await mobile.screenshot({ path: resolve(output, '05-board-touch.png'), fullPage: true })
  await mobile.locator('#panel-red-first').tap()
  await mobile.getByRole('button', { name: 'Edit this projection' }).tap()
  await mobile.getByLabel('Scenario name').fill('Squeeze rehearsal')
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
  await page.locator('#nav button[data-view="history"]').click()
  accessibility.history = await axe()
  await page.locator('#nav button[data-view="setup"]').click()
  accessibility.setup = await axe()
  await page.locator('#nav button[data-view="sheet"]').click()
  accessibility.handout = await axe()
  assert.deepEqual(Object.values(accessibility).flat(), [])
  results.push('Axe WCAG 2A, 2AA and 2.1AA checks across all five surfaces')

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
  assert.equal(await title.textContent(), 'Play the reply')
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
