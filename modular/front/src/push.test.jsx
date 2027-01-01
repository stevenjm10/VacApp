// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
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
