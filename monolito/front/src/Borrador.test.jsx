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

const alTerminar = vi.fn()

beforeEach(() => {
  alTerminar.mockReset()
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta({})))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const confirmar = () => screen.getByText('Confirmar y continuar')
const escribir = (etiqueta, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } })

test('pregunta cuál es y no guarda hasta confirmar', async () => {
  render(<Borrador alTerminar={alTerminar} propuesta={novedad} />)
  expect(screen.getByText('¿Cuál Lola?')).toBeTruthy()
  fireEvent.click(screen.getByText('EC-2').closest('button'))
  expect(confirmar().disabled).toBe(true)
  expect(screen.getByText('Falta la dosis y la foto o el motivo.')).toBeTruthy()
  escribir(/Dosis/, '2 ml')
  escribir(/Motivo/, 'Sin cámara')
  expect(fetch).not.toHaveBeenCalled()
  fireEvent.click(confirmar())
  await vi.waitFor(() => expect(alTerminar).toHaveBeenCalledOnce())
  const [ruta, opciones] = fetch.mock.calls[0]
  expect(ruta).toBe('/api/tratamientos')
  expect(JSON.parse(opciones.body)).toMatchObject({ animal_id: 'a2', dosis: '2 ml', clave_idempotencia: 'c1' })
})

test('sin tipo se guarda como nota de bitácora y avisa si falla', async () => {
  fetch.mockResolvedValue(respuesta({ mensaje: 'Animal no encontrado' }, 404))
  render(<Borrador alTerminar={alTerminar} propuesta={{ ...novedad, animal_id: 'a1', tipo: null }} />)
  escribir(/Motivo/, 'Sin cámara')
  fireEvent.click(confirmar())
  expect(await screen.findByText('Animal no encontrado')).toBeTruthy()
  expect(alTerminar).not.toHaveBeenCalled()
  expect(fetch.mock.calls[0][0]).toBe('/api/bitacoras')
})

test('descartar no guarda nada', () => {
  render(<Borrador alTerminar={alTerminar} propuesta={novedad} />)
  fireEvent.click(screen.getByText('Descartar'))
  expect(alTerminar).toHaveBeenCalledWith(null)
  expect(fetch).not.toHaveBeenCalled()
})

test('interpretar muestra una propuesta por animal', async () => {
  vi.stubGlobal('crypto', { randomUUID: () => 'c9' })
  fetch.mockResolvedValue(respuesta({ novedades: [novedad] }))
  render(<Dictado />)
  fireEvent.click(screen.getByText('Prefiero escribirlo'))
  escribir('Texto del dictado', 'vacuné a Lola')
  fireEvent.click(screen.getByText('Continuar'))
  expect(await screen.findByText('¿Cuál Lola?')).toBeTruthy()
})

test('con muchos animales se elige en una lista y se puede cambiar', () => {
  const candidatos = Array.from({ length: 6 }, (_, n) => ({ id: `b${n}`, nombre: `Vaca ${n}`, arete: `${n}`, lote: null }))
  render(<Borrador alTerminar={alTerminar} propuesta={{ ...novedad, mencion: 'Estrella', candidatos }} />)
  expect(screen.getByText(/Dijiste «Estrella»/)).toBeTruthy()
  escribir('Animal', 'b3')
  fireEvent.click(screen.getByText('Elegir este animal'))
  expect(screen.getByText('Vaca 3')).toBeTruthy()
  fireEvent.click(screen.getByText('Cambiar'))
  expect(screen.getByLabelText('Animal')).toBeTruthy()
})

test('revisa una por una, deja una para después y muestra lo guardado', async () => {
  const vacuna = { ...novedad, animal_id: 'a1', dosis: '2 ml' }
  const recordatorio = { mencion: 'Lola', animal_id: 'a2', candidatos: lolas, tipo: 'OTRO', descripcion: 'Revisar', vence: '2999-01-01', repetir_cantidad: null, repetir_unidad: null }
  vi.stubGlobal('fetch', vi.fn(async (ruta) => respuesta(ruta.endsWith('interpretar') ? { novedades: [vacuna], recordatorios: [recordatorio] } : ruta === '/api/animales' ? lolas : {})))
  render(<Dictado />)
  fireEvent.click(screen.getByText('Prefiero escribirlo'))
  escribir('Texto del dictado', 'vacuné a Lola y luego la reviso')
  fireEvent.click(screen.getByText('Continuar'))
  expect(await screen.findByText('Novedad 1 de 2')).toBeTruthy()
  fireEvent.click(screen.getAllByText('Dejar para después')[0])
  expect(screen.getByText('Novedad 2 de 2')).toBeTruthy()
  fireEvent.click(screen.getByText('Crear recordatorio'))
  expect(await screen.findByText('Novedad 1 de 2')).toBeTruthy()
  expect(screen.getByText(/Recordatorio creado para Lola/)).toBeTruthy()
  expect(screen.queryByText('Dejar para después')).toBeNull() // es la última
  escribir(/Motivo/, 'Sin cámara')
  fireEvent.click(confirmar())
  expect(await screen.findByText('Todo quedó guardado')).toBeTruthy()
  expect(screen.getByText('Guardaste 1 novedad y 1 recordatorio.')).toBeTruthy()
})
