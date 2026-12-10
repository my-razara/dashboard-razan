/* Tracker Kerjaan: simpan salinan halaman di perangkat,
   biar dashboard tetap kebuka walau koneksi ke github.io lagi diputus.
   Data kerjaan TIDAK disimpan di sini (selalu langsung ke Google Apps Script). */
var PREFIX = 'razan-tracker-';
var CACHE = PREFIX + 'v3';
var CHART = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.js';

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all([
      c.addAll(['./', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'tuton/index.html?embed=1', 'tuton/assets/style.css', 'tuton/assets/app.js']).catch(function () {}),
      fetch(CHART, { mode: 'cors' }).then(function (r) { if (r.ok) return c.put(CHART, r); }).catch(function () {})
    ]);
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  /* Cuma hapus cache milik dashboard ini (domain dipakai bareng Prospek & Dara). */
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function timeout(ms) {
  return new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  /* API Apps Script: jangan disentuh. */
  if (/(^|\.)script\.google(usercontent)?\.com$/.test(url.hostname)) return;

  /* Halaman dashboard: ambil versi terbaru dulu, kalau gagal/lama pakai salinan. */
  if (req.mode === 'navigate' && url.origin === self.location.origin && url.pathname === new URL('./', self.location).pathname) {
    e.respondWith(
      Promise.race([fetch(req), timeout(6000)]).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put('./', copy); });
        }
        return res;
      }).catch(function () {
        return caches.match('./', { cacheName: CACHE }).then(function (hit) {
          return hit || fetch(req);
        });
      })
    );
    return;
  }

  /* File pendukung (Chart.js, font, ikon): pakai salinan, sambil diperbarui. */
  var own = url.origin === self.location.origin && url.pathname.indexOf(new URL('./', self.location).pathname) === 0;
  if (own || url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
          return res;
        });
        if (hit) { net.catch(function () {}); return hit; }
        return net;
      });
    }));
  }
});
