// @vitest-environment jsdom
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.jsx'
import { animalesGuardados, guardar, guardarAnimales, guardarPendientes, leer, pendientes } from './offline.js'
import { ir } from './rutas.jsx'

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('avisa cuando la API responde', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  render(<App />)
  expect(await screen.findByText('API conectada')).toBeTruthy()
})

test('avisa cuando no hay conexión', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')))
  render(<App />)
  expect(await screen.findByText(/No pudimos conectar con VacApp/)).toBeTruthy()
})

// Ana ya entró; `api` da lo que contesta cada ruta
function entraAna(api) {
  localStorage.setItem('token', 'solo-prueba')
  localStorage.setItem('sesion', JSON.stringify({ nombre: 'Ana', finca_nombre: 'La Norte', finca_id: 'f1', usuario_id: 'u1' }))
  vi.stubGlobal('fetch', vi.fn(async (ruta) => ({ ok: true, status: 200, json: async () => api[ruta]?.() ?? [] })))
  render(<App />)
  return screen.findByRole('navigation', { name: 'Principal' })
}

test.each([
  ['pasa un minuto', () => vi.advanceTimersByTime(60_000)],
  ['vuelve la señal', () => window.dispatchEvent(new Event('online'))],
  ['se vuelve a mirar la app', () => document.dispatchEvent(new Event('visibilitychange'))],
])('lo que no pudo subir se intenta solo cuando %s', async (_, ocurre) => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  await guardarPendientes([{ clave: 'c1', usuario_id: 'u1', animal_id: 'a1', nota: 'Cojea', fecha: '2026-12-29', fotos: [], motivo_sin_foto: 'Sin foto' }])
  let hayRed = false
  await entraAna({ '/api/bitacoras': () => { if (!hayRed) throw new Error('sin red'); return {} } })
  fetch.mockImplementation(async (ruta) => (ruta === '/api/bitacoras' && !hayRed ? Promise.reject(new Error('sin red')) : { ok: true, status: 200, json: async () => [] }))
  act(() => { window.dispatchEvent(new Event('online')) })
  await vi.waitFor(async () => expect(await pendientes()).toMatchObject([{ estado: 'error' }]))

  hayRed = true
  act(() => { ocurre() })
  await vi.waitFor(async () => expect(await pendientes()).toEqual([]))
})

test('con señal, lo que se guarda sube sin tocar nada más', async () => {
  window.history.replaceState(null, '', '/sin-conexion')
  await entraAna({ '/api/animales': () => [{ id: 'a1', nombre: 'Mora', especie: 'bovino' }] })
  await screen.findByRole('option', { name: 'Mora' })
  fireEvent.change(screen.getByLabelText('Animal'), { target: { value: 'a1' } })
  fireEvent.change(screen.getByLabelText('Qué pasó'), { target: { value: 'Cojea' } })
  fireEvent.click(screen.getByRole('button', { name: /Guardar en el teléfono/ }))
  await vi.waitFor(() => expect(fetch.mock.calls.filter(([ruta]) => ruta === '/api/bitacoras')).toHaveLength(1))
  await vi.waitFor(async () => expect(await pendientes()).toEqual([]))
})

test('un animal recién registrado se puede elegir para anotar sin señal, aunque el teléfono tenga la lista de antes', async () => {
  const animales = [{ id: 'a1', nombre: 'Mora', especie: 'bovino' }]
  await entraAna({ '/api/animales': () => [...animales] })
  await vi.waitFor(async () => expect(await animalesGuardados()).toHaveLength(1))
  animales.push({ id: 'a2', nombre: 'Luna', especie: 'bovino' })
  act(() => ir('/sin-conexion'))
  await vi.waitFor(async () => expect(await animalesGuardados()).toHaveLength(2))
  await act(() => new Promise((listo) => setTimeout(listo, 50))) // ya se leyeron las dos listas
  expect(screen.getByRole('option', { name: 'Luna' })).toBeTruthy()
})

test('al salir borra los animales guardados en el teléfono', async () => {
  await guardarAnimales([{ id: 'a1', nombre: 'Mora' }])
  await guardar('leido:/api/recordatorios', [{ id: 'r1' }])
  localStorage.setItem('token', 'solo-prueba')
  localStorage.setItem('sesion', JSON.stringify({ nombre: 'Ana', finca_nombre: 'La Norte', finca_id: 'f1', usuario_id: 'u1' }))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  render(<App />)
  fireEvent.click(await screen.findByRole('link', { name: /Ana La Norte/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
  fireEvent.click(screen.getByRole('button', { name: 'Sí, cerrar sesión' }))
  await vi.waitFor(async () => expect([await animalesGuardados(), await leer('leido:/api/recordatorios')]).toEqual([null, null]))
  expect(localStorage.getItem('token')).toBeNull()
})

// Con AWS apagado contesta su puerta de entrada: un 500 que no es de la API
const apagado = async () => ({ ok: false, status: 500, json: async () => ({ message: 'Internal Server Error' }) })

test('con el servidor apagado se ve lo descargado, y lo que se registra espera y sube después', async () => {
  const revisar = { id: 'r1', animal_id: 'a1', animal: 'Mora', descripcion: 'Revisar a Mora', vence: '2000-01-01', completado: false }
  const api = { '/api/recordatorios': () => [revisar], '/api/animales': () => [{ id: 'a1', nombre: 'Mora', especie: 'bovino' }] }
  await entraAna(api)
  await screen.findByText('Revisar a Mora')
  await vi.waitFor(async () => expect(await leer('leido:/api/recordatorios')).toHaveLength(1))

  const encendido = fetch.getMockImplementation()
  fetch.mockImplementation(apagado)
  act(() => ir('/recordatorios?ver=r1'))
  fireEvent.click(await screen.findByRole('button', { name: 'Marcar como completada' }))
  expect(await screen.findByText('Recordatorio completado')).toBeTruthy()
  expect(screen.getByText(/Sin conexión: ves lo último descargado/)).toBeTruthy()

  act(() => ir('/animales/registrar'))
  fireEvent.change(screen.getByLabelText('Arete'), { target: { value: 'EC-9' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar animal' }))
  expect(await screen.findByText('EC-9 quedó en el teléfono')).toBeTruthy()
  expect((await pendientes()).map(({ nota }) => nota)).toEqual(['Hecho: Revisar a Mora', 'Registrar EC-9'])

  fetch.mockClear()
  fetch.mockImplementation(encendido)
  act(() => { window.dispatchEvent(new Event('online')) })
  await vi.waitFor(async () => expect(await pendientes()).toEqual([]))
  const enviados = fetch.mock.calls.filter(([, opciones]) => opciones?.body).map(([ruta, { method, body }]) => [method, ruta, JSON.parse(body)])
  expect(enviados).toMatchObject([['PATCH', '/api/recordatorios', { id: 'r1', completado: true }], ['POST', '/api/animales', { arete: 'EC-9' }]])
})
