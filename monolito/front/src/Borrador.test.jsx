// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Borrador from './Borrador.jsx'
import Dictado from './Dictado.jsx'

const lolas = [
  { id: 'a1', nombre: 'Lola', arete: 'EC-1', lote: null },
  { id: 'a2', nombre: 'Lola', arete: 'EC-2', lote: null },
]
const novedad = {
  clave: 'c1', mencion: 'Lola', animal_id: null, candidatos: lolas,
  tipo: 'vacuna', producto: 'Aftosa', dosis: null, nota: 'vacuné a Lola',
}
const respuesta = (datos, status = 200) => ({ ok: status < 400, status, json: async () => datos })

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta({})))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const confirmar = () => screen.getByText('Confirmar y guardar')
const escribir = (etiqueta, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } })

test('pregunta cuál es y no guarda hasta confirmar', async () => {
  render(<Borrador novedad={novedad} />)
  expect(confirmar().disabled).toBe(true)
  escribir(/Cuál animal/, 'a2')
  escribir(/Dosis/, '2 ml')
  escribir(/Motivo/, 'Sin cámara')
  expect(fetch).not.toHaveBeenCalled()
  fireEvent.click(confirmar())
  expect(await screen.findByText(/Guardado/)).toBeTruthy()
  const [ruta, opciones] = fetch.mock.calls[0]
  expect(ruta).toBe('/api/tratamientos')
  expect(JSON.parse(opciones.body)).toMatchObject({ animal_id: 'a2', dosis: '2 ml', clave_idempotencia: 'c1' })
})

test('sin tipo se guarda como nota de bitácora y avisa si falla', async () => {
  fetch.mockResolvedValue(respuesta({ mensaje: 'Animal no encontrado' }, 404))
  render(<Borrador novedad={{ ...novedad, animal_id: 'a1', tipo: null }} />)
  escribir(/Motivo/, 'Sin cámara')
  fireEvent.click(confirmar())
  expect(await screen.findByText('Animal no encontrado')).toBeTruthy()
  expect(fetch.mock.calls[0][0]).toBe('/api/bitacoras')
})

test('descartar no guarda nada', () => {
  render(<Borrador novedad={novedad} />)
  fireEvent.click(screen.getByText('Descartar'))
  expect(screen.queryByText('Confirmar y guardar')).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})

test('interpretar muestra una propuesta por animal', async () => {
  vi.stubGlobal('crypto', { randomUUID: () => 'c9' })
  fetch.mockResolvedValue(respuesta({ novedades: [novedad] }))
  render(<Dictado />)
  escribir(/Texto del dictado/, 'vacuné a Lola')
  fireEvent.click(screen.getByText('Interpretar'))
  expect(await screen.findByText('Confirmar y guardar')).toBeTruthy()
})
