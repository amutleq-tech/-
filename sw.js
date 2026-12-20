/*
 * Service Worker — خرائط تيا للمناطق الأثرية (السفاح لاستكشاف الفراغات)
 * المالك الفكري الحصري: مطلق ثليج مطلق العون (مطلق العون السردية)
 * المستودع: amutleq-tech/alsaffah
 */

const CACHE_NAME = 'tia-maps-offline-v4';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/corona-cast.json',
  './assets/thermal-roi.json'
];

// سجل مرجعي محلي لخيار كورونا كوست ليُفتح ويُعرض داخل البرنامج دون الاعتماد على الشبكة
const CORONA_CAST_FALLBACK = {
  module: 'CORONA CAST',
  title: 'CORONA Atlas of the Middle East (CAST)',
  source_url: 'https://corona.cast.uark.edu/',
  archives: [
    { id: 'corona-cast', label: 'CORONA CAST Atlas', url: 'https://corona.cast.uark.edu/' },
    { id: 'usgs-ee', label: 'USGS EarthExplorer', url: 'https://earthexplorer.usgs.gov/' },
    { id: 'nasa-ecostress', label: 'NASA ECOSTRESS', url: 'https://ecostress.jpl.nasa.gov/' }
  ]
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(url).catch(() => null))
      );
      await cache.put(
        new Request('./api/corona-cast'),
        new Response(JSON.stringify(CORONA_CAST_FALLBACK), {
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // مسار داخلي يفتح خيار كورونا كوست من داخل البرنامج (أونلاين مع احتياطي أوفلاين)
  if (url.origin === self.location.origin && url.pathname.endsWith('/api/corona-cast')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
