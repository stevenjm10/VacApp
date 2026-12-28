// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Borrador from './Borrador.jsx'

const respuesta = (datos, status = 200) => ({ ok: status < 400, status, json: async () => datos })

const alTerminar = vi.fn()

beforeEach(() => {
  alTerminar.mockReset()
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

  render(<Borrador alTerminar={alTerminar} propuesta={{
    clave: 'c1', mencion: 'Lola', animal_id: 'a1', candidatos: [],
    tipo: null, nota: 'Come bien', referencia_audio: 'audio1', texto: 'Come bien',
  }} />)
  escribir(/Motivo si no hay foto/, 'Sin cámara')
  fireEvent.click(screen.getByText('Confirmar y continuar'))
  await vi.waitFor(() => expect(alTerminar).toHaveBeenCalledOnce())

  expect(fetchMock.mock.calls[0][0]).toBe('/api/dictados')
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
    animal_id: 'a1', referencia_audio: 'audio1', texto: 'Come bien', clave_idempotencia: 'c1',
  })
  expect(fetchMock.mock.calls[1][0]).toBe('/api/bitacoras')
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({
    animal_id: 'a1', dictado_id: 'd1', motivo_sin_foto: 'Sin cámara', nota: 'Come bien',
  })
})

test('sin foto no guarda hasta que se escribe el motivo', async () => {
  const fetchMock = vi.fn().mockResolvedValue(respuesta({}))
  vi.stubGlobal('fetch', fetchMock)

  render(<Borrador alTerminar={alTerminar} propuesta={{
    clave: 'c3', mencion: 'Lola', animal_id: 'a1', candidatos: [],
    tipo: null, nota: 'Come bien',
  }} />)
  expect(screen.getByText('Confirmar y continuar').disabled).toBe(true)
  escribir(/Motivo si no hay foto/, 'Sin batería')
  fireEvent.click(screen.getByText('Confirmar y continuar'))
  await vi.waitFor(() => expect(alTerminar).toHaveBeenCalledOnce())
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ motivo_sin_foto: 'Sin batería' })
})

test('sube la foto a /api/archivos y usa el id devuelto en la bitácora', async () => {
  vi.stubGlobal('crypto', { randomUUID: () => 'k1' })
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(respuesta({ id: 'foto-1' }))
    .mockResolvedValueOnce(respuesta({}))
  vi.stubGlobal('fetch', fetchMock)

  render(<Borrador alTerminar={alTerminar} propuesta={{
    clave: 'c4', mencion: 'Lola', animal_id: 'a1', candidatos: [],
    tipo: null, nota: 'Come bien',
  }} />)
  const archivo = new File(['foto'], 'foto.jpg', { type: 'image/jpeg' })
  fireEvent.change(screen.getByLabelText(/Foto del animal/), { target: { files: [archivo] } })
  expect(await screen.findByText(/Foto adjuntada/)).toBeTruthy()
  fireEvent.click(screen.getByText('Confirmar y continuar'))
  await vi.waitFor(() => expect(alTerminar).toHaveBeenCalledOnce())

  expect(fetchMock.mock.calls[0][0]).toBe('/api/archivos')
  expect(fetchMock.mock.calls[0][1].body).toBeInstanceOf(FormData)
  expect(fetchMock.mock.calls[1][0]).toBe('/api/bitacoras')
  const cuerpo = JSON.parse(fetchMock.mock.calls[1][1].body)
  expect(cuerpo.fotos).toEqual(['foto-1'])
  expect(cuerpo.motivo_sin_foto).toBeUndefined()
})

test('vincula el dictado a la aplicación con la foto subida', async () => {
  vi.stubGlobal('crypto', { randomUUID: () => 'k2' })
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(respuesta({ id: 'foto-2' }))
    .mockResolvedValueOnce(respuesta({ dictado: { id: 'd2' }, borrador: {} }))
    .mockResolvedValueOnce(respuesta({}))
  vi.stubGlobal('fetch', fetchMock)

  render(<Borrador alTerminar={alTerminar} propuesta={{
    clave: 'c2', mencion: 'Lola', animal_id: 'a1', candidatos: [],
    tipo: 'vacuna', producto: 'Aftosa', dosis: '5 ml', nota: 'vacuné a Lola',
    referencia_audio: 'audio2', texto: 'vacuné a Lola',
  }} />)
  const archivo = new File(['foto'], 'envase.jpg', { type: 'image/jpeg' })
  fireEvent.change(screen.getByLabelText(/Foto del envase/), { target: { files: [archivo] } })
  expect(await screen.findByText(/Foto adjuntada/)).toBeTruthy()
  fireEvent.click(screen.getByText('Confirmar y continuar'))
  await vi.waitFor(() => expect(alTerminar).toHaveBeenCalledOnce())

  expect(fetchMock.mock.calls[0][0]).toBe('/api/archivos')
  expect(fetchMock.mock.calls[1][0]).toBe('/api/dictados')
  expect(fetchMock.mock.calls[2][0]).toBe('/api/tratamientos')
  expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toMatchObject({
    animal_id: 'a1', dictado_id: 'd2', fotos: ['foto-2'],
  })
})
