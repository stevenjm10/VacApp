// Service worker de VacApp (VAC-24): recibe el aviso del servidor y abre el recordatorio al tocarlo.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (evento) => evento.waitUntil(self.clients.claim()))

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
