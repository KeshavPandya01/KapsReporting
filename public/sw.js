// Keeps the last edition readable offline.
// Pages and news: network first, so readers never see old news while online.
// Built files: cache first, because their names change whenever their contents do.
const CACHE = 'dev-news-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key)
    await self.clients.claim()
    // The first visit loads before this worker is in charge, so save that page's files now.
    const cache = await caches.open(CACHE)
    const page = await fetch('/')
    await cache.put('/', page)
    const files = await (await fetch('/files.json')).json()
    const index = await fetch('/content/index.json')
    const { latest } = await index.clone().json()
    await cache.put('/content/index.json', index)
    await Promise.allSettled([...files, `/content/${latest}.json`].map((f) => cache.add(f)))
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
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(saved(request).then((hit) => hit ?? fetch(request).then((r) => save(request, r))))
  } else {
    const key = request.mode === 'navigate' ? '/' : request
    event.respondWith(fetch(request).then((r) => save(key, r)).catch(async () => (await saved(key)) ?? Response.error()))
  }
})
