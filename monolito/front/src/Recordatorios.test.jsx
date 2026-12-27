// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Recordatorios from './Recordatorios.jsx'
import { hoy } from './api.js'

const uno = (id, animal, vence, completado = false) => ({ id, animal, vence, completado, descripcion: 'Vacunar' })
const lista = [uno('1', 'Mora', '2000-01-01'), uno('2', 'Lola', hoy()), uno('3', 'Luna', '2999-01-01')]
const respuesta = (datos, status = 200) => ({ ok: status < 400, status, json: async () => datos })

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(lista)))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const seccion = (titulo) => screen.getByText(titulo).parentElement.textContent

test('separa vencidos, de hoy y próximos con su animal', async () => {
  render(<Recordatorios />)
  await screen.findByText('Mora')
  expect(seccion('Vencidos')).toContain('Mora')
  expect(seccion('De hoy')).toContain('Lola')
  expect(seccion('Próximos')).toContain('Luna')
})

test('completa el recordatorio elegido y permite deshacer', async () => {
  fetch
    .mockResolvedValueOnce(respuesta([lista[1]]))
    .mockResolvedValueOnce(respuesta({}))
    .mockResolvedValueOnce(respuesta([{ ...lista[1], completado: true }]))
  render(<Recordatorios />)
  fireEvent.click(await screen.findByText('Completar'))
  expect(await screen.findByText('Deshacer')).toBeTruthy()
  expect(seccion('Completados')).toContain('Lola')
  const [ruta, opciones] = fetch.mock.calls[1]
  expect([ruta, opciones.method]).toEqual(['/api/recordatorios', 'PATCH'])
  expect(JSON.parse(opciones.body)).toMatchObject({ id: '2', completado: true })
})

test('avisa si falla', async () => {
  fetch.mockResolvedValue(respuesta({ mensaje: 'Sin servicio' }, 500))
  render(<Recordatorios />)
  expect(await screen.findByText('Sin servicio')).toBeTruthy()
})
