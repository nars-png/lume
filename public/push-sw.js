// Carregado pelo service worker do Lume (vite.config.ts → workbox.importScripts).
// Mostra as notificações enviadas pelo robô do GitHub Actions e abre o app ao tocar.
self.addEventListener('push', (event) => {
  let msg = {}
  try {
    msg = event.data ? event.data.json() : {}
  } catch {
    msg = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(msg.title || 'Lume', {
      body: msg.body || '',
      tag: msg.tag || 'lume',
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      lang: 'pt-BR',
      requireInteraction: !!msg.requireInteraction,
      renotify: !!msg.requireInteraction,
      vibrate: [200, 100, 200],
      data: { url: msg.url || './#inicio' },
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
          if ('navigate' in c) c.navigate(url).catch(() => {})
          return c.focus()
        }
      }
      return self.clients.openWindow(url)
    })
  )
})
