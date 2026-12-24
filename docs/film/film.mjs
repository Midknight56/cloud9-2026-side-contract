// Side Contract film. Run: node docs/film/film.mjs   (needs dist/side-contract-<version>-portable.zip from npm run portable)
// Output goes outside git, next to the repos folder: cloud9-2026-films/side-contract
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { serve, openFilm, say, click, choose, moveTo, show, top, sleep, finishFilm, words } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = process.env.FILM_OUT || path.join(REPO, '..', '..', 'cloud9-2026-films', 'side-contract')
const VERSION = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')).version
const ZIP = path.join(REPO, 'dist', `side-contract-${VERSION}-portable.zip`)
const BUILD = path.join(OUT, 'build')
const PORT = 19831
if (os.freemem() < 8 * 2 ** 30) throw new Error('Less than 8 GB of free memory: wait before filming.')
fs.rmSync(BUILD, { recursive: true, force: true })
fs.mkdirSync(BUILD, { recursive: true })
const unzip = spawnSync('unzip', ['-o', '-q', ZIP, '-d', BUILD], { encoding: 'utf-8' })
if (unzip.status !== 0) throw new Error('unzip failed: ' + unzip.stderr)

const log = fs.readFileSync(path.join(REPO, 'docs/JETBRAINS-LOG.md'), 'utf8').split('\n').filter((l) => l.startsWith('| 2026'))
const hunt = fs.readFileSync(path.join(REPO, 'docs/AIR-FAULT-HUNT.md'), 'utf8').split('\n').findIndex((l) => l.startsWith('## The fault it fixed')) + 1   // the fault and the failing test, not the wide table above them
const tasks = log.filter((l) => l.includes('| Junie task (')).length
const reviews = log.filter((l) => l.includes('| Junie review (') && !/read only the loose fault report|nothing to read/.test(l)).length   // a run that read no code does not count
// The real draft of the game that the board prepares: Game 3 of Cloud9 against LYON on 3 October 2026, step by step.
const league = JSON.parse(fs.readFileSync(path.join(REPO, 'public-data/league.json'), 'utf8'))
const series = league.series.find((s) => s.d === '2026-10-03' && s.t.map((t) => league.teams[t]).sort().join() === 'Cloud9 Kia,LYON')
const draft = series.g.find((g) => g.n === 3).a.map(([, , champion]) => league.champions[champion].id)
const pace = (html) => words(html) / 2.4 + 0.9   // seconds for one caption: spoken at a calm pace with a short pause

const server = await serve([path.join(BUILD, 'dist'), REPO], PORT)
// File views use a second origin: the app's offline worker would answer every page on the first one with the app.
const server2 = await serve([REPO], PORT + 1)
const base = `http://127.0.0.1:${PORT}`
const viewer = (file, extra = '') => `http://127.0.0.1:${PORT + 1}/docs/film/viewer.html?file=${encodeURIComponent(file)}${extra}`
const what = (text) => '&what=' + encodeURIComponent(text)
const film = await openFilm({ outDir: OUT, viewport: { width: 1920, height: 1080 }, scale: 1 })
const { page } = film
page.setDefaultTimeout(8000)
await film.start()
await page.goto(base + '/')
await page.waitForSelector('#main-title')
await sleep(0.4)

// One beat: show the caption, run the action, then wait until the spoken line has had its time.
async function beat(html, action = async () => {}, min = pace(html)) {
  const t = Date.now() / 1000
  await say(film, html)
  await action()
  const left = min - (Date.now() / 1000 - t)
  if (left > 0) await sleep(left)
}
const view = async (name) => { await top(film, 450); await click(film, `#nav [data-view="${name}"]`, { ms: 900 }) }

await beat('Side Contract is for <b>League coaches</b>. In LCS 2026, red had first pick in <b>139 of 205 games</b>.', async () => {
  await moveTo(film, '#main-title', 1500, 420, 30)
})
await beat('Why? Riot added <b>First Selection</b> in 2026, after finding big gaps in side win rates.', async () => {
  await moveTo(film, 'th:has-text("Red side first pick")', 1400); await sleep(1.2)
  await show(film, 'h2:has-text("Win rate by side")', 1400, 90)
})
await beat('A team picks a side or a pick order. The coach must plan for what the other team leaves.', async () => {
  await moveTo(film, 'th:has-text("Blue, first pick")', 1300); await sleep(1.0)
  await moveTo(film, 'td:has-text("40 of 66")', 1200)
})
await beat('The rulebooks say who chooses: the team that <b>lost the last game</b>.', async () => {
  await moveTo(film, '.league-panel caption, h2:has-text("Next game for the previous loser")', 1200).catch(() => {})
})
await beat('So the loser chooses. In LCS it played red with first pick in <b>80 of 130</b> games.', async () => {
  await page.goto(base + '/'); await page.waitForSelector('#main-title')
  await show(film, 'h2:has-text("Next game for the previous loser")', 1000, 90); await moveTo(film, 'td:has-text("80 of 130")', 1300)
})
await beat('Blue won 59 percent. But the last winner is often stronger, and often lands on blue.', async () => {
  await top(film, 700); await moveTo(film, '.caution', 1400)
})
await beat('So here is the loser\'s own record: <b>58 wins in 130 games, 45 percent</b>.', async () => {
  await show(film, '.holder-table', 1200, 220); await moveTo(film, '.holder-table tr:has-text("Lost the previous game") >> nth=0', 1200, 300, 0)
})
await beat('Now an opponent: LYON. Its first picks when open, and the bans it opens with.', async () => {
  await top(film, 500); await view('opponent'); await choose(film, '#opponent-select', 'LYON')
})
await beat('Its games by side and pick order, after a loss and after a win. All real.', async () => {
  await show(film, 'h2:has-text("Games by side and pick order")', 1200, 130)
})
await beat('Pick any team. Here is Team Liquid Alienware: the same panel, from its own games.', async () => {
  await top(film, 500); await choose(film, '#opponent-select', 'Team Liquid Alienware'); await sleep(0.6)
  await show(film, 'text=First three bans', 1100, 120)
})
await beat('The board: Cloud9 against LYON, one game each. Keep the side or the pick order?', async () => {
  await top(film, 400); await view('board')
})
await beat('Each panel holds opening cards, built from the real numbers.', async () => {
  await click(film, '#panel-red-first', { ms: 1000 })
})
await beat('Grades run from 0 to 9. Nine is your preferred opening. Zero means no answer.', async () => {
  await click(film, '#modal article.response-card [data-action="edit-card"] >> nth=0', { ms: 1100 }); await sleep(0.9)
  await click(film, '#grade-why summary', { ms: 900 })
})
await beat('The coach can change any grade, then confirms the review.', async () => {
  await click(film, '#close-drawer', { ms: 900 }); await click(film, '#review-all', { ms: 1000 })
  await page.locator('#modal input[name="confirmed"]').check()
  await click(film, '#modal button:has-text("Confirm all four panels")', { ms: 900 })
  await page.locator('#modal').waitFor({ state: 'hidden' })
})
await beat('The answer: keep <b>first pick</b>. Both of its replies grade 7 of 9. Second pick only 5.', async () => {
  await moveTo(film, '#decision-title', 1200, 120, 10)
})
await beat('On the day, the tracker follows the draft. Here: the real bans of <b>Game 3</b>.', async () => {
  await view('tracker')
  for (let p = 0; p < 6; p++) { await page.locator('#tracker-step-select-' + p).selectOption(draft[p]); await sleep(0.5) }
})
await beat('Six bans, six picks, four bans, four picks. Each step is checked.', async () => {
  for (let p = 6; p < 12; p++) { await page.locator('#tracker-step-select-' + p).selectOption(draft[p]); await sleep(0.7) }
})
await beat('It counts what is left in each role, without the earlier picks.', async () => {
  await moveTo(film, '.role-card', 1100)
})
await beat('One page for the booth shows both possible replies.', async () => {
  await view('sheet'); await sleep(1.0)
  await page.emulateMedia({ media: 'print' }); await page.evaluate(() => scrollTo(0, 0)); await sleep(3.6)
  await page.emulateMedia({ media: 'screen' }); await top(film, 600)
}, 7.6)
await beat('We checked 10 drafts against the public Leaguepedia record. <b>All 10 match.</b>', async () => {
  await page.goto(viewer('docs/OUTSIDE-CHECK.md', '&from=1&to=20' + what('a record written by others')))
})
await beat('Any of <b>741 real series</b> loads into the board.', async () => {
  await page.goto(base + '/'); await page.waitForSelector('#main-title'); await view('history')
  await click(film, '#loader summary', { ms: 1000 }); await sleep(0.8)
})
await beat('<b>Junie</b>, the JetBrains agent, wrote the first version of each task.', async () => {
  await page.goto(viewer('docs/tasks/05-views.md', '&from=1&to=13' + what('one task file')))
})
await beat('One run: tests first, then the code.', async () => {
  await page.goto(viewer('docs/film/junie-run.txt', '&from=1&to=28' + what('the real console log of one run')))
})
await beat(`Every run is logged: <b>${tasks} tasks</b>, ${reviews} reviews. Rules live in the repo.`, async () => {
  await page.goto(viewer('docs/JETBRAINS-LOG.md', '&from=1&to=24' + what('the tool log'))); await sleep(2.6)
  await page.goto(viewer('.junie/guidelines.md', '&from=1&to=14' + what('rules for the agent')))
})
await beat('<b>JetBrains Air</b> hunted for a fault our tests had missed. It found one, and fixed it.', async () => {
  await page.goto(viewer('docs/AIR-FAULT-HUNT.md', `&from=${hunt}&to=${hunt + 21}` + what('the fault hunt')))
}, 6.6)
await beat('PyCharm and WebStorm checked the code.', async () => {
  await page.goto(viewer('docs/film/inspections.txt', what('JetBrains code checks')))
})
await beat('Side Contract turns a new rule into a plan a coach can use.', async () => {
  await page.goto(base + '/'); await page.waitForSelector('#main-title'); await sleep(0.4)
})
await sleep(1.2)
const r = await finishFilm(film, OUT)
console.log(JSON.stringify(r, null, 1))
fs.copyFileSync(path.join(OUT, 'take.srt'), path.join(REPO, 'docs/film/captions.srt'))
server.close(); server2.close()
