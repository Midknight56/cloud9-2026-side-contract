// Film capture kit for Side Contract: a real browser on the packaged build, recorded frame by frame.
// Captions, pointer and click rings are drawn inside the page, so picture and captions share one clock.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright-core'

export const FFMPEG = process.env.FFMPEG || 'ffmpeg'
const STYLE = { bg: 'rgba(12, 24, 17, .92)', key: '#c3ed4c', ring: '#c3ed4c' }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.ico': 'image/x-icon' }

/** Serve several folders on loopback; the first folder that holds the file wins. */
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

const overlay = () => `
(() => {
  const css = document.createElement('style')
  css.textContent = \`
  html { scroll-behavior: auto !important }
  #film-caption, #film-cursor, .film-ring { inset: auto; margin: 0; border: 0; padding: 0; background: none; overflow: visible }
  #film-caption { position: fixed; left: 50%; bottom: 30px; transform: translateX(-50%); z-index: 2147483000; max-width: 1500px; width: max-content;
    padding: 16px 38px 18px; border-radius: 14px; background: ${STYLE.bg}; color: #fff; font: 600 37px/1.25 system-ui, 'Segoe UI', sans-serif;
    text-align: center; box-shadow: 0 6px 24px rgba(0,0,0,.4); pointer-events: none; opacity: 0; transition: opacity .25s }
  #film-caption.on { opacity: 1 }
  #film-caption b { color: ${STYLE.key}; font-weight: 700 }
  #film-cursor { position: fixed; left: 0; top: 0; z-index: 2147483001; width: 30px; height: 30px; pointer-events: none; transform: translate(-100px,-100px) }
  .film-ring { position: fixed; z-index: 2147483001; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%; border: 3px solid ${STYLE.ring}; pointer-events: none; animation: film-ring .55s ease-out forwards }
  @keyframes film-ring { from { transform: scale(.4); opacity: 1 } to { transform: scale(3.4); opacity: 0 } }
  \`
  const cap = document.createElement('div'); cap.id = 'film-caption'; cap.setAttribute('aria-hidden', 'true'); cap.popover = 'manual'
  const cur = document.createElement('div'); cur.id = 'film-cursor'; cur.setAttribute('aria-hidden', 'true'); cur.popover = 'manual'
  cur.innerHTML = '<svg viewBox="0 0 30 30" width="30" height="30"><path d="M4 2 L4 24 L10 18.5 L14.5 28 L18.5 26 L14 17 L22 17 Z" fill="#fff" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>'
  // An open dialog lies over the page and dims it. Caption and pointer go on top of it again each time one opens.
  const up = () => { for (const e of [cap, cur]) { try { e.hidePopover() } catch {} try { e.showPopover() } catch {} } }
  const modal = HTMLDialogElement.prototype.showModal
  HTMLDialogElement.prototype.showModal = function () { modal.call(this); up() }
  document.addEventListener('DOMContentLoaded', up)
  const mount = () => { document.documentElement.append(css, cap, cur); up() }
  if (document.documentElement) mount(); else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); mount() } }).observe(document, { childList: true })
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
  let pos = JSON.parse(sessionStorage.getItem('film-pos') || '{"x":960,"y":520}')
  cur.style.transform = 'translate(' + pos.x + 'px,' + pos.y + 'px)'
  window.__film = {
    caption(html) { cap.innerHTML = html || ''; cap.classList.toggle('on', !!html); up() },
    cursor(x, y, ms) { return new Promise((done) => { const a = { ...pos }, t0 = performance.now()
      const step = (now) => { const k = Math.min(1, (now - t0) / ms), e = ease(k); pos = { x: a.x + (x - a.x) * e, y: a.y + (y - a.y) * e }
        cur.style.transform = 'translate(' + pos.x + 'px,' + pos.y + 'px)'; sessionStorage.setItem('film-pos', JSON.stringify(pos)); if (k < 1) requestAnimationFrame(step); else done() }
      requestAnimationFrame(step) }) },
    ring(x, y) { const r = document.createElement('div'); r.className = 'film-ring'; r.style.left = x + 'px'; r.style.top = y + 'px'; r.popover = 'manual'; document.documentElement.append(r); try { r.showPopover() } catch {} setTimeout(() => r.remove(), 700) },
    scrollTo(y, ms) { return new Promise((done) => { const a = scrollY, t0 = performance.now()
      const step = (now) => { const k = Math.min(1, (now - t0) / ms); scrollTo(0, a + (y - a) * ease(k)); if (k < 1) requestAnimationFrame(step); else done() }
      requestAnimationFrame(step) }) },
  }
})()
`

export async function openFilm({ outDir, viewport = { width: 1200, height: 675 }, scale = 1.6 }) {
  fs.rmSync(path.join(outDir, 'frames'), { recursive: true, force: true })
  fs.mkdirSync(path.join(outDir, 'frames'), { recursive: true })
  const browser = await chromium.launch({ headless: true, channel: process.env.FILM_CHANNEL || undefined, args: ['--mute-audio', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=' + scale] })
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale })
  await context.addInitScript(overlay())
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // A new page load wipes the overlay: put the current caption back at once, so every shot carries its caption.
  page.on('domcontentloaded', () => { page.evaluate((h) => window.__film && window.__film.caption(h), film.captionHtml).catch(() => {}) })
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  const cdp = await context.newCDPSession(page)
  const frames = []
  let n = 0
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = path.join(outDir, 'frames', String(n++).padStart(6, '0') + '.jpg')
    fs.writeFileSync(file, Buffer.from(data, 'base64'))
    frames.push({ file, ts: metadata.timestamp })
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  const film = { captionHtml: '', browser, context, page, cdp, frames, errors, cues: [], caption: null, viewport, scale }
  film.start = () => cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: Math.round(viewport.width * scale), maxHeight: Math.round(viewport.height * scale), everyNthFrame: 1 })
  return film
}

const now = () => Date.now() / 1000
export const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000))
export const words = (s) => s.replace(/<[^>]+>/g, '').trim().split(/\s+/).length

/** Show a caption now. It stays until the next caption. Records the cue for the .srt file. */
export async function say(film, html) {
  const at = now()
  if (film.caption) film.caption.end = at
  film.caption = { start: at, text: html.replace(/<[^>]+>/g, ''), end: null }
  film.cues.push(film.caption)
  film.captionHtml = html
  await film.page.evaluate((h) => window.__film.caption(h), html)
}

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
/** Move to a select box, ring it, and choose an option by label (the list itself cannot be drawn in a screencast). */
export async function choose(film, selector, label, opts = {}) {
  const { x, y } = await moveTo(film, selector, opts.ms ?? 900)
  await sleep(0.25)
  await film.page.evaluate(([x, y]) => window.__film.ring(x, y), [x, y])
  await film.page.locator(selector).selectOption({ label })
  await sleep(0.45)
}
export async function show(film, selector, ms = 1100, offset = 120) {
  const y = await film.page.locator(selector).first().evaluate((el, off) => el.getBoundingClientRect().top + scrollY - off, offset)
  await film.page.evaluate(([y, ms]) => window.__film.scrollTo(Math.max(0, y), ms), [y, ms])
}
export async function top(film, ms = 900) { await film.page.evaluate((ms) => window.__film.scrollTo(0, ms), ms) }

const stamp = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + x.toFixed(3).padStart(6, '0').replace('.', ',')
}

/** Stop, then write take.mp4 (30 fps, constant, 1920x1080) and take.srt from the same clock. */
export async function finishFilm(film, outDir, name = 'take') {
  film.caption && (film.caption.end = now())
  const endAt = now()
  await sleep(0.4)
  await film.cdp.send('Page.stopScreencast')
  await sleep(0.3)
  // On a busy PC Chrome can send a picture before an older one. Each picture keeps its own time, so sort by that time.
  const fr = [...film.frames].sort((a, b) => a.ts - b.ts).filter((f, i, all) => i + 1 === all.length || all[i + 1].ts > f.ts)
  if (fr.length < 10) throw new Error('too few frames: ' + fr.length)
  const t0 = fr[0].ts
  const list = fr.map((f, i) => `file '${f.file.replace(/\\/g, '/')}'` + (fr[i + 1] ? `\nduration ${(fr[i + 1].ts - f.ts).toFixed(5)}` : ''))
  const tail = Math.max(0.5, endAt - fr.at(-1).ts)
  fs.writeFileSync(path.join(outDir, 'frames.txt'), list.join('\n'))
  const mp4 = path.join(outDir, name + '.mp4')
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(outDir, 'frames.txt'), '-vf', `fps=30,tpad=stop_mode=clone:stop_duration=${tail.toFixed(3)},scale=1920:1080:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', mp4], { encoding: 'utf-8' })
  if (r.status !== 0) throw new Error(r.stderr)
  const srt = film.cues.filter((c) => c.text.trim()).map((c, i) => `${i + 1}\n${stamp(Math.max(0, c.start - t0))} --> ${stamp(Math.max(0, c.end - t0) - 0.05)}\n${c.text}\n`).join('\n')
  fs.writeFileSync(path.join(outDir, name + '.srt'), srt, 'utf-8')
  await film.browser.close()
  return { mp4, frames: fr.length, seconds: fr.at(-1).ts - t0, errors: film.errors }
}
