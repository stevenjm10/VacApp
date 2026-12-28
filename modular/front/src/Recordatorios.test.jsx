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

const completar = async (tipo) => {
  lista = [{ ...uno('2', 'Lola', hoy()), tipo }]
  window.history.replaceState(null, '', '/recordatorios?ver=2')
  render(<Pantalla />)
  fireEvent.click(await screen.findByText('Marcar como completada'))
  await screen.findByText('Recordatorio completado')
}
const escribir = (etiqueta, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } })

test('al completar una vacuna registra lo aplicado sin duplicarlo', async () => {
  await completar('VACUNA')
  fireEvent.click(screen.getByText('Registrar lo aplicado'))
  escribir('Producto', 'Rabia')
  escribir('Dosis', '2 ml')
  const bien = fetch.getMockImplementation()
  fetch.mockImplementation(async (ruta, opciones) => (ruta === '/api/tratamientos' ? respuesta(JSON.parse(opciones.body)) : bien(ruta, opciones)))
  fireEvent.click(screen.getByText('Guardar en la ficha'))
  expect(await screen.findByText('Lo aplicado ya está en la ficha de Lola.')).toBeTruthy()
  const [, { body }] = fetch.mock.calls.find(([ruta]) => ruta === '/api/tratamientos')
  expect(JSON.parse(body)).toMatchObject({
    animal_id: 'a2', clave_idempotencia: '2', tipo: 'vacuna', producto: 'Rabia', dosis: '2 ml', fecha_inicio: hoy(), motivo_sin_foto: 'Foto pendiente',
  })
  expect(screen.queryByText('Registrar lo aplicado')).toBeNull()
})

test('si ya estaba registrado avisa en vez de perder lo escrito', async () => {
  await completar('DESPARASITANTE')
  fireEvent.click(screen.getByText('Registrar lo aplicado'))
  expect(screen.getByLabelText('Tipo').value).toBe('desparasitante')
  escribir('Producto', 'Ivermectina')
  escribir('Dosis', '5 ml')
  fetch.mockImplementation(async () => respuesta({ producto: 'Albendazol', dosis: '3 ml' }))
  fireEvent.click(screen.getByText('Guardar en la ficha'))
  expect((await screen.findByRole('alert')).textContent).toContain('Ya se había registrado Albendazol, 3 ml')
  expect(screen.getByLabelText('Producto').value).toBe('Ivermectina')
})

test('se completa sin registrar nada, y otro tipo de aviso no lo ofrece', async () => {
  await completar('REFUERZO')
  expect(screen.getByText('Registrar lo aplicado')).toBeTruthy()
  expect(fetch.mock.calls.some(([ruta]) => ruta === '/api/tratamientos')).toBe(false)
  cleanup()
  await completar('OTRO')
  expect(screen.queryByText('Registrar lo aplicado')).toBeNull()
})
