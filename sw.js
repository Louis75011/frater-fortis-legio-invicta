// Frater Fortis : Legio Invicta.
// Network first, cache as a fallback: the latest online version always wins.
const VERSION = 'frater-fortis-1.9.1';
// 'broforce-' caches come from the former name of the game.
const PREFIXES = ['frater-fortis-', 'broforce-'];
const FILES = ['./', 'index.html', 'js/intro.js', 'js/bande.js', 'js/affiche.js', 'js/socle.js', 'js/entree.js', 'js/records.js', 'js/guide.js', 'js/recit.js', 'js/provinces.js', 'js/niveaux.js', 'js/bosses.js', 'js/decor.js', 'js/portraits.js', 'js/scenes.js', 'js/versus.js', 'js/extras.js', 'manifest.webmanifest', 'icons/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => PREFIXES.some(p => k.startsWith(p)) && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then(c => c.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
