// Keeps the last edition readable offline.
// Pages and news: network first, so readers never see old news while online.
// Built files: cache first, because their names change whenever their contents do.
const CACHE = 'dev-news-v9'
const at = (path) => new URL(path, self.registration.scope).href // the app may live in a subfolder

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key)
    await self.clients.claim()
    // The first visit loads before this worker is in charge, so save that page's files now.
    const cache = await caches.open(CACHE)
    const page = await fetch(at('./'))
    await cache.put(at('./'), page)
    const files = await (await fetch(at('files.json'))).json()
    const index = await fetch(at('content/index.json'))
    const { days } = await index.clone().json()
    await cache.put(at('content/index.json'), index)
    await Promise.allSettled([...files, ...days.slice(0, 7).map((d) => `content/${d}.json`), 'content/live.json', 'content/written.json'].map((f) => cache.add(at(f))))
  })())
})

// Hosts may add "Vary: Origin", which would stop saved scripts and styles from matching.
const saved = (request) => caches.match(request, { ignoreVary: true })
const save = async (request, response) => {
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone())
  return response
}
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== location.origin) return
  if (url.href.startsWith(at('monitor.html')) || url.href.startsWith(at('content/status.json'))) return // must never replace the app's saved page
  if (url.href.startsWith(at('s/'))) return // small pages for shared links, always from the network
  if (url.href.startsWith(at('assets/'))) {
    event.respondWith(saved(request).then((hit) => hit ?? fetch(request).then((r) => save(request, r))))
  } else {
    const key = request.mode === 'navigate' ? at('./') : request
    event.respondWith(fetch(request).then((r) => save(key, r)).catch(async () => (await saved(key)) ?? Response.error()))
  }
})
