// Side Contract film. Run: node docs/film/film.mjs   (needs dist/side-contract-<version>-portable.zip from npm run portable)
// Output goes outside git, next to the repos folder: cloud9-2026-films/side-contract
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { serve, openFilm, openApp, openScene, say, click, choose, moveTo, show, top, zoomTo, zoomOut, sleep, finishFilm, words } from './lib.mjs'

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

// The real draft of the game that the board prepares: Game 3 of Cloud9 against LYON on 3 October 2026, step by step.
const league = JSON.parse(fs.readFileSync(path.join(REPO, 'public-data/league.json'), 'utf8'))
const series = league.series.find((s) => s.d === '2026-10-03' && s.t.map((t) => league.teams[t]).sort().join() === 'Cloud9 Kia,LYON')
const draft = series.g.find((g) => g.n === 3).a.map(([, , champion]) => league.champions[champion].id)
const pace = (html) => words(html) / 2.25 + 0.95   // seconds for one caption: spoken at a calm pace with a short pause

const server = await serve([path.join(BUILD, 'dist'), REPO], PORT)
// The drawn scenes use a second origin: the app's offline worker would answer every page on the first one with the app.
const server2 = await serve([path.join(BUILD, 'dist'), REPO], PORT + 1)
const base = `http://127.0.0.1:${PORT}`
const scene = (query) => `http://127.0.0.1:${PORT + 1}/docs/film/scene.html?s=${query}`   // pictures of the facts, in the app's own colours. The numbers come from the repo's files
const film = await openFilm({ outDir: OUT, key: '#ffc84a' })
const { page } = film
page.setDefaultTimeout(8000)
await openScene(film, scene('none'))
await film.start()
await sleep(0.2)

// One beat: show the caption, run the action, then wait until the spoken line has had its time.
async function beat(html, action = async () => {}, min = pace(html)) {
  const t = Date.now() / 1000
  await say(film, html)
  await action()
  const left = min - (Date.now() / 1000 - t)
  if (left > 0) await sleep(left)
}
const view = async (name) => { await top(film, 400); await click(film, `#nav [data-view="${name}"]`, { ms: 800 }) }

await beat('World final, 2025. KT Rolster takes blue side, and <b>loses twice on blue</b>.', async () => { await openScene(film, scene('story')) })
await beat('Side Contract is for <b>League coaches</b>. In 2026 a team chooses <b>its side or its pick order</b>. The other team chooses the rest.', async () => {
  await openApp(film, base + '/', '#main-title'); await moveTo(film, '.versus-side.blue .versus-count', 1200); await sleep(2.2); await moveTo(film, '.versus-badge', 1100)
}, 9.6)
await beat('So the coach must plan for <b>both answers</b>. In LCS 2026, red side had first pick in <b>139 of 205 games</b>.', async () => {
  await sleep(1.4); await zoomTo(film, '.versus-side.red .versus-count', 1.45, 1000, 0.42); await moveTo(film, '.versus-side.red .versus-games', 1000, 150, 0)
}, 9.9)
await beat('The team that lost the last game chooses. Most end on red with first pick, and won <b>31 of those 80 games</b>.', async () => {
  await zoomOut(film, 500); await show(film, '.loss-panel', 900, 90); await zoomTo(film, '.loss-panel', 1.6, 900, 0.5); await moveTo(film, '.loss-bar', 900, 0, 6); await sleep(2.4); await moveTo(film, '.loss-text', 900, 40, 16)
}, 8.6)
await beat('Now an opponent: <b>LYON</b>. Its first picks, its opening bans, and <b>the side and pick order</b> it plays after a loss.', async () => {
  await zoomOut(film, 500); await view('opponent'); await choose(film, '#opponent-select', 'LYON'); await show(film, '#opponent-select', 500, 90); await moveTo(film, 'h2:has-text("First three bans")', 800); await sleep(1); await show(film, 'h2:has-text("After a loss")', 800, 260); await zoomTo(film, 'h2:has-text("After a loss")', 1.5, 700, 0.3, 'left'); await moveTo(film, 'td:text-is("8") >> nth=-1', 700)
}, 8.8)
await beat('The board prepares Game 3: Cloud9 against LYON, one game each. Cloud9 lost Game 2, so <b>Cloud9 chooses</b>.', async () => {
  await zoomOut(film, 400); await view('board'); await moveTo(film, '.series-score', 900); await sleep(1.6); await zoomTo(film, '.holder-group', 1.5, 800, 0.36, 'left'); await moveTo(film, '.holder-group button >> nth=0', 700); await sleep(0.8); await moveTo(film, '.holder-note', 600, 0, 12)
})
await beat('Four panels, one for each <b>side and pick order</b>. Each holds our openings, graded from <b>0 to 9</b>.', async () => {
  await zoomOut(film, 500); await moveTo(film, '#panel-blue-first', 700); await moveTo(film, '#panel-blue-second', 600); await moveTo(film, '#panel-red-second', 600); await click(film, '#panel-red-first', { ms: 600 }); await zoomTo(film, '#modal article.response-card >> nth=0', 1.35, 800, 0.4)
}, 8.1)
await beat('The likely bans come from the latest games. On <b>1,359 real drafts</b>, at least one of three came true in <b>78% of cases</b>.', async () => {
  await zoomOut(film, 250); await zoomTo(film, '#modal .ban-source', 1.5, 800, 0.6); await moveTo(film, '#modal .ban-tape li >> nth=1', 700, 60, 10); await sleep(2.6); await moveTo(film, '#modal .ban-source', 800, 60, 44)
})
await beat('Why 7 for Corki? 5 to start, and 2 more for <b>8 wins in 10 games</b>. Our results on this side count too.', async () => {
  await zoomOut(film, 250); await click(film, '#modal article.response-card [data-action="edit-card"] >> nth=0', { ms: 500 }); await click(film, '#grade-why summary', { ms: 500 }); await zoomTo(film, '#grade-why', 1.75, 800, 0.44); await moveTo(film, '#grade-why li >> nth=1', 700, -150, 14); await sleep(1.5); await moveTo(film, '#grade-why li >> nth=3', 700, -150, 22)
}, 8.8)
await beat('The coach confirms all four panels. Second pick takes <b>two champions</b> in a row, and the lower grade counts.', async () => {
  await zoomOut(film, 250); await click(film, '#close-drawer', { ms: 500 }); await click(film, '#review-all', { ms: 600 })
  await click(film, '#modal input[name="confirmed"]', { ms: 500 }); await click(film, '#modal button:has-text("Confirm all four panels")', { ms: 500 })
  await page.locator('#modal').waitFor({ state: 'hidden' }); await moveTo(film, '#panel-blue-second', 700, 60, 40)
}, 8.2)
await beat('The answer: keep <b>first pick</b>. It gives us an 8 on blue and <b>a 7 on red</b>. Second pick can drop to 5.', async () => {
  await zoomTo(film, '.decision-pane', 1.3, 900, 0.4, 'left'); await moveTo(film, '#decision-title', 700, 60, 8); await sleep(2.6); await zoomOut(film, 600); await moveTo(film, '#panel-blue-first', 700, 100, 0); await moveTo(film, '#panel-red-first', 700, 100, 0); await sleep(1.2); await moveTo(film, '#panel-red-second', 700, 100, 0)
}, 9.6)
await beat('On the day, the tracker follows the draft. These are the <b>real bans and picks</b> of that Game 3.', async () => {
  await view('tracker')
  for (let p = 0; p < 20; p++) { await page.locator('#tracker-step-select-' + p).selectOption(draft[p]); if (p > 3) await show(film, `.tracker-step >> nth=${p}`, 120, 420); await sleep(p < 6 ? 0.2 : 0.08) }
}, 8.4)
await beat('It counts who is left in each role. Fearless Draft bars the <b>20 champions</b> from Games 1 and 2.', async () => {
  await top(film, 700); await zoomTo(film, '.role-card', 1.75, 900, 0.44); await moveTo(film, '.role-card progress >> nth=1', 800); await sleep(2.4); await moveTo(film, '.role-card .small-note', 800)
}, 8.4)
await beat('One page goes to the booth. It shows the plan <b>for both answers</b>.', async () => {
  await zoomOut(film, 300); await view('sheet'); await show(film, '.paper', 700, 24); await moveTo(film, '.paper-takeaway', 700, 330, 0)
}, 6.4)
await beat('Any of <b>741 real series</b> from 2025 and 2026 loads into the board. Here is Team Liquid.', async () => {
  await view('history'); await sleep(0.6); await click(film, '#loader summary', { ms: 500 }); await show(film, '#loader', 500, 90); await click(film, '#loader button:has-text("Load") >> nth=1', { ms: 800 }); await sleep(0.6); await view('board'); await moveTo(film, '.series-score', 600, 0, 50); await sleep(0.5); await moveTo(film, '#panel-blue-first', 700, 100, 0)
}, 9.2)
await beat('The public <b>Leaguepedia</b> record holds these drafts too. We compared 10, with bans, picks and winner: <b>all 10 match</b>.', async () => { await openScene(film, scene('outside')) }, 8)
await beat('The <b>Junie</b> agent worked from 9 task files. <b>PyCharm</b> and <b>WebStorm</b> now show only style notes. <b>JetBrains Air</b> found two real faults.', async () => { await openScene(film, scene('tools')) }, 9.6)
await beat('One of the two: after a corrected result, the board let <b>the wrong team</b> choose. The old tests were all green.', async () => { await openScene(film, scene('fault')) }, 8.8)
await beat('We wrote the missing test and fixed the board. Now <b>the team that lost</b> the corrected game chooses.', async () => { await openScene(film, scene('fault&fixed=1')) }, 7.4)
await beat('Side Contract turns a new rule into <b>a plan a coach can use</b>.', async () => {
  await openApp(film, base + '/', '#main-title'); await moveTo(film, '#main-title', 1200, -160, 30)
}, 5.4)
await sleep(1.2)
const r = await finishFilm(film, OUT)
console.log(JSON.stringify(r, null, 1))
fs.copyFileSync(path.join(OUT, 'take.srt'), path.join(REPO, 'docs/film/captions.srt'))
server.close(); server2.close()
