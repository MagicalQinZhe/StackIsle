'use strict';

// Scope the offline copy to this launcher. Never store a visitor's URL fragment.
const cacheName = 'stackisle-launch-v2';
const files = [self.registration.scope, new URL('launch.js', self.registration.scope).href];
self.addEventListener('install', event => {
  const requests = files.map(url => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(requests)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([self.clients.claim(), caches.delete('stackisle-launch-v1')]));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  url.hash = '';
  if (event.request.method !== 'GET' || !files.includes(url.href)) return;
  event.respondWith(caches.open(cacheName).then(cache => cache.match(url.href))
    .catch(() => null).then(hit => hit || fetch(event.request)));
});
