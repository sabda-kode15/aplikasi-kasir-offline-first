// public/sw.js
const CACHE_NAME = 'pos-shell-v1.0.0';

const POS_SHELL_ASSETS = [
    '/pos',
    '/manifest.json',
    '/assets/pos/pos.css',
    '/assets/pos/pos-app.js',
    '/assets/pos/pos-db.js',
    '/assets/pos/pos-sync.js',
    '/assets/pos/pos-security.js',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(POS_SHELL_ASSETS))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key !== CACHE_NAME)
                    .map((staleKey) => caches.delete(staleKey))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // 1. Abaikan request non-GET dan seluruh endpoint API (Network-Only)
    if (request.method !== 'GET' || url.pathname.startsWith('/api/')) {
        return;
    }

    // 2. Strategi Cache-First untuk App Shell & Aset POS
    event.respondWith(
        caches.match(request, { ignoreSearch: true }).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }

            return fetch(request).then((networkResponse) => {
                if (
                    networkResponse &&
                    networkResponse.ok &&
                    networkResponse.type === 'basic' &&
                    (url.pathname === '/pos' || url.pathname.startsWith('/assets/pos/'))
                ) {
                    const clone = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
                }

                return networkResponse;
            });
        })
    );
});
