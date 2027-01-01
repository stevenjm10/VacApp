// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'
import { crearLector } from '../lector.js'
import { ir } from '../rutas.jsx'

vi.mock('../lector.js', async (original) => ({ ...(await original()), crearLector: vi.fn() }))

const CODIGO = 'f49ed3a3-4191-44fd-8594-217dc778788e'
const animal = { id: 'mora', arete: '027', nombre: 'Mora', especie: 'bovino', lote: null, nacimiento: null }
let leido, permiso, pista, respuestaQr, abrirCamara

const responder = (datos, status = 200) => new Response(JSON.stringify(datos), { status })
const entrar = () => {
  localStorage.setItem('token', 'token')
  localStorage.setItem('sesion', JSON.stringify({ nombre: 'Ana', finca_nombre: 'La Norte' }))
}
const pedidas = () => fetch.mock.calls.map(([ruta]) => ruta).filter((ruta) => ruta.startsWith('/api/qr/'))
const abrir = (ruta) => {
  window.history.replaceState(null, '', ruta)
  render(<App />)
}

beforeEach(() => {
  localStorage.clear()
  entrar()
  leido = ''
  permiso = 'granted'
  pista = { stop: vi.fn() }
  respuestaQr = () => responder(animal)
  abrirCamara = vi.fn(async () => ({ getTracks: () => [pista] }))
  crearLector.mockResolvedValue(async () => leido)
  window.scrollTo = vi.fn()
  HTMLMediaElement.prototype.play = vi.fn(async () => {})
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: (...datos) => abrirCamara(...datos) } })
  Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async () => ({ state: permiso }) } })
  vi.stubGlobal('fetch', vi.fn(async (ruta) => {
    if (ruta.startsWith('/api/qr/')) return respuestaQr()
    if (ruta.includes('/ficha/')) return responder({ animal, tratamientos: [] })
    if (ruta === '/api/sesiones') return responder({ token: 'nuevo', sesion: { nombre: 'Ana', finca_nombre: 'La Norte' } })
    return responder([])
  }))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

test('lee el QR, abre la ficha correcta y apaga la cámara', async () => {
  abrir('/escanear')
  expect(await screen.findByText('Apunta al código del animal.')).toBeTruthy()
  leido = CODIGO
  expect(await screen.findByRole('heading', { name: 'Mora' })).toBeTruthy()
  expect(window.location.pathname).toBe('/animales/mora')
  expect(pedidas()).toEqual([`/api/qr/${CODIGO}`])
  expect(pista.stop).toHaveBeenCalledOnce()
})

test('sin sesión primero pide entrar y después abre la ficha', async () => {
  localStorage.clear()
  abrir(`/qr/${CODIGO}`)
  expect(screen.getByRole('button', { name: 'Ingresar' })).toBeTruthy()
  expect(screen.getByText(/Se abrirá el animal que escaneaste/)).toBeTruthy()
  expect(pedidas()).toEqual([])
  fireEvent.change(screen.getByLabelText(/Correo o teléfono/), { target: { value: 'ana@ejemplo.com' } })
  fireEvent.change(screen.getByLabelText(/Contraseña/), { target: { value: 'solo-prueba' } })
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }))
  expect(await screen.findByRole('heading', { name: 'Mora' })).toBeTruthy()
})

test('si la sesión venció lo dice y conserva el código', async () => {
  respuestaQr = () => responder({ mensaje: 'Inicia sesión' }, 401)
  abrir(`/qr/${CODIGO}`)
  expect((await screen.findByRole('alert')).textContent).toContain('Tu sesión venció')
  expect(localStorage.getItem('token')).toBeNull()
  expect(window.location.pathname).toBe(`/qr/${CODIGO}`)
})

test('un código desconocido o de otra finca avisa sin dar datos y deja escanear otra vez', async () => {
  respuestaQr = () => responder({ mensaje: 'Animal no encontrado' }, 404)
  abrir(`/qr/${CODIGO}`)
  expect((await screen.findByRole('alert')).textContent).toContain('No es de ningún animal de tu finca')
  fireEvent.click(screen.getByText('Escanear otra vez'))
  expect(await screen.findByText('Apunta al código del animal.')).toBeTruthy()
})

test('un QR que no es de VacApp no se envía al servidor', async () => {
  leido = 'WIFI:S:finca;P:clave;;'
  abrir('/escanear')
  expect(await screen.findByText('No conocemos este código')).toBeTruthy()
  expect(pedidas()).toEqual([])
  expect(window.location.pathname).toBe('/qr/desconocido')
})

test('sin conexión no dice que el código sea desconocido y deja reintentar', async () => {
  respuestaQr = () => Promise.reject(new TypeError('sin red'))
  abrir(`/qr/${CODIGO}`)
  expect((await screen.findByRole('alert')).textContent).toContain('No hay conexión')
  respuestaQr = () => responder(animal)
  fireEvent.click(screen.getByText('Intentar otra vez'))
  expect(await screen.findByRole('heading', { name: 'Mora' })).toBeTruthy()
})

test('explica para qué quiere la cámara antes de pedirla', async () => {
  permiso = 'prompt'
  abrir('/escanear')
  const permitir = await screen.findByText('Permitir cámara')
  expect(abrirCamara).not.toHaveBeenCalled()
  fireEvent.click(permitir)
  expect(await screen.findByText('Apunta al código del animal.')).toBeTruthy()
  expect(abrirCamara).toHaveBeenCalledOnce()
})

test.each([
  ['NotAllowedError', 'Cámara bloqueada'], ['NotFoundError', 'No encontramos una cámara'], ['NotReadableError', 'No pudimos abrir la cámara'],
])('con %s explica qué hacer y ofrece buscar', async (nombre, titulo) => {
  abrirCamara = vi.fn(() => Promise.reject(new DOMException('', nombre)))
  abrir('/escanear')
  expect(await screen.findByText(titulo)).toBeTruthy()
  expect(screen.getByText('Buscar por arete o nombre').getAttribute('href')).toBe('/animales')
})

test('un navegador sin cámara, o sin HTTPS, no se queda en blanco', async () => {
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined })
  abrir('/escanear')
  expect(await screen.findByText('No encontramos una cámara')).toBeTruthy()
})

test('si no logra leer ofrece ayuda y vuelve a intentar', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  abrir('/escanear')
  await screen.findByText('Apunta al código del animal.')
  await act(() => vi.advanceTimersByTimeAsync(21_000))
  expect(screen.getByText('No se pudo leer el código')).toBeTruthy()
  expect(pista.stop).toHaveBeenCalled()
  fireEvent.click(screen.getByText('Intentar otra vez'))
  expect(await screen.findByText('Apunta al código del animal.')).toBeTruthy()
})

test('al salir mientras se abre, la cámara no queda encendida', async () => {
  let permitir
  abrirCamara = vi.fn(() => new Promise((resolver) => { permitir = resolver }))
  abrir('/escanear')
  await waitFor(() => expect(abrirCamara).toHaveBeenCalled())
  act(() => ir('/animales'))
  await act(async () => permitir({ getTracks: () => [pista] }))
  expect(pista.stop).toHaveBeenCalledOnce()
})
