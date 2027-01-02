// @vitest-environment jsdom
import { IDBFactory } from 'fake-indexeddb'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.jsx'
import AvisosPush from './componentes/moleculas/AvisosPush.jsx'
import { activar, desactivar, estado } from './push.js'

const respuesta = (datos, status = 200) => ({ ok: status < 400, status, json: async () => datos })
const VAPID = btoa('clave-publica-vapid')
let suscripcion, registro, pedidos

beforeEach(() => {
  suscripcion = {
    endpoint: 'https://push.ejemplo.com/abc',
    toJSON: () => ({ endpoint: 'https://push.ejemplo.com/abc', keys: { p256dh: 'p', auth: 'a' } }),
    unsubscribe: vi.fn(async () => true),
  }
  registro = {
    pushManager: {
      getSubscription: vi.fn(async () => null),
      subscribe: vi.fn(async () => {
        registro.pushManager.getSubscription.mockResolvedValue(suscripcion)
        return suscripcion
      }),
    },
  }
  pedidos = []
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register: vi.fn(async () => registro), ready: Promise.resolve(registro), getRegistration: vi.fn(async () => registro) },
  })
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', {
    permission: 'default',
    requestPermission: vi.fn(async () => {
      Notification.permission = 'granted'
      return 'granted'
    }),
  })
  vi.stubGlobal('fetch', vi.fn(async (ruta, opciones = {}) => {
    pedidos.push([ruta, opciones])
    if (ruta === '/api/push/config') return respuesta({ vapid_public_key: VAPID })
    return respuesta({})
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

test('activa la cámara de avisos: permiso, service worker, suscripción y guardado', async () => {
  expect(await activar()).toBe(true)
  expect(Notification.requestPermission).toHaveBeenCalledOnce()
  expect(navigator.serviceWorker.register).toHaveBeenCalledWith('/sw.js', { scope: '/' })
  expect(registro.pushManager.subscribe).toHaveBeenCalledOnce()
  expect(pedidos.find(([r]) => r === '/api/push/suscripciones')[1].body).toContain('https://push.ejemplo.com/abc')
  expect(await estado()).toBe(true)
})

test('desactiva y borra la suscripción en el servidor', async () => {
  registro.pushManager.getSubscription.mockResolvedValue(suscripcion)
  expect(await desactivar()).toBe(false)
  const borrado = pedidos.find(([r, o] ) => r === '/api/push/suscripciones' && o.method === 'DELETE')
  expect(JSON.parse(borrado[1].body)).toEqual({ endpoint: suscripcion.endpoint })
  expect(suscripcion.unsubscribe).toHaveBeenCalledOnce()
})

test('el botón permite activar y desactivar los avisos', async () => {
  render(<AvisosPush />)
  fireEvent.click(await screen.findByRole('button', { name: /Activar avisos/ }))
  expect(await screen.findByRole('button', { name: /Avisos activados/ })).toBeTruthy()
  registro.pushManager.getSubscription.mockResolvedValue(suscripcion)
  fireEvent.click(screen.getByRole('button', { name: /Avisos activados/ }))
  expect(await screen.findByRole('button', { name: /Activar avisos/ })).toBeTruthy()
})

test('si no da permiso, explica el fallo sin suscribir', async () => {
  Notification.requestPermission.mockResolvedValue('denied')
  await expect(activar()).rejects.toThrow('No diste permiso')
  expect(registro.pushManager.subscribe).not.toHaveBeenCalled()
})

const RECHAZO = 'Este navegador no permite avisos con la app cerrada.'

// Como el navegador de verdad: al darse de baja, ya no hay suscripción
function alGuardar(responder) {
  const normal = fetch.getMockImplementation()
  fetch.mockImplementation(async (ruta, opciones) => (ruta === '/api/push/suscripciones' ? responder() : normal(ruta, opciones)))
  suscripcion.unsubscribe.mockImplementation(async () => {
    registro.pushManager.getSubscription.mockResolvedValue(null)
    return true
  })
}

test.each([
  ['la API la rechaza', () => respuesta({ mensaje: RECHAZO }, 400), RECHAZO],
  ['se corta la conexión', () => { throw new TypeError('Failed to fetch') }, 'No hay conexión'],
])('si %s, dice el motivo y al volver a entrar no aparece activado', async (_, responder, motivo) => {
  alGuardar(responder)
  render(<AvisosPush />)
  fireEvent.click(await screen.findByRole('button', { name: /Activar avisos/ }))
  expect((await screen.findByRole('alert')).textContent).toContain(motivo)
  cleanup()
  render(<AvisosPush />)
  await vi.waitFor(() => expect(registro.pushManager.getSubscription).toHaveBeenCalledTimes(2))
  expect(await estado()).toBe(false)
  expect(screen.getByRole('button', { name: /Activar avisos/ })).toBeTruthy()
})

test('si tampoco puede darse de baja, muestra el motivo de la API y no el del navegador', async () => {
  alGuardar(() => respuesta({ mensaje: RECHAZO }, 400))
  suscripcion.unsubscribe.mockRejectedValue(new DOMException('NetworkError'))
  await expect(activar()).rejects.toThrow(RECHAZO)
})

const ANA = { nombre: 'Ana', finca_nombre: 'La Norte', finca_id: 'f1', usuario_id: 'ana' }
const LUIS = { ...ANA, nombre: 'Luis', usuario_id: 'luis' }
const boton = (name) => screen.findByRole('button', { name })
const bajas = () => pedidos.filter(([ruta, o]) => ruta === '/api/push/suscripciones' && o.method === 'DELETE')

// La app abierta en Recordatorios, con la sesión de Ana y sus avisos activados
async function abrirConAvisosDeAna() {
  vi.stubGlobal('indexedDB', new IDBFactory())
  window.history.replaceState(null, '', '/recordatorios')
  suscripcion.unsubscribe.mockImplementation(async () => {
    registro.pushManager.getSubscription.mockResolvedValue(null)
    return true
  })
  localStorage.setItem('token', 'token-de-ana')
  localStorage.setItem('sesion', JSON.stringify(ANA))
  await activar()
  render(<App />)
  await boton('Avisos activados')
}

// Desde ahora, esta ruta responde otra cosa
function responder(ruta, respuestaNueva) {
  const normal = fetch.getMockImplementation()
  fetch.mockImplementation((pedida, opciones = {}) => {
    if (pedida !== ruta) return normal(pedida, opciones)
    pedidos.push([pedida, opciones])
    return respuestaNueva(opciones)
  })
}

async function salir() {
  fireEvent.click(screen.getByRole('link', { name: /La Norte/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
  fireEvent.click(screen.getByRole('button', { name: 'Sí, cerrar sesión' }))
  await screen.findByRole('heading', { name: 'Ingresa a tu finca' })
}

async function entrar(sesion) {
  responder('/api/sesiones', async () => respuesta({ token: `token-de-${sesion.usuario_id}`, sesion }))
  fireEvent.change(screen.getByLabelText('Correo o teléfono'), { target: { value: 'alguien@ejemplo.com' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'solo-prueba' } })
  fireEvent.click(screen.getByText('Ingresar'))
  fireEvent.click(await screen.findByRole('link', { name: /^Recordatorios/ }))
  await screen.findByRole('heading', { name: 'Recordatorios' })
  await new Promise((listo) => setTimeout(listo, 30)) // el botón empieza apagado y luego lee su estado
}

test('al salir, el teléfono deja de recibir sus avisos y quien entra después activa los suyos', async () => {
  await abrirConAvisosDeAna()
  await salir()
  await vi.waitFor(() => expect(suscripcion.unsubscribe).toHaveBeenCalledOnce())
  expect(bajas().map(([, o]) => [o.headers.Authorization, JSON.parse(o.body)])).toEqual([['Bearer token-de-ana', { endpoint: suscripcion.endpoint }]])
  await entrar(LUIS)
  fireEvent.click(await boton('Activar avisos'))
  await boton('Avisos activados')
})

test.each([
  ['no hay conexión', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['el servidor no contesta', () => new Promise(() => {})],
])('sale igual y se da de baja en el teléfono si %s', async (_, sinRespuesta) => {
  await abrirConAvisosDeAna()
  responder('/api/push/suscripciones', sinRespuesta)
  await salir()
  expect(localStorage.getItem('token')).toBeNull()
  await vi.waitFor(() => expect(suscripcion.unsubscribe).toHaveBeenCalledOnce())
})

test.each([
  ['la misma persona, los conserva', ANA, 'Avisos activados', 0],
  ['otra persona, se quitan', LUIS, 'Activar avisos', 1],
])('si la sesión vence y entra %s', async (_, sesion, texto, veces) => {
  await abrirConAvisosDeAna()
  let vencida = true
  responder('/api/recordatorios', async () => (vencida ? respuesta({}, 401) : respuesta([])))
  window.dispatchEvent(new Event('recordatorio-guardado')) // la lista se pide otra vez
  await screen.findByText('Tu sesión venció')
  vencida = false
  await entrar(sesion)
  await boton(texto)
  expect(suscripcion.unsubscribe).toHaveBeenCalledTimes(veces)
})

test('al activar espera a que termine la baja de quien salió', async () => {
  await abrirConAvisosDeAna()
  let terminar
  suscripcion.unsubscribe.mockImplementation(() => new Promise((listo) => {
    terminar = () => { registro.pushManager.getSubscription.mockResolvedValue(null); listo(true) }
  }))
  await salir()
  await vi.waitFor(() => expect(suscripcion.unsubscribe).toHaveBeenCalledOnce())
  registro.pushManager.subscribe.mockClear()
  await entrar(LUIS)
  fireEvent.click(await boton('Activar avisos'))
  await new Promise((listo) => setTimeout(listo, 30))
  expect(registro.pushManager.subscribe).not.toHaveBeenCalled()
  terminar()
  await vi.waitFor(() => expect(registro.pushManager.subscribe).toHaveBeenCalledOnce()) // una nueva, no la de Ana
})
