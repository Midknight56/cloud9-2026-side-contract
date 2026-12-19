import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const output = resolve('docs/evidence/0.5.0')
const headline = 'In LCS 2026 the red side had first pick in 139 of 205 games. Blue won 59% of games.'
await mkdir(output, { recursive: true })

const probe = createServer()
const port = await new Promise((resolvePort, reject) => {
  probe.once('error', reject)
  probe.listen(0, '127.0.0.1', () => {
    const address = probe.address()
    if (!address || typeof address === 'string') {
      reject(new Error('Could not reserve a local port.'))
      return
    }
    probe.close(error => error ? reject(error) : resolvePort(address.port))
  })
})
const base = 'http://127.0.0.1:' + port + '/'
const checks = []
const verify = (condition, message) => {
  checks.push(message)
  assert.ok(condition, message)
}
let server
let browser
let context

try {
  server = spawn(process.execPath, ['scripts/serve.mjs', String(port)], {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe']
  })
  const started = await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(([code]) => { throw new Error('Evidence server exited with code ' + code) })
  ])
  verify(started[0].toString().includes(base), 'Static server starts on its reserved port')

  browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--mute-audio'] })
  context = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
  const failures = []
  const outside = []
  context.on('request', request => {
    if (!request.url().startsWith(base)) outside.push(request.url())
  })
  const page = await context.newPage()
  page.on('pageerror', error => failures.push(error.message))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('#main-title').waitFor()

  verify(await page.locator('#nav [aria-current="page"]').getAttribute('data-view') === 'league',
    'Fresh profile opens on League')
  verify((await page.locator('#main-title').textContent()).trim() === headline,
    'League shows the real data headline')
  verify(await page.locator('.league-tables h2').count() === 3, 'League shows its three facts tables')
  await page.waitForTimeout(1200)
  await page.screenshot({ path: resolve(output, '01-league.png') })
  await page.screenshot({ path: resolve(output, '01-league-full.png'), fullPage: true })

  await page.locator('#nav [data-view="opponent"]').click()
  await page.getByLabel('Opponent').selectOption({ label: 'LYON' })
  verify((await page.locator('#main-title').textContent()).trim() === 'LYON, 2026',
    'Opponent view selects LYON')
  verify((await page.locator('.opponent-summary').textContent()).includes('59'),
    'LYON panel shows 59 games')
  await page.screenshot({ path: resolve(output, '02-opponent.png') })
  await page.screenshot({ path: resolve(output, '02-opponent-full.png'), fullPage: true })

  await page.locator('#nav [data-view="board"]').click()
  verify(await page.locator('.series-score').textContent().then(text => text.includes('Cloud9 Kia')),
    'Board shows the real default series')
  verify(await page.locator('.fold-panel').count() === 4, 'Default board shows all four opening panels')
  // The coach confirms the review, then the board shows its grades and the decision.
  await page.locator('#review-all').click()
  await page.locator('#modal input[name="confirmed"]').check()
  await page.locator('#modal').getByRole('button', { name: 'Confirm all four panels' }).click()
  await page.locator('#modal').waitFor({ state: 'hidden' })
  verify(!(await page.locator('#main').textContent()).includes('Review the openings'), 'Board shows a decision after the review')
  await page.screenshot({ path: resolve(output, '03-board.png') })

  await page.locator('#nav [data-view="tracker"]').click()
  verify(await page.locator('.tracker-step').count() === 20, 'Tracker shows all 20 draft steps')
  for (let position = 0; position < 6; position++) {
    const picker = page.locator('#tracker-step-select-' + position)
    const champion = await picker.locator('option').nth(1).getAttribute('value')
    verify(Boolean(champion), 'Tracker offers a champion at ban ' + (position + 1))
    await picker.selectOption(champion)
  }
  verify(await page.locator('.tracker-step.done').count() === 6, 'Tracker records the first six bans')
  verify((await page.locator('.tracker-kind').allTextContents()).slice(0, 6).every(kind => kind === 'Ban'),
    'The six selected tracker steps are bans')
  await page.screenshot({ path: resolve(output, '04-tracker.png') })
  await page.locator('#nav [data-view="history"]').click()
  await page.screenshot({ path: resolve(output, '05-ledger.png') })
  await page.locator('#nav [data-view="setup"]').click()
  await page.screenshot({ path: resolve(output, '06-setup.png') })
  await page.locator('#nav [data-view="sheet"]').click()
  await page.screenshot({ path: resolve(output, '07-handout.png') })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#nav [data-view="league"]').click()
  verify((await page.locator('#main-title').textContent()).trim() === headline,
    'Narrow League view shows the same headline')
  verify(await page.evaluate(() => document.documentElement.scrollWidth === 390),
    'Narrow League view has no horizontal page scroll')
  await page.screenshot({ path: resolve(output, '01-league-390.png'), fullPage: true })

  verify(failures.length === 0, 'No browser page errors')
  verify(outside.length === 0, 'No requests leave the local server')
  console.log('PASS', checks.length, 'browser assertions; 5 full page screenshots; Chromium', browser.version())
  for (const name of ['01-league.png', '02-opponent.png', '03-board.png', '04-tracker.png', '05-ledger.png', '06-setup.png', '07-handout.png', '01-league-390.png']) {
    console.log(resolve(output, name))
  }
} finally {
  if (context) await context.close()
  if (browser) await browser.close()
  if (server && server.exitCode === null && server.signalCode === null) {
    const stopped = once(server, 'exit')
    server.kill()
    await stopped
  }
}