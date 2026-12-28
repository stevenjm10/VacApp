// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'
import { hoy } from '../api.js'

const sesion = { nombre: 'Ana Toapanta', finca_nombre: 'La Norte', finca_id: 'f1' }
const recordatorio = (id, vence, completado = false) => ({ id, animal_id: `a${id}`, animal: 'Canela · 014', descripcion: `Revisar ${id}`, vence, completado })
let recordatorios

beforeEach(() => {
  recordatorios = [recordatorio('1', '2000-01-01'), recordatorio('2', hoy()), recordatorio('3', '2999-01-01'), recordatorio('4', '2000-01-01', true)]
  window.history.replaceState(null, '', '/')
  localStorage.setItem('sesion', JSON.stringify(sesion))
  vi.stubGlobal('fetch', async (ruta) => new Response(JSON.stringify(ruta === '/api/recordatorios' ? recordatorios : [])))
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
  expect(screen.getByText('Controles vencidos · 1')).toBeTruthy()
  expect(screen.getByText('Próximos controles · 1')).toBeTruthy()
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
  fireEvent.click(screen.getByText('Grabar dictado', { selector: '.inicio-grabar' }))
  expect(await screen.findByText('Detener y guardar')).toBeTruthy()
  expect(window.location.pathname + window.location.search).toBe('/dictar')
})
