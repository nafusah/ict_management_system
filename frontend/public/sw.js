/*
 * Service Worker لتطبيق سطح المكتب (PWA).
 * - طلبات /api لا تُخزَّن أبداً: البيانات دائماً من الخادم مباشرة.
 * - ملفات /assets (بأسماء مُشفّرة) تُخزَّن وتُقرأ من الذاكرة لتسريع الفتح.
 * - الصفحات: من الشبكة أولاً، ومن آخر نسخة محفوظة عند انقطاع الاتصال.
 */
const VERSION = 'ict-v2'
const SHELL_CACHE = `${VERSION}-shell`
const ASSET_CACHE = `${VERSION}-assets`
const SHELL_URLS = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/images/ims_logo.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .catch(() => undefined),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api')) return

  // ملفات البناء ثابتة (اسمها يتغير مع كل إصدار) => من الذاكرة أولاً
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const hit = await cache.match(request)
        if (hit) return hit
        const res = await fetch(request)
        if (res.ok) cache.put(request, res.clone())
        return res
      }),
    )
    return
  }

  // التنقل بين الصفحات => الشبكة أولاً، ثم آخر نسخة محفوظة من الواجهة
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy))
          }
          return res
        })
        .catch(async () => (await caches.match('/')) ?? Response.error()),
    )
    return
  }

  // صور وأيقونات => الشبكة أولاً مع نسخة احتياطية
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok && (url.pathname.startsWith('/images/') || url.pathname.startsWith('/icons/'))) {
          const copy = res.clone()
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy))
        }
        return res
      })
      .catch(async () => (await caches.match(request)) ?? Response.error()),
  )
})
