// Service worker for StarBuggy Challenge Screens (offline-capable PWA).
const CACHE = 'sb-challenge-v10';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './data/screens.json',
  './assets/car_shapes.json',
  './sounds/wrong_gentler.mp3',
  './engine/main.js',
  './engine/sim/config.js',
  './engine/sim/maze.js',
  './engine/sim/state.js',
  './engine/sim/step.js',
  './engine/render/letters.js',
  './engine/render/canvas2d.js',
  './engine/input/input.js',
  './engine/audio/synth.js',
  './engine/audio/move-music.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => {}))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith('sb-challenge-')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const copy = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
