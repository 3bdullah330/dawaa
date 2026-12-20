/* DAWAA (دواء) Service Worker — Offline Caching & Background Notification Actions */
const CACHE_NAME = 'dawaa-cache-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(['./', './index.html', './manifest.json', './favicon.svg']).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action || 'open';
  const data = notification.data || {};
  notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const payload = {
        type: 'DAWAA_NOTIFICATION_ACTION',
        action,
        doseKey: data.doseKey,
        medicationId: data.medicationId,
        scheduledIso: data.scheduledIso,
      };
      if (clients.length > 0) {
        clients[0].focus();
        clients[0].postMessage(payload);
      } else {
        const params = new URLSearchParams({
          notifAction: action,
          doseKey: data.doseKey || '',
          medicationId: data.medicationId || '',
          scheduledIso: data.scheduledIso || '',
        });
        self.clients.openWindow('./?' + params.toString());
      }
    })
  );
});
