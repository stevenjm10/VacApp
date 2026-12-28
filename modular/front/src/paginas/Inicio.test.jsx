// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'
import { hoy } from '../api.js'

const sesion = { nombre: 'Ana Toapanta', finca_nombre: 'La Norte', finca_id: 'f1' }
const recordatorio = (id, vence, completado = false) => ({ id, animal_id: `a${id}`, animal: 'Canela · 014', descripcion: `Revisar ${id}`, vence, completado })
const animales = [{ id: 'a1', especie: 'bovino', arete: '014', nombre: 'Canela' }, { id: 'l1', especie: 'porcino', lote: 'Corral 1', cantidad: 40 }]
const activos = [{ animal_id: 'a1' }, { animal_id: 'a1' }, { animal_id: 'l1' }]
let recordatorios

beforeEach(() => {
  recordatorios = [recordatorio('1', '2000-01-01'), recordatorio('2', hoy()), recordatorio('3', '2999-01-01'), recordatorio('4', '2000-01-01', true)]
  window.history.replaceState(null, '', '/')
  localStorage.setItem('sesion', JSON.stringify(sesion))
  vi.stubGlobal('fetch', async (ruta) => new Response(JSON.stringify({ '/api/recordatorios': recordatorios, '/api/animales': animales, '/api/tratamientos/activos': activos }[ruta] ?? [])))
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

test('saluda y avisa cuántos recordatorios vencidos o de hoy hay', async () => {
  render(<App />)
  expect(screen.getByText(/, Ana$/)).toBeTruthy()
  expect((await screen.findByText('Recordatorios', { selector: 'nav a span' })).parentElement.textContent).toMatch(/2 por hacer/)
  expect(screen.getByText('Hoy, 2 por hacer')).toBeTruthy()
  expect(screen.getAllByText(/^Revisar/).map((r) => r.textContent)).toEqual(['Revisar 1', 'Revisar 2']) // lo atrasado primero
})

test('cuenta los animales de los lotes y no repite el que tiene dos tratamientos', async () => {
  render(<App />)
  expect((await screen.findByText('En tratamiento')).nextSibling.textContent).toBe('2')
  expect((await screen.findByText('Animales', { selector: 'dt' })).nextSibling.textContent).toBe('41')
})

test('sin nada para hoy muestra el próximo control', async () => {
  recordatorios = [recordatorio('3', '2999-01-01'), recordatorio('5', '2999-02-01')]
  render(<App />)
  expect(await screen.findByText(/No tienes nada pendiente para hoy/)).toBeTruthy()
  expect(screen.getAllByText(/^Revisar/).map((r) => r.textContent)).toEqual(['Revisar 3'])
})

test('buscar lleva al inventario con lo escrito', () => {
  render(<App />)
  fireEvent.change(screen.getByLabelText('Buscar por arete o nombre'), { target: { value: 'Mora' } })
  fireEvent.submit(screen.getByLabelText('Buscar por arete o nombre').form)
  expect(window.location.pathname + window.location.search).toBe('/animales?buscar=Mora')
})

test('grabar desde Inicio empieza de una vez y al recargar no vuelve a grabar', async () => {
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => ({ getTracks: () => [] }) }, configurable: true })
  vi.stubGlobal('MediaRecorder', class { start() {} stop() { this.onstop() } })
  render(<App />)
  fireEvent.click(screen.getByText('Dictar', { selector: '.inicio-accesos a' }))
  expect(await screen.findByText('Detener y revisar')).toBeTruthy()
  expect(window.location.pathname + window.location.search).toBe('/dictar')
})
