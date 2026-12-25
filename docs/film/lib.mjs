// Film capture library: a real browser on the packaged build, recorded frame by frame at 1920x1080.
// Captions, pointer and click rings are drawn inside the page, so picture and captions never drift.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright-core'

export const FFMPEG = process.env.FFMPEG || 'ffmpeg'
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' }

export function serve(roots0, port) {
  const roots = roots0.map((r) => path.resolve(r))
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0])
    for (const root of roots) {
      const file = path.resolve(path.join(root, url === '/' ? 'index.html' : url))
      if (file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' })
        return fs.createReadStream(file).pipe(res)
      }
    }
    res.writeHead(404); res.end('not found')
  })
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)))
}

const overlay = (key) => `
(() => {
  const css = document.createElement('style')
  css.textContent = \`
  html { scroll-behavior: auto !important }
  html.film-wait body { opacity: 0 !important }
  html.film-in body { transition: opacity .3s }
  #film-caption, #film-cursor, .film-ring { inset: auto; margin: 0; border: 0; padding: 0; background: none; overflow: visible }
  #film-caption { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 2147483000; max-width: 1180px; width: max-content;
    padding: 12px 26px 14px; border-radius: 12px; background: rgba(8, 14, 20, .86); color: #fff; font: 600 30px/1.25 system-ui, 'Segoe UI', sans-serif;
    text-align: center; letter-spacing: .1px; box-shadow: 0 6px 24px rgba(0,0,0,.35); pointer-events: none; visibility: visible !important; opacity: 0; transition: opacity .25s; }
  #film-caption.on { opacity: 1 }
  #film-caption b { color: var(--film-key, #64e5e3); font-weight: 700 }
  #film-cursor { position: fixed; left: 0; top: 0; z-index: 2147483001; width: 30px; height: 30px; pointer-events: none; visibility: visible !important; transform: translate(-100px,-100px) }
  #film-dot { position: fixed; left: 0; top: 0; width: 2px; height: 2px; background: #000; opacity: .01; pointer-events: none; visibility: visible !important; z-index: 2147483001 }
  .film-ring { position: fixed; z-index: 2147483001; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%; border: 3px solid #ffd45c; pointer-events: none; visibility: visible !important; animation: film-ring .55s ease-out forwards }
  @keyframes film-ring { from { transform: scale(.4); opacity: 1 } to { transform: scale(3.4); opacity: 0 } }
  \`
  const cap = document.createElement('div'); cap.id = 'film-caption'; cap.setAttribute('aria-hidden', 'true'); cap.popover = 'manual'
  const cur = document.createElement('div'); cur.id = 'film-cursor'; cur.setAttribute('aria-hidden', 'true'); cur.popover = 'manual'
  // A dot that nobody sees changes ten times a second. So the recorder always gets a new picture, also when the page rests.
  const dot = document.createElement('div'); dot.id = 'film-dot'; dot.setAttribute('aria-hidden', 'true')
  setInterval(() => { dot.style.opacity = dot.style.opacity === '0.02' ? '0.01' : '0.02' }, 100)
  cur.innerHTML = '<svg viewBox="0 0 30 30" width="30" height="30"><path d="M4 2 L4 24 L10 18.5 L14.5 28 L18.5 26 L14 17 L22 17 Z" fill="#fff" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>'
  // An open side window lies over the page. Caption and pointer go on top of it again each time one opens.
  const up = () => { for (const e of [cap, cur]) { try { e.hidePopover() } catch {} try { e.showPopover() } catch {} } }
  const modal = HTMLDialogElement.prototype.showModal
  HTMLDialogElement.prototype.showModal = function () { modal.call(this); up() }
  document.addEventListener('DOMContentLoaded', up)
  const mount = () => { document.documentElement.style.setProperty('--film-key', '${key}'); if (!location.pathname.endsWith('/scene.html')) document.documentElement.classList.add('film-wait'); document.documentElement.appendChild(css); document.documentElement.appendChild(cap); document.documentElement.appendChild(cur); document.documentElement.appendChild(dot); up() }
  if (document.documentElement) mount(); else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); mount() } }).observe(document, { childList: true })
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
  let pos = { x: 960, y: 560 }
  window.__film = {
    caption(html) { cap.innerHTML = html || ''; cap.classList.toggle('on', !!html); up() },
    cursor(x, y, ms) { return new Promise((done) => { const a = { ...pos }, t0 = performance.now()
      const step = (now) => { const k = Math.min(1, (now - t0) / ms), e = ease(k); pos = { x: a.x + (x - a.x) * e, y: a.y + (y - a.y) * e }
        cur.style.transform = 'translate(' + pos.x + 'px,' + pos.y + 'px)'; if (k < 1) requestAnimationFrame(step); else done() }
      requestAnimationFrame(step) }) },
    ring(x, y) { const r = document.createElement('div'); r.className = 'film-ring'; r.style.left = x + 'px'; r.style.top = y + 'px'; r.popover = 'manual'; document.documentElement.appendChild(r); try { r.showPopover() } catch {} setTimeout(() => r.remove(), 700) },
    scrollTo(y, ms) { return new Promise((done) => { const a = scrollY, t0 = performance.now()
      const step = (now) => { const k = Math.min(1, (now - t0) / ms); scrollTo(0, a + (y - a) * ease(k)); if (k < 1) requestAnimationFrame(step); else done() }
      requestAnimationFrame(step) }) },
    // The camera: an eased zoom of the page. The picture stays filled, the caption and the pointer keep their size.
    // The stage is the page, or the side window while one is open.
    stage() { return document.querySelector('dialog[open]') || document.body },
    view(b) { return b.filmView ||= { s: 1, x: 0, y: 0 } },
    zoom(s, x, y, ms) { return new Promise((done) => { const b = this.stage(), v = this.view(b), a = { ...v }, t0 = performance.now()
      b.style.transformOrigin = '0 0'; b.style.willChange = 'transform'
      const step = (now) => { const k = Math.min(1, (now - t0) / ms), e = ease(k); v.s = a.s + (s - a.s) * e; v.x = a.x + (x - a.x) * e; v.y = a.y + (y - a.y) * e
        b.style.transform = 'translate(' + v.x + 'px,' + v.y + 'px) scale(' + v.s + ')'
        if (k < 1) requestAnimationFrame(step); else { b.style.willChange = ''; if (s === 1) b.style.transform = ''; done() } }
      requestAnimationFrame(step) }) },
  }
})()
`

export async function openFilm({ outDir, viewport = { width: 1440, height: 810 }, scale = 4 / 3, key = '#64e5e3' }) {   // key: the colour of the marked words in a caption
  fs.rmSync(path.join(outDir, 'frames'), { recursive: true, force: true })
  fs.mkdirSync(path.join(outDir, 'frames'), { recursive: true })
  const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=' + scale] })
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale })
  await context.addInitScript(overlay(key))
  let film
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  // A new page load wipes the overlay: put the current caption back at once, so every shot carries its caption.
  page.on('domcontentloaded', () => { page.evaluate((h) => window.__film && window.__film.caption(h), film.captionHtml).catch(() => {}) })
  const cdp = await context.newCDPSession(page)
  const frames = []
  let n = 0, last = 0
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    last = Date.now()
    const file = path.join(outDir, 'frames', String(n++).padStart(6, '0') + '.jpg')
    fs.writeFileSync(file, Buffer.from(data, 'base64'))
    frames.push({ file, ts: metadata.timestamp })
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  film = { captionHtml: '', browser, context, page, cdp, frames, errors, cues: [], restarts: 0, t0: null, caption: null, viewport, scale }
  // No picture for 0.7 seconds means that the recorder stands still. Then it starts again.
  const cast = () => cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: Math.round(viewport.width * scale), maxHeight: Math.round(viewport.height * scale), everyNthFrame: 1 })
  const watch = async () => { if (Date.now() - last < 700) return; last = Date.now(); film.restarts++; await cdp.send('Page.stopScreencast').catch(() => {}); await cast().catch(() => {}) }
  film.start = async () => { await cast(); last = Date.now(); film.watch = setInterval(watch, 200) }
  return film
}

const now = () => Date.now() / 1000

/** Open a page of the app behind a plain cover and show it when it is ready, so no loading text and no half counted number is in the film. */
export async function openApp(film, url, ready) {
  await film.page.emulateMedia({ reducedMotion: 'reduce' })
  await film.page.goto(url); await film.page.waitForSelector(ready); await sleep(0.25)
  await film.page.evaluate(() => { const c = document.documentElement.classList; c.add('film-in'); c.remove('film-wait') })
  await sleep(0.3)
}
/** Open one of the drawn scenes. They move, the app does not count up. */
export async function openScene(film, url) { await film.page.emulateMedia({ reducedMotion: 'no-preference' }); await film.page.goto(url) }
export const words = (s) => s.replace(/<[^>]+>/g, '').trim().split(/\s+/).length

/** Show a caption now. It stays until the next caption. Records the cue. */
export async function say(film, html) {
  const at = now()
  if (film.caption) film.caption.end = at
  film.captionHtml = html
  film.caption = { start: at, text: html.replace(/<[^>]+>/g, ''), end: null }
  film.cues.push(film.caption)
  await film.page.evaluate((h) => window.__film.caption(h), html)
}
export const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000))

export async function moveTo(film, selector, ms = 900, dx = 0, dy = 0) {
  const box = await film.page.locator(selector).first().boundingBox()
  if (!box) throw new Error('no box for ' + selector)
  const x = box.x + box.width / 2 + dx, y = box.y + box.height / 2 + dy
  await film.page.evaluate(([x, y, ms]) => window.__film.cursor(x, y, ms), [x, y, ms])
  return { x, y }
}
export async function click(film, selector, opts = {}) {
  const { x, y } = await moveTo(film, selector, opts.ms ?? 900)
  await sleep(0.25)
  await film.page.evaluate(([x, y]) => window.__film.ring(x, y), [x, y])
  await film.page.mouse.click(x, y)
  await sleep(0.35)
}
/** Choose an option in a select: the pointer goes to it, a ring shows the click, the page gets the real choice. */
export async function choose(film, selector, label, ms = 800) {
  const { x, y } = await moveTo(film, selector, ms)
  await sleep(0.25)
  await film.page.evaluate(([x, y]) => window.__film.ring(x, y), [x, y])
  await film.page.locator(selector).selectOption({ label })
  await sleep(0.4)
}
/** Scroll so the element sits near the top third, eased. */
export async function show(film, selector, ms = 1100, offset = 120) {
  const y = await film.page.locator(selector).first().evaluate((el, off) => el.getBoundingClientRect().top + scrollY - off, offset)
  await film.page.evaluate(([y, ms]) => window.__film.scrollTo(Math.max(0, y), ms), [y, ms])
}
/** Zoom the camera to one part of the page. It stands a little above the middle, so the caption does not cover it. A part that is wider than the picture keeps its left edge in view with side = 'left'. */
export async function zoomTo(film, selector, scale = 1.5, ms = 900, middle = 0.43, side = 'middle') {
  const [x, y] = await film.page.locator(selector).first().evaluate((el, [s, middle, side]) => {
    const stage = window.__film.stage(), r = el.getBoundingClientRect(), b = stage.getBoundingClientRect(), v = window.__film.view(stage), W = innerWidth, w = b.width / v.s, h = b.height / v.s
    const left = b.x - v.x, top = b.y - v.y, low = W - s * w - left, px = (r.x + (side === 'left' ? 0 : r.width / 2) - b.x) / v.s + (side === 'left' ? W / 2 / s - 20 : 0), py = (r.y + r.height / 2 - b.y) / v.s
    const y = innerHeight * middle - top - s * py, x = low >= -left ? low : Math.min(-left, Math.max(low, W / 2 - left - s * px))   // a side window that is narrower than the picture stays at its edge
    return [x, stage === document.body ? y : Math.min(-top, Math.max(innerHeight - s * h - top, y))]
  }, [scale, middle, side])
  await film.page.evaluate(([s, x, y, ms]) => window.__film.zoom(s, x, y, ms), [scale, x, y, ms])
}
export async function zoomOut(film, ms = 700) { await film.page.evaluate((ms) => window.__film.zoom(1, 0, 0, ms), ms) }
export async function top(film, ms = 900) { await film.page.evaluate((ms) => window.__film.scrollTo(0, ms), ms) }

function stamp(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + x.toFixed(3).padStart(6, '0').replace('.', ',')
}

/** Stop, then build take.mp4 (30 fps, constant) and captions.srt from the same clock. */
export async function finishFilm(film, outDir, name = 'take') {
  film.caption && (film.caption.end = now())
  const endAt = now()
  await sleep(0.4)
  clearInterval(film.watch)
  await film.cdp.send('Page.stopScreencast')
  await sleep(0.3)
  // On a busy PC Chrome can send a picture before an older one. Each picture keeps its own time, so sort by that time.
  const fr = [...film.frames].sort((a, b) => a.ts - b.ts).filter((f, i, all) => i + 1 === all.length || all[i + 1].ts > f.ts)
  if (fr.length < 10) throw new Error('too few frames: ' + fr.length)
  const t0 = fr[0].ts
  const list = fr.map((f, i) => `file '${f.file.replace(/\\/g, '/')}'` + (fr[i + 1] ? `\nduration ${(fr[i + 1].ts - f.ts).toFixed(5)}` : ''))
  const tail = Math.max(0.5, endAt - fr.at(-1).ts)   // the page stayed still after the last change: hold the last frame for that time
  fs.writeFileSync(path.join(outDir, 'frames.txt'), list.join('\n'))
  const mp4 = path.join(outDir, name + '.mp4')
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(outDir, 'frames.txt'), '-vf', `fps=30,tpad=stop_mode=clone:stop_duration=${tail.toFixed(3)},scale=1920:1080:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', mp4], { encoding: 'utf-8' })
  if (r.status !== 0) throw new Error(r.stderr)
  const srt = film.cues.filter((c) => c.text.trim()).map((c, i) => `${i + 1}\n${stamp(Math.max(0, c.start - t0))} --> ${stamp(Math.max(0, c.end - t0) - 0.05)}\n${c.text}\n`).join('\n')
  fs.writeFileSync(path.join(outDir, name + '.srt'), srt, 'utf-8')
  await film.browser.close()
  return { mp4, frames: fr.length, seconds: fr.at(-1).ts - t0, errors: film.errors }
}

/** A close picture of one part of a page for the gallery: 16 by 9 unless the part needs another shape, with some air around it. */
export async function closeShot(page, file, parts, { pad = 26, least = 860, ratio = 16 / 9, down = false } = {}) {   // down: the part stands at the top of the picture
  const clip = await page.evaluate(({ parts, pad, least, ratio, down }) => {
    const boxes = parts.map((p) => document.querySelector(p).getBoundingClientRect()), root = document.documentElement
    let x = Math.min(...boxes.map((b) => b.left)) - pad + scrollX, y = Math.min(...boxes.map((b) => b.top)) - pad + scrollY
    const w = Math.max(...boxes.map((b) => b.right)) + pad + scrollX - x, h = Math.max(...boxes.map((b) => b.bottom)) + pad + scrollY - y
    const wide = Math.min(root.scrollWidth, Math.max(w, least, h * ratio)), high = wide / ratio
    x = Math.max(0, Math.min(root.scrollWidth - wide, x - (wide - w) / 2))
    if (h < high) y = Math.max(0, Math.min(root.scrollHeight - high, y - (down ? 0 : (high - h) / 2)))
    return { x, y, width: wide, height: high }
  }, { parts, pad, least, ratio, down })
  await page.screenshot({ path: file, clip, fullPage: true, scale: 'device' })
}

/** Three phones side by side, each with the real page in it. Each act works on one phone before the picture. */
export async function phoneShot(page, file, empty, url, acts) {
  await page.goto(empty)
  await page.evaluate(({ url, n }) => {
    const row = document.createElement('div')
    row.style.cssText = 'position:absolute;inset:0;display:flex;gap:64px;justify-content:center;align-items:center'
    for (let i = 0; i < n; i++) {
      const phone = document.createElement('iframe')
      phone.src = url
      phone.style.cssText = 'width:360px;height:740px;border:10px solid #05080c;border-radius:36px;box-shadow:0 0 0 2px #ffffff30,0 24px 60px #0009'
      row.append(phone)
    }
    document.body.replaceChildren(row)
  }, { url, n: acts.length })
  const phones = []
  for (const e of await page.$$('iframe')) phones.push(await e.contentFrame())
  for (const [i, act] of acts.entries()) { await phones[i].waitForLoadState(); await act(phones[i]) }
  await page.waitForTimeout(400)
  await page.screenshot({ path: file })
}
