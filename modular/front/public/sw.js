// Service worker de VacApp (VAC-24, VAC-31): guarda la app para abrirla sin señal y recibe los avisos push.
const CACHE = 'vacapp-app-1'
const BASE = ['/', '/index.html', '/manifest.webmanifest', '/logo.svg']

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(BASE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nombres) => Promise.all(nombres.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request
  if (pedido.method !== 'GET') return
  const url = new URL(pedido.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  evento.respondWith(
    caches.match(pedido).then((guardado) => {
      const actualizar = fetch(pedido)
        .then((respuesta) => {
          if (respuesta.ok) {
            const copia = respuesta.clone()
            void caches.open(CACHE).then((cache) => cache.put(pedido, copia)).catch(() => {})
          }
          return respuesta
        })
        .catch(() => guardado ?? (pedido.mode === 'navigate' ? caches.match('/index.html') : Response.error()))
      return guardado ?? actualizar
    }),
  )
})

self.addEventListener('push', (evento) => {
  let datos = {}
  try {
    datos = evento.data ? evento.data.json() : {}
  } catch {
    datos = { titulo: 'VacApp', cuerpo: evento.data?.text() || 'Tienes un recordatorio.' }
  }
  const titulo = datos.titulo || 'Recordatorio de VacApp'
  const cuerpo = datos.cuerpo || 'Abre VacApp para verlo.'
  const url = datos.url || '/recordatorios'
  evento.waitUntil(
    self.registration.showNotification(titulo, {
      body: cuerpo,
      tag: datos.tag || url,
      icon: '/logo.svg',
      badge: '/logo.svg',
      data: { url },
    })
  )
})

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()
  const url = new URL(evento.notification.data?.url || '/recordatorios', self.location.origin).href
  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
      const abierta = ventanas.find((v) => v.url === url && 'focus' in v)
      if (abierta) return abierta.focus()
      return self.clients.openWindow(url)
    })
  )
})
