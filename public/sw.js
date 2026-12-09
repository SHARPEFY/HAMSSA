// Offline shell + Quran data cache + encrypted push notifications.
// App data itself lives in IndexedDB + Supabase (API calls are never cached here).
const V = 'sogheni-v3'
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg', '/icon-192.png']
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return
  if (u.pathname.startsWith('/quran/') || u.pathname.startsWith('/assets/')) {
    e.respondWith(caches.open(V).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r })))
    return
  }
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => { const cl = r.clone(); caches.open(V).then(c => c.put('/index.html', cl)); return r }).catch(() => caches.match('/index.html')))
  }
})

// ── push: payload is sealed with the user's key; open it with the key cached on this device ──
function getKey(uid) {
  return new Promise(res => {
    const r = indexedDB.open('hamsa-vault', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('k')
    r.onerror = () => res(null)
    r.onsuccess = () => { try { const g = r.result.transaction('k').objectStore('k').get(uid); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null) } catch { res(null) } }
  })
}
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
async function openSealed(key, sealed, aad) {
  const [v, iv, ct] = sealed.split('.')
  if (v !== 'v1') throw new Error('version')
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv), additionalData: new TextEncoder().encode(aad) }, key, unb64(ct))
  return JSON.parse(new TextDecoder().decode(pt))
}
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let title = 'صغني — SOGHENI', body = 'لديك تذكير 🌸', tag, url = '/#/day'
    try {
      const d = e.data ? e.data.json() : {}
      tag = d.tag || d.id
      const key = d.uid ? await getKey(d.uid) : null
      if (key && d.payload) { const p = await openSealed(key, d.payload, 'push:' + d.id); title = p.title || title; body = p.body || body; if (typeof p.url === 'string' && p.url.startsWith('/')) url = p.url }
    } catch (_) { /* signed out on this device or unreadable: show the generic text, never anything sensitive */ }
    await self.registration.showNotification(title, { body, tag, icon: '/icon-192.png', badge: '/icon-192.png', lang: 'ar', dir: 'auto', data: { url } })
  })())
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of all) { if ('focus' in c) { c.navigate && c.navigate(e.notification.data?.url || '/'); return c.focus() } }
    return self.clients.openWindow(e.notification.data?.url || '/')
  })())
})
