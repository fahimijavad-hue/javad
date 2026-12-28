// Service Worker — مصحف حفظ قرآن ۱۴۰۵ (نسخه ۳۵ PWA آفلاین)
const SHELL_CACHE = 'mushaf-hifz-1405-shell-v35';
const ASSET_CACHE = 'mushaf-hifz-1405-assets-v1';

const SHELL_FILES = [
  './',
  './index.html',
  './tasmee-worker.js',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

const CACHEABLE_FONT_HOSTS = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'verses.quran.foundation',
  'static.qurancdn.com',
  'cdn.jsdelivr.net'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((k) => k.startsWith('mushaf-hifz-1405-shell-') && k !== SHELL_CACHE)
        .map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  // ۱) درخواست‌های ناوبری (باز کردن اپ یا رفرش صفحه): اول شبکه برای دریافت آپدیت، در صورت آفلاین فوری از کش
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // ۲) فایل‌های استاتیک خود برنامه (آیکون‌ها و مانیفست): اول کش، سپس شبکه
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  // ۳) فونت‌های وب (Vazirmatn، UthmanicHafs، فونت‌های صفحه QCF): کش دائمی برای اجرای بی‌نقص آفلاین
  if (CACHEABLE_FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req).then((res) => {
            if (res && (res.status === 200 || res.type === 'opaque')) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          }).catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
  }
});
