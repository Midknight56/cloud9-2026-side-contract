import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const source = new URL('src/', root)
const output = new URL('dist/', root)
const publicFolder = new URL('public/', root)
const dataFolder = new URL('public-data/', root)
const names = (await readdir(source, { recursive: true }))
  .filter(path => path.endsWith('.ts'))
  .map(path => path.replaceAll('\\', '/').replace(/\.ts$/u, '.js'))
const pages = (await readdir(publicFolder)).sort()
await mkdir(output, { recursive: true })
for (const name of pages) await cp(new URL(name, publicFolder), new URL(name, output))
await cp(new URL('league.json', dataFolder), new URL('league.json', output))
const assets = [...names, ...pages, 'league.json'].sort()
// A champion picture that cannot be fetched never blocks the install. The League pages show the names without it.
const optional = pages.filter(name => /^c-[a-z0-9-]+\.webp$/u.test(name)).map(name => './' + name)
const digest = createHash('sha256').update('split-cache-v3')
for (const name of assets) {
  digest.update(name)
  digest.update(await readFile(new URL(name, output)))
}
const buildId = digest.digest('hex').slice(0, 16)
// The start page is saved under its folder address "./". A web host may answer index.html with a redirect, and a browser refuses
// a saved answer that came through one. An address that is not a file of the app is for the host to answer.
const saved = assets.map(path => path === 'index.html' ? './' : './' + path)
const worker = [
  "'use strict'",
  'const prefix = "side-contract:" + self.registration.scope + ":"',
  'const revision = prefix + "' + buildId + '"',
  'const assets = ' + JSON.stringify(saved),
  'const optional = ' + JSON.stringify(optional),
  'self.addEventListener("install", event => {',
  '  event.waitUntil((async () => {',
  '    const cache = await caches.open(revision)',
  '    await cache.addAll(assets.filter(asset => !optional.includes(asset)))',
  '    await Promise.allSettled(optional.map(async asset => {',
  '      const response = await fetch(asset, { signal: AbortSignal.timeout(3000) })',
  '      if (response.ok) await cache.put(asset, response)',
  '    }))',
  '    await self.skipWaiting()',
  '  })())',
  '})',
  'self.addEventListener("activate", event => {',
  '  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== revision).map(key => caches.delete(key)))).then(() => self.clients.claim()))',
  '})',
  'self.addEventListener("fetch", event => {',
  '  if (event.request.method !== "GET" || !event.request.url.startsWith(self.registration.scope)) return',
  '  const address = asset => new URL(asset, self.registration.scope).pathname',
  '  const path = new URL(event.request.url).pathname',
  '  const requested = path === address("./index.html") ? "./" : assets.find(asset => address(asset) === path)',
  '  if (!requested) return',
  '  event.respondWith(caches.open(revision).then(cache => cache.match(requested)).then(hit => hit ?? fetch(event.request)))',
  '})',
  ''
].join('\n')
await writeFile(new URL('sw.js', output), worker)
await writeFile(new URL('build.json', output), JSON.stringify({ buildId, assets, optional }, null, 2) + '\n')
process.stdout.write('Side Contract build ' + buildId + ' · ' + assets.length + ' offline assets · ' + fileURLToPath(output) + '\n')
