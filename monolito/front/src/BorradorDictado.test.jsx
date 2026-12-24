// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Borrador from './Borrador.jsx'

const respuesta = (datos, status = 200) => ({ ok: status < 400, status, json: async () => datos })

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const escribir = (etiqueta, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } })

test('guarda el dictado y lo vincula a la bitácora con motivo', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(respuesta({ dictado: { id: 'd1' }, borrador: {} }))
    .mockResolvedValueOnce(respuesta({}))
  vi.stubGlobal('fetch', fetchMock)

  render(<Borrador novedad={{
    clave: 'c1', mencion: 'Lola', animal_id: 'a1', candidatos: [],
    tipo: null, nota: 'Come bien', referencia_audio: 'audio1', texto: 'Come bien',
  }} />)
  escribir(/Motivo si no hay foto/, 'Sin cámara')
  fireEvent.click(screen.getByText('Confirmar y guardar'))
  expect(await screen.findByText(/Guardado/)).toBeTruthy()

  expect(fetchMock.mock.calls[0][0]).toBe('/api/dictados')
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
    animal_id: 'a1', referencia_audio: 'audio1', texto: 'Come bien', clave_idempotencia: 'c1',
  })
  expect(fetchMock.mock.calls[1][0]).toBe('/api/bitacoras')
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({
    animal_id: 'a1', dictado_id: 'd1', motivo_sin_foto: 'Sin cámara', nota: 'Come bien',
  })
})

test('vincula el dictado a la aplicación con fotos', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(respuesta({ dictado: { id: 'd2' }, borrador: {} }))
    .mockResolvedValueOnce(respuesta({}))
  vi.stubGlobal('fetch', fetchMock)

  render(<Borrador novedad={{
    clave: 'c2', mencion: 'Lola', animal_id: 'a1', candidatos: [],
    tipo: 'vacuna', producto: 'Aftosa', dosis: '5 ml', nota: 'vacuné a Lola',
    referencia_audio: 'audio2', texto: 'vacuné a Lola',
  }} />)
  escribir(/Fotos/, 'foto1, foto2')
  fireEvent.click(screen.getByText('Confirmar y guardar'))
  expect(await screen.findByText(/Guardado/)).toBeTruthy()

  expect(fetchMock.mock.calls[0][0]).toBe('/api/dictados')
  expect(fetchMock.mock.calls[1][0]).toBe('/api/tratamientos')
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({
    animal_id: 'a1', dictado_id: 'd2', fotos: ['foto1', 'foto2'],
  })
})
