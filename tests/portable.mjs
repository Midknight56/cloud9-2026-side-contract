// This check runs only against the isolated extraction made by scripts/portable.py.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile, writeFile, rename } from 'node:fs/promises'
import { resolve, dirname, basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const root = resolve(process.argv[2])
assert.equal(dirname(root), resolve('test-results', JSON.parse(await readFile('package.json', 'utf8')).version))
assert.ok(basename(root).startsWith('portable check '))
assert.ok((await readFile(resolve(root, 'dist/favicon.ico'))).length > 0)
const worker = resolve(root, 'dist/sw.js')
const released = await readFile(worker, 'utf8')
const { buildId } = JSON.parse(await readFile(resolve(root, 'dist/build.json')))
const url = 'http://127.0.0.1:43794/'
const child = spawn(process.env.ComSpec, ['/d', '/c', 'run.cmd', '43794'], {
  cwd: root, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'],
  env: { ...process.env, SIDE_CONTRACT_STOP_ON_EOF: '1' }
})
const ended = once(child, 'exit')
let browser
try {
  const start = await Promise.race([
    once(child.stdout, 'data', { signal: AbortSignal.timeout(10000) }),
    ended.then(() => { throw Error('Portable server did not start') })
  ])
  assert.ok(start[0].toString().includes(url))
  assert.equal((await fetch(url + 'runtime/node.exe')).status, 404)
  assert.equal((await fetch(url + 'scripts/serve.mjs')).status, 404)
  assert.match((await fetch(url + 'archivo-900.woff2')).headers.get('content-type'), /font\/woff2/)
  assert.match((await fetch(url + 'c-ahri.webp')).headers.get('content-type'), /image\/webp/)
  const favicon = await fetch(url + 'favicon.ico')
  assert.equal(favicon.status, 200)
  assert.equal(favicon.headers.get('content-type'), 'image/x-icon')
  browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--mute-audio'] })
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const failures = []
  context.on('request', (r) => {
    if (!r.url().startsWith(url) && !r.url().startsWith('file:')) failures.push(r.url())
  })
  const page = await context.newPage()
  page.setDefaultTimeout(9000)
  page.on('pageerror', (e) => failures.push(e.message))
  const title = page.locator('#decision-title')
  const button = (name) => page.getByRole('button', { name, exact: true })
  await page.goto(url)
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  await page.locator('#main-title').waitFor()
  assert.equal(await page.locator('#nav [aria-current="page"]').getAttribute('data-view'), 'league')
  assert.equal((await page.locator('#main-title').textContent()).trim(),
    'In LCS 2026 the red side had first pick in 139 of 205 games. Blue won 59% of games.')
  await page.locator('#nav [data-view="opponent"]').click()
  await page.getByLabel('Opponent').selectOption({ label: 'LYON' })
  assert.match(await page.locator('.opponent-summary').textContent(), /59 games/u)
  await page.locator('#nav [data-view="tracker"]').click()
  assert.equal(await page.locator('.tracker-step').count(), 20)
  for (let position = 0; position < 6; position++) {
    const picker = page.locator('#tracker-step-select-' + position)
    const champion = await picker.locator('option').nth(1).getAttribute('value')
    assert.ok(champion)
    await picker.selectOption(champion)
  }
  assert.equal(await page.locator('.tracker-step.done').count(), 6)
  await page.locator('#nav [data-view="board"]').click()
  assert.match(await page.locator('.series-score').textContent(), /Cloud9 Kia/u)
  assert.equal(await title.textContent(), 'Review the openings')
  await page.locator('#files').click()
  await button('Load Game 3 practice').click()
  assert.equal(await title.textContent(), 'First pick')
  assert.match(await page.locator('.decision-callout').textContent(), /Ember Lynx.*8\/9/)
  await button('Swap the Game 2 pick').click()
  assert.equal(await title.textContent(), 'Review the openings')
  await button('Review all projections').click()
  await page.getByRole('dialog').getByRole('checkbox').check()
  await button('Confirm all four panels').click()
  assert.equal(await title.textContent(), 'Second pick')
  await button('Compare both plans').click()
  const save = page.waitForEvent('download')
  await button('Download handout').click()
  const file = resolve(root, 'comparison.html')
  await (await save).saveAs(file)
  await context.setOffline(true)
  const print = await context.newPage()
  await print.goto(pathToFileURL(file).href)
  assert.match(await print.locator('body').textContent(), /Keep first pick[\s\S]*Keep second pick/)
  await print.close()
  await context.setOffline(false)
  await page.locator('#undo').click()
  await page.locator('#nav button[data-view="board"]').click()
  assert.equal(await title.textContent(), 'First pick')
  await page.locator('#holder-away').click()
  assert.equal(await title.textContent(), 'Answer their choice')
  // Exercise the release's data guards in a fresh profile, preserving the edited upgrade case.
  const guard = await browser.newPage({ reducedMotion: 'reduce' })
  guard.setDefaultTimeout(5000)
  await guard.goto(url)
  await guard.locator('#nav [data-view="board"]').click()
  assert.match(await guard.locator('.series-score').textContent(), /Cloud9 Kia/u)
  assert.equal(await guard.locator('#decision-title').textContent(), 'Review the openings')
  await guard.locator('#files').click()
  await guard.getByRole('button', { name: 'Load Game 3 practice', exact: true }).click()
  await guard.locator('#files').click()
  const upload = guard.locator('#plan-upload')
  const inject = (buffer) => upload.setInputFiles({ name: 'synthetic.json', mimeType: 'application/json', buffer })
  await inject(Buffer.alloc(1_000_001, 32))
  await guard.locator('#dialog-status').filter({ hasText: '1,000,000 bytes' }).waitFor()
  await inject(Buffer.from('{malformed}'))
  await guard.waitForFunction(() => {
    const error = document.querySelector('#dialog-status.error')?.textContent
    return error && !error.includes('1,000,000 bytes')
  })
  await guard.keyboard.press('Escape')
  assert.equal(await guard.locator('#decision-title').textContent(), 'First pick')
  await guard.locator('#nav button[data-view="setup"]').click()
  await guard.locator('input[name="title"]').fill('New series in progress')
  await guard.locator('input[name="patch"]').fill('Pending patch')
  await guard.locator('form[data-form="roster"] button').click()
  assert.equal(await guard.locator('input[name="title"]').inputValue(), 'New series in progress')
  assert.equal(await guard.locator('input[name="patch"]').inputValue(), 'Pending patch')
  await guard.locator('#nav button[data-view="board"]').click()
  const undoSteps = await guard.evaluate(() => {
    for (let i = 0; i < 31; i++) document.querySelector(i % 2 ? '#holder-home' : '#holder-away').click()
    let restored = 0
    while (!document.querySelector('#undo').disabled && restored < 35) {
      document.querySelector('#undo').click()
      restored++
    }
    return restored
  })
  assert.equal(undoSteps, 30)
  assert.equal(await guard.locator('#holder-away').getAttribute('aria-pressed'), 'true')
  const model = await guard.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('side-contract.plan.v1')).model))
  const allowed = Buffer.alloc(1_000_000, 32)
  allowed.write(model)
  await guard.locator('#files').click()
  await inject(allowed)
  await guard.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await guard.locator('#decision-title').textContent(), 'Answer their choice')
  await guard.close()

  const update = () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const change = new Promise((resolve) => {
      registration.addEventListener('updatefound', () => {
        const next = registration.installing
        next.addEventListener('statechange', () => {
          if (['activated', 'redundant'].includes(next.state)) resolve(next.state)
        })
      }, { once: true })
      setTimeout(() => resolve('timed out'), 10000)
    })
    await registration.update()
    return change
  })
  // Force an interrupted update in this temporary extract. The installed release must survive.
  await writeFile(worker, released.replace(buildId, 'interrupted').replace('const assets = [', 'const assets = ["./missing.js",'))
  assert.equal(await update(), 'redundant')
  await context.setOffline(true)
  await page.reload()
  assert.equal(await title.textContent(), 'Answer their choice')
  await context.setOffline(false)
  // A new revision with a missing optional champion picture can still replace the old cache.
  await rename(resolve(root, 'dist/c-ahri.webp'), resolve(root, 'spare.webp'))
  await writeFile(worker, released.replace(buildId, 'without-art'))
  assert.equal(await update(), 'activated')
  await context.setOffline(true)
  await page.reload()
  assert.equal(await title.textContent(), 'Answer their choice')
  assert.equal(await page.evaluate(async () => Boolean(await caches.match('./c-ahri.webp'))), false, 'the missing picture is not cached')
  assert.equal(await page.evaluate(async () => Boolean(await caches.match('./c-aatrox.webp'))), true, 'the other pictures are cached')
  const keys = await page.evaluate(() => caches.keys())
  assert.equal(keys.length, 1)
  assert.ok(keys[0].endsWith('without-art'))
  await context.setOffline(false)
  await rename(resolve(root, 'spare.webp'), resolve(root, 'dist/c-ahri.webp'))
  await writeFile(worker, released)
  assert.equal(await update(), 'activated')
  await context.setOffline(true)
  await page.reload()
  assert.equal(await page.evaluate(async () => Boolean(await caches.match('./c-ahri.webp'))), true, 'the restored picture is cached again')
  assert.equal(await page.locator('#holder-away').getAttribute('aria-pressed'), 'true')
  await page.locator('#nav button[data-view="sheet"]').click()
  assert.deepEqual(await page.locator('.handout-branches tbody tr td:last-child strong').allTextContents(), ['8', '9', '6', '9'])
  assert.deepEqual(failures, [])
  console.log('PASS Windows launcher, 30 Undo steps, file limits, pending setup, standalone handout, installed and interrupted updates, optional champion pictures, offline holder, opponent branches', browser.version(), buildId)
} finally {
  child.stdin.end()
  if (browser) await browser.close()
  assert.equal((await ended)[0], 0)
  await assert.rejects(fetch(url))
}
