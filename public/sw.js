// Lets the app at /app/ open without a connection. It keeps the app's own
// public files only: never notes, never anything from Dropbox (notes kept for
// offline reading are in IndexedDB, see src/lib/offline.ts).
//
// The page comes from the network whenever it answers, so a deploy shows at
// once; its scripts and styles have a hash in their name and never change.

const CACHE = 'xkymd-app'
const PAGE = '/app/'
const EXTRAS = ['/favicon.svg', '/manifest.webmanifest', '/icon-192.png']
const SLOW = 4000

self.addEventListener('install', (event) => {
  event.waitUntil(fetch(PAGE, { cache: 'no-cache' }).then(keepPage).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  // Any address of the app is the same page; it is kept without the query,
  // which holds the sign-in code when Dropbox sends the user back.
  if (request.mode === 'navigate') {
    if (url.pathname === PAGE) event.respondWith(page(event))
  } else if (url.pathname.startsWith('/assets/') || EXTRAS.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname).then((kept) => kept ?? fetch(request)))
  }
})

async function page(event) {
  const network = fetch(event.request).then((res) => {
    if (res.ok) event.waitUntil(keepPage(res.clone()).catch(() => {}))
    return res
  })
  const kept = await caches.match(PAGE)
  if (!kept) return network
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW, kept))
  return Promise.race([network.then((res) => (res.ok ? res : kept)), slow]).catch(() => kept)
}

function assetsOf(html) {
  return [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
}

/** Keeps the page once all its files are kept, so what is kept always works. */
async function keepPage(res) {
  if (!res.ok) throw new Error(`The app page answered ${res.status}`)
  const html = await res.text()
  const cache = await caches.open(CACHE)
  const old = await (await cache.match(PAGE))?.text()
  if (html === old) return
  const wanted = assetsOf(html)
  await Promise.all(
    [...wanted, ...EXTRAS].map(async (path) => {
      if (wanted.includes(path) && (await cache.match(path))) return
      const file = await fetch(path)
      // Never keep a page as a script, whatever the server or a Wi-Fi portal answers.
      if (!file.ok || file.headers.get('Content-Type')?.includes('text/html')) throw new Error(`${path} is missing`)
      await cache.put(path, file)
    }),
  )
  await cache.put(PAGE, new Response(html, { headers: res.headers }))
  // A tab may still be loading the page before this one: keep its files too.
  const keep = new Set([PAGE, ...EXTRAS, ...wanted, ...assetsOf(old ?? '')])
  for (const request of await cache.keys()) if (!keep.has(new URL(request.url).pathname)) await cache.delete(request)
}
