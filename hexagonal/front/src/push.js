import { pedir } from './api.js'

// Avisos en el teléfono aunque la app esté cerrada (VAC-24)
export const disponible = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

// El navegador guarda una sola suscripción para todas las cuentas: aquí se anota de quién es
const DUENO = 'avisos_de'
const persona = () => JSON.parse(localStorage.getItem('sesion'))?.usuario_id ?? ''
let baja = Promise.resolve() // la que se hace al cambiar de cuenta; hasta que termina, el navegador aún da la anterior

function bytesDeBase64Url(texto) {
  const bytes = Uint8Array.from(atob(texto.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  return bytes.buffer
}

export async function estado() {
  if (!disponible() || Notification.permission !== 'granted') return false
  await baja
  const registro = await navigator.serviceWorker.getRegistration('/sw.js')
  return Boolean(registro && await registro.pushManager.getSubscription())
}

export async function activar() {
  if (!disponible()) throw new Error('Este navegador no permite avisos con la app cerrada.')
  const permiso = await Notification.requestPermission()
  if (permiso !== 'granted') throw new Error('No diste permiso para recibir avisos.')
  const { vapid_public_key: llave } = await pedir('/api/push/config', undefined, undefined, 'GET')
  if (!llave) throw new Error('El servidor aún no tiene configurados los avisos.')
  const registro = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  await navigator.serviceWorker.ready
  await baja
  const suscripcion = await registro.pushManager.getSubscription() ?? await registro.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: bytesDeBase64Url(llave),
  })
  const json = suscripcion.toJSON()
  try {
    await pedir('/api/push/suscripciones', JSON.stringify({
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    }))
  } catch (error) {
    // Si el servidor no la guardó, el navegador tampoco: si no, el botón diría que los avisos están activados
    await suscripcion.unsubscribe().catch(() => {})
    throw error
  }
  localStorage.setItem(DUENO, persona())
  return true
}

export async function desactivar() {
  const registro = await navigator.serviceWorker.getRegistration('/sw.js')
  const suscripcion = registro && await registro.pushManager.getSubscription()
  if (suscripcion) {
    await pedir('/api/push/suscripciones', JSON.stringify({ endpoint: suscripcion.endpoint }), undefined, 'DELETE')
    await suscripcion.unsubscribe()
  }
  return false
}

async function quitarDelTelefono(token) {
  if (!disponible()) return
  const registro = await navigator.serviceWorker.getRegistration('/sw.js')
  const suscripcion = await registro?.pushManager.getSubscription()
  if (!suscripcion) return
  if (token) { // sin esperar la respuesta: si no llega, el servidor la borra cuando el próximo aviso falle
    fetch('/api/push/suscripciones', {
      method: 'DELETE',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ endpoint: suscripcion.endpoint }),
    }).catch(() => {})
  }
  await suscripcion.unsubscribe()
}

// Al salir de la cuenta: este teléfono deja de recibir los avisos de quien sale
export function olvidarAvisos(token) {
  localStorage.removeItem(DUENO)
  baja = quitarDelTelefono(token).catch(() => {})
}

// Al entrar: si los avisos son de otra persona (su sesión venció y no salió), se quitan
export function revisarAvisos() {
  if (localStorage.getItem(DUENO) !== persona()) olvidarAvisos()
}
