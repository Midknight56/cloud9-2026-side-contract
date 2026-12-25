// Gallery pictures: real screens of the packaged build. Run: node docs/film/gallery.mjs <outDir>
// Needs dist/ (npm run build). Set FILM_BUILD to take the pictures from another build of the app.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { serve, closeShot, phoneShot } from './lib.mjs'
const { chromium } = createRequire(import.meta.url)('playwright-core')

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const BUILD = process.env.FILM_BUILD || path.join(REPO, 'dist')
const OUT = process.argv[2]
fs.mkdirSync(path.join(OUT, 'gallery'), { recursive: true })   // the cover picture is made apart from this script
// The real draft of Game 3 of Cloud9 against LYON on 3 October 2026: the game that the board prepares.
const league = JSON.parse(fs.readFileSync(path.join(REPO, 'public-data/league.json'), 'utf8'))
const series = league.series.find((s) => s.d === '2026-10-03' && s.t.map((t) => league.teams[t]).sort().join() === 'Cloud9 Kia,LYON')
const draft = series.g.find((g) => g.n === 3).a.map(([, , champion]) => league.champions[champion].id)
const server = await serve([BUILD, REPO], 19851), scenes = await serve([BUILD, REPO], 19852)   // the drawn scenes use a second origin: the app's offline worker answers every page on the first one
const base = 'http://127.0.0.1:19851/', scene = (query) => 'http://127.0.0.1:19852/docs/film/scene.html?s=' + query
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu', '--hide-scrollbars'] })
const mk = async (w, h, scale) => (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: 'reduce' })).newPage()
const file = (name) => path.join(OUT, 'gallery', name)
const shot = (p, name) => p.screenshot({ path: file(name) })
const go = async (p, view) => { await p.locator(`#nav [data-view="${view}"]`).click(); await p.evaluate(() => { scrollTo(0, 0); document.activeElement?.blur() }); await p.waitForTimeout(450) }
const still = (p) => p.evaluate(() => document.activeElement?.blur())
const open = async (p) => { await p.goto(base, { waitUntil: 'networkidle' }); await p.locator('#main-title').waitFor(); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500) }
const review = async (p) => {
  await p.locator('#review-all').click(); await p.locator('#modal input[name="confirmed"]').check()
  await p.locator('#modal').getByRole('button', { name: 'Confirm all four panels' }).click(); await p.locator('#modal').waitFor({ state: 'hidden' }); await p.waitForTimeout(4600)   // the short notice goes away
}

const p = await mk(1440, 810, 2)
await open(p); await shot(p, '01.png')                                                          // the Versus split and the headline
await closeShot(p, file('02.png'), ['.chart-panel', '.loss-panel'])                             // win rates, and the next game after a loss
await go(p, 'opponent'); await p.getByLabel('Opponent').selectOption({ label: 'LYON' }); await p.waitForTimeout(400); await still(p)
await closeShot(p, file('03.png'), ['#main-title', '.league-tables > :nth-child(2)'], { down: true })   // first picks and first bans
await closeShot(p, file('04.png'), ['.league-tables > :nth-child(3)', '.series-panel'], { down: true })   // side and pick order, after a loss, the series between both teams
await go(p, 'board'); await review(p); await still(p); await shot(p, '05.png')                  // the board after the review
const d = await mk(1160, 773, 2)
await open(d); await go(d, 'board'); await review(d)
await d.locator('#panel-red-first').click(); await d.locator('#modal').waitFor(); await d.waitForTimeout(500); await still(d); await shot(d, '06.png')                      // one panel with its openings
await d.locator('#modal article.response-card [data-action="edit-card"] >> nth=0').click(); await d.locator('#grade-why summary').click(); await d.waitForTimeout(300); await still(d); await shot(d, '07.png')   // why a card has its grade
await go(p, 'tracker'); for (let i = 0; i < 12; i++) await p.locator('#tracker-step-select-' + i).selectOption(draft[i])
await p.waitForTimeout(300); await still(p); await p.evaluate(() => scrollTo(0, 0)); await closeShot(p, file('08.png'), ['.tracker-layout'], { down: true })   // the draft tracker
await go(p, 'sheet'); await p.emulateMedia({ media: 'print' }); await p.setViewportSize({ width: 900, height: 600 }); await p.evaluate(() => { document.body.style.padding = '22px 28px' }); await p.waitForTimeout(300)
const paper = (await p.screenshot({ fullPage: true })).toString('base64')
await p.evaluate(() => { document.body.style.padding = '' }); await p.emulateMedia({ media: 'screen' }); await p.setViewportSize({ width: 1440, height: 810 })
const wall = await mk(1440, 810, 2); await wall.goto(scene('none'))
await wall.evaluate(async (src) => { const sheet = new Image(); sheet.src = 'data:image/png;base64,' + src; await sheet.decode(); sheet.style.cssText = 'position:absolute;top:50%;left:50%;max-height:770px;max-width:1240px;transform:translate(-50%,-50%);box-shadow:0 18px 60px #000b'; document.body.replaceChildren(sheet) }, paper)
await wall.screenshot({ path: file('09.png') })                                                  // the printed handout
await go(p, 'history'); await p.locator('#loader summary').click(); await p.waitForTimeout(400); await still(p); await closeShot(p, file('10.png'), ['#main-title', '#loader'], { down: true })   // the real series
// Three phones with the plan of the first page: they share its storage.
const s = await p.context().newPage(); await s.setViewportSize({ width: 1440, height: 810 })
await phoneShot(s, file('11.png'), scene('none'), base, [
  async (f) => { await f.waitForSelector('#main-title') },
  async (f) => { await f.waitForSelector('#main-title'); await f.click('#nav [data-view="board"]'); await f.waitForSelector('#panel-red-first'); await f.evaluate(() => scrollTo(0, document.querySelector('#panel-blue-first').closest('section').getBoundingClientRect().top + scrollY - 12)) },
  async (f) => { await f.waitForSelector('#main-title'); await f.click('#nav [data-view="opponent"]'); await f.waitForTimeout(400); await f.evaluate(() => scrollTo(0, 0)) },
])
// pictures of the facts, from the film's own scenes: the fault before and after, the outside check, the tools
for (const [name, query] of [['12.png', 'fault&fixed=1'], ['13.png', 'outside'], ['14.png', 'tools']]) { await wall.goto(scene(query + '&still=1')); await wall.waitForTimeout(3200); await shot(wall, name) }
await browser.close(); server.close(); scenes.close()
console.log('ok')
