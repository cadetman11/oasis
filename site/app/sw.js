'use strict';
/* Oasis phone app service worker: the app shell is cached; API calls go to the network first. */
const CACHE = 'oasis-pwa-v10';
const SHELL = ['./', './index.html', './app.css', './app.js', './manifest.webmanifest', './offline.html', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './favicon.png', './fonts/fraunces-latin-dded3da90a.woff2', './fonts/plexsans-latin-e2291e842c.woff2'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(event.request).catch(() => new Response(JSON.stringify({ ok: false, error: 'You are offline. Try again when you have a connection.' }), { status: 503, headers: { 'Content-Type': 'application/json' } })));
    return;
  }
  if (url.pathname.startsWith('/store/')) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const hit = await cache.match(event.request);
      if (hit) return hit;
      try { const reply = await fetch(event.request); if (reply.ok) cache.put(event.request, reply.clone()); return reply; } catch { return new Response('', { status: 504 }); }
    }));
    return;
  }
  event.respondWith(fetch(event.request).then(reply => {
    if (reply.ok) caches.open(CACHE).then(cache => cache.put(event.request, reply.clone()));
    return reply;
  }).catch(async () => (await caches.match(event.request)) || (await caches.match('./offline.html')) || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })));
});
