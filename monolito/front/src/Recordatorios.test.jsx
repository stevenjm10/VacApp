// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Recordatorios from './Recordatorios.jsx'
import { hoy } from './api.js'
import { useRecordatorios } from './recordatorios.js'

const uno = (id, animal, vence, completado = false) => ({ id, animal_id: `a${id}`, animal, vence, completado, descripcion: `Vacunar ${id}` })
const respuesta = (datos, status = 200) => ({ ok: status < 400, status, json: async () => datos })
let lista

beforeEach(() => {
  lista = [uno('1', 'Mora', '2000-01-01'), uno('2', 'Lola', hoy()), uno('3', 'Luna', '2999-01-01')]
  window.history.replaceState(null, '', '/recordatorios')
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
  vi.stubGlobal('fetch', vi.fn(async (ruta, { method, body }) => {
    if (ruta === '/api/animales') return respuesta([{ id: 'a1', nombre: 'Mora', arete: '027', especie: 'bovino', raza: 'Holstein' }])
    if (method === 'PATCH') {
      const { id, completado } = JSON.parse(body)
      lista = lista.map((r) => (r.id === id ? { ...r, completado } : r))
    }
    return respuesta(lista)
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const Pantalla = () => <Recordatorios {...useRecordatorios('/recordatorios')} />
const seccion = (titulo) => screen.getByRole('heading', { name: titulo }).parentElement.textContent

test('separa vencidos, de hoy y próximos con su animal', async () => {
  render(<Pantalla />)
  await screen.findByText('Mora · Bovino · Holstein')
  expect(seccion('Vencidos')).toMatch(/027.*Mora.*Venció hace/)
  expect(seccion('Hoy')).toContain('Lola')
  expect(seccion('Próximos')).toContain('Luna')
})

test('completa el recordatorio elegido y permite deshacer', async () => {
  render(<Pantalla />)
  fireEvent.click(await screen.findByText('Vacunar 2'))
  fireEvent.click(await screen.findByText('Marcar como completada'))
  expect(await screen.findByText('Recordatorio completado')).toBeTruthy()
  expect(seccion('Completados')).toContain('Lola')
  const [ruta, opciones] = fetch.mock.calls.find(([, { method }]) => method === 'PATCH')
  expect(ruta).toBe('/api/recordatorios')
  expect(JSON.parse(opciones.body)).toMatchObject({ id: '2', completado: true, hoy: hoy() })
  fireEvent.click(screen.getByText('Deshacer'))
  expect(await screen.findByText('Marcar como completada')).toBeTruthy()
})

test('si no se guarda el cambio lo dice y sigue pendiente', async () => {
  window.history.replaceState(null, '', '/recordatorios?ver=2')
  render(<Pantalla />)
  const boton = await screen.findByText('Marcar como completada')
  fetch.mockImplementation(async () => respuesta({ mensaje: 'Sin servicio' }, 500))
  fireEvent.click(boton)
  expect((await screen.findByRole('alert')).textContent).toContain('Sin servicio')
  expect(screen.getByText('Marcar como completada')).toBeTruthy()
})

test('avisa si falla y deja intentar otra vez', async () => {
  const bien = fetch.getMockImplementation()
  fetch.mockImplementation(async () => respuesta({ mensaje: 'Sin servicio' }, 500))
  render(<Pantalla />)
  expect(await screen.findByText('Sin servicio')).toBeTruthy()
  fetch.mockImplementation(bien)
  fireEvent.click(screen.getByText('Intentar otra vez'))
  expect(await screen.findByText('Vacunar 1')).toBeTruthy()
})
