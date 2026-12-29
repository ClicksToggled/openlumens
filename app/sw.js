// Keeps a copy of the app so the web version also opens without internet. The newest version wins when there is internet.
const NAME = 'openlumens-1', FILES = ['./','index.html','output.html','remote.html','style.css','app.js','start.js','about.html','font.woff2','ui.js','layouts.js','remote.js','phone.js','geom.js','effects.js','render.js','media.js','qrcode.js','peerjs.js','icon.svg','favicon.svg','icon-192.png','icon-512.png','app.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('openlumens-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(NAME).then(x => x.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
