// Service worker de VacApp (VAC-24, VAC-31): guarda la app para abrirla sin señal y recibe los avisos push.
const CACHE = 'vacapp-app-1'
const BASE = ['/', '/index.html', '/manifest.webmanifest', '/logo.svg']

// En la primera visita la app se descarga antes de que esto funcione: sus archivos se guardan aquí
async function guardarApp() {
  const cache = await caches.open(CACHE)
  await cache.addAll(BASE)
  const pagina = await (await cache.match('/index.html')).text()
  const archivos = Array.from(pagina.matchAll(/"(\/assets\/[^"]+)"/g), ([, ruta]) => ruta)
  await cache.addAll(archivos)
  // Lo que la app carga solo al usarlo, como el lector de QR: en el campo ya no se podría descargar
  for (const archivo of archivos.filter((ruta) => ruta.endsWith('.js'))) {
    const codigo = await (await cache.match(archivo)).text()
    await cache.addAll(Array.from(codigo.matchAll(/import\([`"']\.\/([^`"']+)[`"']\)/g), ([, ruta]) => `/assets/${ruta}`))
  }
}

self.addEventListener('install', (evento) => {
  evento.waitUntil(guardarApp().then(() => self.skipWaiting()))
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

  const pedirRed = () => fetch(pedido).then((respuesta) => {
    if (respuesta.ok) {
      const copia = respuesta.clone()
      void caches.open(CACHE).then((cache) => cache.put(pedido, copia)).catch(() => {})
    }
    return respuesta
  })

  if (pedido.mode === 'navigate') {
    // Para abrir páginas, primero la versión publicada; sin señal o con el servidor apagado, la guardada
    const publicada = pedirRed().then((respuesta) => (respuesta.status >= 500 ? Promise.reject(new Error('servidor apagado')) : respuesta))
    evento.respondWith(publicada.catch(() => caches.match(pedido).then((guardada) => guardada ?? caches.match('/index.html'))))
    return
  }

  evento.respondWith(
    caches.match(pedido).then((guardado) => guardado ?? pedirRed().catch(() => Response.error())),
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
