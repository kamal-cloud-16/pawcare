// PawCare service worker: offline cache (network-first) + notification clicks.
// Bump VERSION whenever the file list changes.

const VERSION = 'pawcare-v4';

const SHELL = [
  './',
  'index.html',
  'manifest.json',
  'css/variables.css', 'css/base.css', 'css/layout.css', 'css/components.css', 'css/pages.css',
  'js/app.js', 'js/config.js',
  'js/core/auth.js', 'js/core/db.js', 'js/core/notify.js', 'js/core/scheduler.js', 'js/core/state.js', 'js/core/storage.js',
  'js/utils/data.js', 'js/utils/date.js', 'js/utils/geo.js', 'js/utils/html.js', 'js/utils/id.js', 'js/utils/image.js', 'js/utils/validate.js',
  'js/components/alertsPrompt.js', 'js/components/header.js', 'js/components/icons.js', 'js/components/modal.js', 'js/components/nav.js', 'js/components/petSwitcher.js', 'js/components/ui.js',
  'js/pages/booking.js', 'js/pages/cart.js', 'js/pages/dashboard.js', 'js/pages/emergency.js', 'js/pages/health.js', 'js/pages/login.js',
  'js/pages/meals.js', 'js/pages/more.js', 'js/pages/notifications.js', 'js/pages/orders.js', 'js/pages/pets.js', 'js/pages/register.js',
  'js/pages/reminders.js', 'js/pages/shop.js',
  'data/services.json', 'data/clinics.json', 'data/products.json', 'data/meals.json', 'data/foods.json',
  'assets/images/logo.png', 'assets/images/favicon-64.png',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png',
  'assets/icons/apple-touch-icon.png', 'assets/icons/badge-96.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first so new deploys show up immediately; fall back to cache when offline.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html')))
  );
});

// Tapping a notification opens (or focuses) the app on the related screen.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '#/home', self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = windows.find(w => w.url.startsWith(self.registration.scope));
    if (open) {
      await open.focus();
      open.postMessage({ type: 'navigate', url: target });
    } else {
      await self.clients.openWindow(target);
    }
  })());
});
