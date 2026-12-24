// Gallery pictures and thumbnail: real screens of the built app. Run: node docs/film/gallery.mjs <outDir>
// Pictures 12 and 13 (the rule text and the outside check) are file views made by the film kit and are kept as they are.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')

const OUT = process.argv[2]
fs.mkdirSync(path.join(OUT, 'gallery'), { recursive: true })
// The real draft of Game 3 of Cloud9 against LYON on 3 October 2026: the game that the board prepares.
const league = JSON.parse(fs.readFileSync('public-data/league.json', 'utf8'))
const series = league.series.find((s) => s.d === '2026-10-03' && s.t.map((t) => league.teams[t]).sort().join() === 'Cloud9 Kia,LYON')
const draft = series.g.find((g) => g.n === 3).a.map(([, , champion]) => league.champions[champion].id)
const port = 19851
const server = spawn(process.execPath, ['scripts/serve.mjs', String(port)], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
await once(server.stdout, 'data')
const base = `http://127.0.0.1:${port}/`
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu'] })
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
const page = await context.newPage()
const shot = (name, options = {}) => page.screenshot({ path: path.join(OUT, 'gallery', name), ...options })
const go = async (view) => { await page.locator(`#nav [data-view="${view}"]`).click(); await page.waitForTimeout(500); await page.evaluate(() => scrollTo(0, 0)) }
const scrollTo = async (selector, offset = 90) => { await page.locator(selector).first().evaluate((el, o) => scrollTo(0, el.getBoundingClientRect().top + scrollY - o), offset); await page.waitForTimeout(300) }
try {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('#main-title').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
  await shot('01.png')                                              // the Versus split and the headline
  await scrollTo('.league-tables > :nth-child(3)', 100); await shot('02.png')   // the next game after a loss, as tables
  await go('opponent'); await page.getByLabel('Opponent').selectOption({ label: 'LYON' }); await page.waitForTimeout(400); await shot('03.png')   // opponent panel
  await scrollTo('.series-panel', 120); await shot('04.png')       // series between the teams
  await go('board')
  await page.locator('#review-all').click()
  await page.locator('#modal input[name="confirmed"]').check()
  await page.locator('#modal').getByRole('button', { name: 'Confirm all four panels' }).click()
  await page.locator('#modal').waitFor({ state: 'hidden' })
  await page.waitForTimeout(400); await shot('05.png')              // the board after review
  await page.locator('#panel-red-first').click(); await page.locator('#modal').waitFor(); await page.waitForTimeout(500); await shot('06.png')   // one panel
  await page.locator('#close-drawer').click()
  await go('setup'); await shot('07.png')
  await go('board')
  await go('tracker')
  for (let position = 0; position < 6; position++) {
    const picker = page.locator('#tracker-step-select-' + position)
    await picker.selectOption(draft[position])
  }
  await page.waitForTimeout(300); await shot('08.png')              // the draft tracker
  await go('sheet'); await shot('09.png')                           // the handout
  await go('history'); await shot('10.png')                         // the ledger
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })
  const q = await phone.newPage()
  await q.goto(base, { waitUntil: 'networkidle' }); await q.locator('#main-title').waitFor(); await q.waitForTimeout(600)
  await q.screenshot({ path: path.join(OUT, 'gallery', '11.png') })
  const wide = await browser.newContext({ viewport: { width: 1620, height: 1080 }, reducedMotion: 'reduce' })
  const t = await wide.newPage()
  await t.goto(base, { waitUntil: 'networkidle' }); await t.locator('#main-title').waitFor(); await t.waitForTimeout(600)
  await t.screenshot({ path: path.join(OUT, 'thumbnail.png') })
  console.log('ok')
} finally {
  await browser.close()
  server.kill()
}
