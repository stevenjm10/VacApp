// @vitest-environment jsdom
import { IDBFactory } from 'fake-indexeddb'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.jsx'
import { animalesGuardados, guardarAnimales, guardarPendientes, pendientes } from './offline.js'
import { ir } from './rutas.jsx'

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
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
  localStorage.setItem('token', 'solo-prueba')
  localStorage.setItem('sesion', JSON.stringify({ nombre: 'Ana', finca_nombre: 'La Norte', finca_id: 'f1', usuario_id: 'u1' }))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Ana La Norte/ }))
  fireEvent.click(screen.getByRole('button', { name: /Salir de la cuenta/ }))
  await vi.waitFor(async () => expect(await animalesGuardados()).toBeNull())
  expect(localStorage.getItem('token')).toBeNull()
})
