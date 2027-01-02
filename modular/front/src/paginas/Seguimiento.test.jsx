// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'
import { ir } from '../rutas.jsx'

const mora = { id: 'a1', nombre: 'Mora', arete: '027', especie: 'bovino' }
const nube = { id: 'a2', nombre: 'Nube', arete: '031', especie: 'ovino' }
let pedidos, fallo, pista, abrirCamara, bloqueo

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  pedidos = []
  fallo = null
  pista = { stop: vi.fn() }
  bloqueo = { release: vi.fn() }
  abrirCamara = vi.fn(async () => ({ getTracks: () => [pista] }))
  window.scrollTo = vi.fn()
  HTMLMediaElement.prototype.play = vi.fn(async () => {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() })
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((listo) => listo(new Blob(['x'], { type: 'image/jpeg' })))
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: (...datos) => abrirCamara(...datos) } })
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: vi.fn(async () => bloqueo) } })
  vi.stubGlobal('localStorage', { getItem: (clave) => (clave === 'sesion' ? '{"nombre":"Ana","finca_nombre":"La Norte"}' : 'token') })
  vi.stubGlobal('fetch', vi.fn(async (ruta, { method, body } = {}) => {
    const responder = (datos, status = 200) => new Response(JSON.stringify(datos), { status })
    if (ruta === '/api/archivos') return responder({ id: 'f1' })
    if (ruta === '/api/analisis' && method === 'POST') {
      pedidos.push(JSON.parse(body))
      return fallo ? responder({ mensaje: fallo }, 422) : responder({ id: 'z1', nivel: 'REVISAR' })
    }
    return responder(ruta === '/api/animales' ? [mora, nube] : [])
  }))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete navigator.wakeLock
  window.history.replaceState(null, '', '/')
})

const pasar = (ms) => act(() => vi.advanceTimersByTimeAsync(ms))
async function empezar(minutos) {
  window.history.replaceState(null, '', '/animales/a1/seguimiento')
  render(<App />)
  await screen.findByText('Mora')
  if (minutos) fireEvent.change(screen.getByLabelText('Tomar una foto'), { target: { value: String(minutos) } })
  fireEvent.click(screen.getByText('Empezar'))
  await screen.findByText(/^Próxima foto a las/)
}

test('desde Analizar se elige el animal y se abre su seguimiento', async () => {
  window.history.replaceState(null, '', '/analizar')
  render(<App />)
  await screen.findByText('Mora · 027')
  expect(screen.queryByText('Tomar fotos cada cierto tiempo')).toBeNull()
  fireEvent.change(screen.getByLabelText('Animal'), { target: { value: 'a2' } })
  expect(screen.queryByText('Tomar fotos cada cierto tiempo')).toBeNull() // el análisis solo sirve para bovinos
  fireEvent.change(screen.getByLabelText('Animal'), { target: { value: 'a1' } })
  fireEvent.click(screen.getByText('Tomar fotos cada cierto tiempo'))
  expect(await screen.findByText('Empezar')).toBeTruthy()
  expect(abrirCamara).not.toHaveBeenCalled() // no se enciende sin que la persona lo pida
})

test('toma una foto cada tiempo elegido y al detenerlo apaga la cámara', async () => {
  await empezar(5)
  expect(pedidos).toHaveLength(0)
  await pasar(10_000)
  expect(pedidos).toHaveLength(1)
  expect(pedidos[0]).toMatchObject({ animal_id: 'a1', fotos: ['f1'] })
  await pasar(4 * 60_000)
  expect(pedidos).toHaveLength(1)
  await pasar(61_000)
  expect(pedidos).toHaveLength(2)
  expect(pedidos[1].clave_idempotencia).not.toBe(pedidos[0].clave_idempotencia)
  expect(within(screen.getByRole('main')).getAllByText('Conviene revisar')).toHaveLength(2)
  fireEvent.click(screen.getByText('Detener'))
  expect(pista.stop).toHaveBeenCalled()
  expect(bloqueo.release).toHaveBeenCalled()
  await pasar(20 * 60_000)
  expect(pedidos).toHaveLength(2)
  expect(screen.getAllByText('Conviene revisar')).toHaveLength(2)
})

test('si una foto no sirve lo dice y sigue con la próxima', async () => {
  fallo = 'El animal sale cortado.'
  await empezar(5)
  await pasar(10_000)
  expect(screen.getByText(/El animal sale cortado/)).toBeTruthy()
  fallo = null
  await pasar(5 * 60_000 + 1000)
  expect(screen.getByText('Conviene revisar')).toBeTruthy()
})

test('sin permiso para la cámara explica qué hacer', async () => {
  abrirCamara = vi.fn(() => Promise.reject(new DOMException('', 'NotAllowedError')))
  window.history.replaceState(null, '', '/animales/a1/seguimiento')
  render(<App />)
  fireEvent.click(await screen.findByText('Empezar'))
  expect(await screen.findByText('Cámara bloqueada')).toBeTruthy()
  expect(screen.getByText('Empezar')).toBeTruthy()
})

test('al salir de la pantalla la cámara no queda encendida', async () => {
  await empezar()
  act(() => ir('/animales'))
  expect(pista.stop).toHaveBeenCalledOnce()
  await pasar(20 * 60_000)
  expect(pedidos).toHaveLength(0)
})
