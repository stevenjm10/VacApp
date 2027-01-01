// @vitest-environment jsdom
import { IDBFactory } from 'fake-indexeddb'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Inventario from './Inventario.jsx'
import SinConexion from './SinConexion.jsx'
import Navegacion from '../componentes/organismos/Navegacion.jsx'
import { guardarAnimales, guardarPendientes, pendientes } from '../offline.js'

const MORA = { id: 'a1', nombre: 'Mora', especie: 'bovino', arete: '027' }
// Forma de useAnimales(): un objeto por id, no una lista
const POR_ID = { a1: MORA }
const respuesta = (datos, status = 200) => ({ ok: status < 400, status, json: async () => datos })

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  localStorage.clear()
  window.history.replaceState(null, '', '/sin-conexion')
  vi.stubGlobal('fetch', vi.fn(async (ruta, opciones = {}) => {
    if (ruta === '/api/archivos') return respuesta({ id: 'foto-1' })
    if (ruta === '/api/bitacoras') return respuesta({ id: 'novedad-1', ...JSON.parse(opciones.body) })
    return respuesta([])
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('guarda la bitácora y sus fotos en el teléfono, muestra qué falta y la sube después', async () => {
  render(<SinConexion animales={POR_ID} usuarioId="u-ana" />)
  fireEvent.change(screen.getByLabelText('Animal'), { target: { value: 'a1' } })
  fireEvent.change(screen.getByLabelText('Qué pasó'), { target: { value: 'La Mora comió bien' } })
  fireEvent.click(screen.getByRole('button', { name: /Guardar en el teléfono/ }))

  expect(await screen.findByText(/Qué falta por subir \(1\)/)).toBeTruthy()
  expect(screen.getByText('La Mora comió bien')).toBeTruthy()
  expect(fetch).not.toHaveBeenCalled()
  expect(await pendientes()).toMatchObject([{ usuario_id: 'u-ana', animal_id: 'a1' }])

  fireEvent.click(screen.getByRole('button', { name: /Subir ahora/ }))
  await waitFor(() => expect(screen.getByText(/Qué falta por subir \(0\)/)).toBeTruthy())
  const bitacora = fetch.mock.calls.find(([r]) => r === '/api/bitacoras')
  expect(JSON.parse(bitacora[1].body)).toMatchObject({
    animal_id: 'a1', nota: 'La Mora comió bien', motivo_sin_foto: 'Foto pendiente',
  })
  expect(await pendientes()).toEqual([])
})

test('sube las fotos guardadas antes que la bitácora y reutiliza la clave al reintentar', async () => {
  fetch.mockImplementationOnce(async () => respuesta({ mensaje: 'Sin señal' }, 503))
  render(<SinConexion animales={POR_ID} usuarioId="u-ana" />)
  fireEvent.change(screen.getByLabelText('Animal'), { target: { value: 'a1' } })
  fireEvent.change(screen.getByLabelText('Qué pasó'), { target: { value: 'Revisión de ubre' } })
  const archivo = new File(['contenido'], 'ubre.jpg', { type: 'image/jpeg' })
  fireEvent.change(screen.getByLabelText(/Fotos/), { target: { files: [archivo] } })
  expect(await screen.findByText('1 foto guardada en el teléfono')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /Guardar en el teléfono/ }))

  fireEvent.click(await screen.findByRole('button', { name: /Subir ahora/ }))
  expect(await screen.findByText(/No se pudo subir: Sin señal/)).toBeTruthy()
  const primerIntento = fetch.mock.calls.filter(([r]) => r === '/api/archivos')
  expect(primerIntento).toHaveLength(1)

  fireEvent.click(screen.getByRole('button', { name: /Subir ahora/ }))
  await waitFor(() => expect(screen.getByText(/Qué falta por subir \(0\)/)).toBeTruthy())
  const subidas = fetch.mock.calls.filter(([r]) => r === '/api/archivos')
  expect(subidas).toHaveLength(2)
  expect(subidas[1][1].body.get('clave_idempotencia')).toBe(subidas[0][1].body.get('clave_idempotencia'))
  const bitacora = fetch.mock.calls.find(([r]) => r === '/api/bitacoras')
  expect(JSON.parse(bitacora[1].body).fotos).toEqual(['foto-1'])
})

test('si falla la subida, el registro sigue en la lista con el error', async () => {
  fetch.mockImplementation(async (ruta) => ruta === '/api/bitacoras' ? respuesta({ mensaje: 'Sin señal' }, 503) : respuesta({}))
  render(<SinConexion animales={POR_ID} usuarioId="u-ana" />)
  fireEvent.change(screen.getByLabelText('Animal'), { target: { value: 'a1' } })
  fireEvent.change(screen.getByLabelText('Qué pasó'), { target: { value: 'Pendiente de señal' } })
  fireEvent.click(screen.getByRole('button', { name: /Guardar en el teléfono/ }))
  fireEvent.click(await screen.findByRole('button', { name: /Subir ahora/ }))
  expect(await screen.findByText(/No se pudo subir: Sin señal/)).toBeTruthy()
  expect(await pendientes()).toHaveLength(1)
})

test('solo muestra y sube los pendientes de quien entró', async () => {
  await guardarPendientes([
    { clave: 'de-ana', usuario_id: 'u-ana', animal_id: 'a1', nota: 'Nota de Ana', fecha: '2026-12-29', fotos: [], motivo_sin_foto: 'Sin foto', estado: 'pendiente', error: '' },
    { clave: 'de-luis', usuario_id: 'u-luis', animal_id: 'a1', nota: 'Nota de Luis', fecha: '2026-12-29', fotos: [], motivo_sin_foto: 'Sin foto', estado: 'pendiente', error: '' },
  ])
  render(<SinConexion animales={POR_ID} usuarioId="u-ana" />)
  expect(await screen.findByText('Nota de Ana')).toBeTruthy()
  expect(screen.queryByText('Nota de Luis')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: /Subir todo/ }))
  await waitFor(() => expect(screen.getByText(/Qué falta por subir \(0\)/)).toBeTruthy())
  expect(fetch.mock.calls.filter(([r]) => r === '/api/bitacoras')).toHaveLength(1)
  const restantes = await pendientes()
  expect(restantes.map((p) => p.clave)).toEqual(['de-luis'])
})

test('un registro trabado al cerrar la app se vuelve a intentar', async () => {
  await guardarPendientes([
    { clave: 'a-medias', usuario_id: 'u-ana', animal_id: 'a1', nota: 'Quedó a medias', fecha: '2026-12-29', fotos: [], motivo_sin_foto: 'Sin foto', estado: 'subiendo', error: '' },
  ])
  render(<SinConexion animales={POR_ID} usuarioId="u-ana" />)
  fireEvent.click(await screen.findByRole('button', { name: /Subir ahora/ }))
  await waitFor(() => expect(screen.getByText(/Qué falta por subir \(0\)/)).toBeTruthy())
  expect(await pendientes()).toEqual([])
})

test('el inventario muestra los animales descargados cuando no hay conexión', async () => {
  await guardarAnimales([MORA])
  fetch.mockImplementation(async (ruta) => ruta === '/api/animales' ? Promise.reject(new Error('sin red')) : respuesta([]))
  render(<Inventario finca="La Norte" />)
  expect(await screen.findByText('Mora')).toBeTruthy()
})

test('no acepta una foto que el servidor va a rechazar por su tamaño', async () => {
  render(<SinConexion animales={POR_ID} usuarioId="u-ana" />)
  const pesada = new File([new Uint8Array(8 * 1024 * 1024 + 1)], 'grande.jpg', { type: 'image/jpeg' })
  fireEvent.change(screen.getByLabelText(/Fotos/), { target: { files: [pesada] } })
  expect(await screen.findByText(/menos de 8 MB/)).toBeTruthy()
  expect(screen.queryByText(/foto guardada en el teléfono/)).toBeNull()
})

test('no acepta una foto en un formato que el servidor va a rechazar', async () => {
  render(<SinConexion animales={POR_ID} usuarioId="u-ana" />)
  fireEvent.change(screen.getByLabelText(/Fotos/), { target: { files: [new File(['x'], 'IMG_1.heic', { type: 'image/heic' })] } })
  expect(await screen.findByText(/Solo se aceptan fotos JPG, PNG o WebP/)).toBeTruthy()
  expect(screen.queryByText(/foto guardada en el teléfono/)).toBeNull()
})

test('al guardar, el menú cuenta la nueva bitácora sin recargar', async () => {
  render(<><Navegacion ruta="/sin-conexion" sesion={{ usuario_id: 'u-ana', nombre: 'Ana' }} /><SinConexion animales={POR_ID} usuarioId="u-ana" /></>)
  fireEvent.change(screen.getByLabelText('Animal'), { target: { value: 'a1' } })
  fireEvent.change(screen.getByLabelText('Qué pasó'), { target: { value: 'Cojea' } })
  fireEvent.click(screen.getByRole('button', { name: /Guardar en el teléfono/ }))
  expect(await screen.findByRole('link', { name: /Por subir\s*1/ })).toBeTruthy()
})

test('si el teléfono no puede guardar, avisa y conserva lo escrito', async () => {
  vi.stubGlobal('indexedDB', { open: () => { throw new Error('sin espacio') } })
  render(<SinConexion animales={POR_ID} usuarioId="u-ana" />)
  fireEvent.change(screen.getByLabelText('Animal'), { target: { value: 'a1' } })
  fireEvent.change(screen.getByLabelText('Qué pasó'), { target: { value: 'Cojea' } })
  fireEvent.click(screen.getByRole('button', { name: /Guardar en el teléfono/ }))
  expect(await screen.findByText(/No se guardó/)).toBeTruthy()
  expect(screen.getByLabelText('Qué pasó').value).toBe('Cojea')
})
