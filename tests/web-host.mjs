// The real web host is not the small server of this repo. Cloudflare Pages sends /index.html to "/" with a redirect,
// and it answers an address that does not exist with its own page. A browser refuses a saved answer that came through
// a redirect, so the saved copy of the app (the service worker) is tested on a server with those two rules.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const root = resolve(fileURLToPath(new URL('../dist/', import.meta.url)))
const type = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.woff2': 'font/woff2'
}
const webHost = createServer(async (request, response) => {
  const { pathname, search } = new URL(request.url, 'http://host')
  if (pathname.endsWith('/index.html')) {
    response.writeHead(308, { Location: pathname.slice(0, -'index.html'.length) + search }).end()
    return
  }
  const path = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname))
  const body = path.startsWith(root + sep) ? await readFile(path).catch(() => null) : null
  if (body) response.writeHead(200, { 'Content-Type': type[extname(path)] ?? 'text/plain', 'Cache-Control': 'public, max-age=0, must-revalidate' }).end(body)
  else response.writeHead(404, { 'Content-Type': type['.html'] }).end('<!doctype html><title>Page not found</title><p>This page does not exist.</p>')
})

export async function checkWebHost(browser) {
  webHost.listen(0, '127.0.0.1')
  await once(webHost, 'listening')
  const base = 'http://127.0.0.1:' + webHost.address().port + '/'
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(9000)
    const visit = async (what, go) => {
      await go().catch(error => assert.fail(what + ': ' + error.message.split('\n')[0]))
      await page.locator('#main-title').filter({ hasText: '139 of 205 games' }).waitFor().catch(() => assert.fail(what + ': the first screen is not drawn'))
      assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(9, 14, 42)', what + ': the page has its style')
    }
    await visit('first visit', () => page.goto(base))
    await page.waitForFunction(() => navigator.serviceWorker.controller)
    await visit('second visit', () => page.goto(base))
    await visit('reload', () => page.reload())
    await visit('a link with a question mark', () => page.goto(base + '?from=a-link'))
    await visit('the address with index.html', () => page.goto(base + 'index.html'))
    for (const address of ['no-such-page', 'deep/no-such-page.html']) {
      const answer = await page.goto(base + address)
      assert.equal(answer.status(), 404, address + ': the host answers')
      assert.equal(await page.title(), 'Page not found', address)
    }
    await context.setOffline(true)
    await visit('no network', () => page.goto(base))
    await visit('no network, the address with index.html', () => page.goto(base + 'index.html'))
  } finally {
    await context.close()
    webHost.close()
    webHost.closeAllConnections()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--mute-audio'] })
  try {
    await checkWebHost(browser)
    process.stdout.write('The saved copy works on a web host that redirects index.html\n')
  } finally {
    await browser.close()
  }
}
