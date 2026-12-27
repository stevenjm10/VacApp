// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'
import { hoy } from '../api.js'

const uno = (id, especie, datos) => ({ id, especie, arete: null, lote: null, cantidad: null, nombre: null, raza: null, ...datos })
const FINCA = [
  uno('1', 'bovino', { arete: '027', nombre: 'Mora', raza: 'Holstein' }),
  uno('2', 'bovino', { arete: '031', nombre: 'Luna' }),
  uno('3', 'ovino', { arete: '058', nombre: 'Luna' }),
  uno('4', 'porcino', { arete: 'EC-170045821', nombre: 'Lucía' }),
  uno('5', 'avicola', { lote: 'Lote Alto', cantidad: 18 }),
]
let respuestas

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('token', 'token')
  localStorage.setItem('sesion', JSON.stringify({ nombre: 'Ana Toapanta', finca_nombre: 'La Norte' }))
  window.history.replaceState(null, '', '/animales')
  respuestas = { '/api/animales': FINCA, '/api/recordatorios': [] }
  vi.stubGlobal('fetch', vi.fn(async (ruta) => {
    const datos = respuestas[ruta] ?? {}
    if (datos instanceof Error) throw datos
    return new Response(JSON.stringify(datos), { status: datos.mensaje ? 500 : 200 })
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

const filas = () => screen.queryAllByRole('listitem').filter((fila) => fila.className === 'fila-animal')
const nombres = () => filas().map((fila) => within(fila).getByText((_, nodo) => nodo.tagName === 'STRONG').textContent)
const filtrar = (nombre) => fireEvent.click(screen.getByRole('button', { name: nombre }))
const buscar = (value) => fireEvent.change(screen.getByLabelText('Buscar por arete o nombre'), { target: { value } })

test('muestra los animales con arete y ofrece las cuatro especies', async () => {
  render(<App />)
  expect(await screen.findByText('Animales · 4')).toBeTruthy()
  expect(nombres()).toEqual(['Mora', 'Luna', 'Luna', 'Lucía'])
  for (const especie of ['Todos', 'Bovinos', 'Ovinos', 'Porcinos', 'Aves']) {
    expect(screen.getByRole('button', { name: especie }).textContent).toBe(especie) // texto a la vista (RNF-09)
  }
})

test('al tocar una especie salen solo los suyos, también sus lotes', async () => {
  render(<App />)
  await screen.findByText('Mora')
  filtrar('Bovinos')
  expect(screen.getByText('Bovinos · 2')).toBeTruthy()
  expect(nombres()).toEqual(['Mora', 'Luna'])
  expect(screen.getByRole('button', { name: 'Bovinos' }).getAttribute('aria-pressed')).toBe('true')
  filtrar('Aves')
  expect(screen.getByText('Aves · 1 lote')).toBeTruthy()
  expect(filas()[0].textContent).toContain('18 aves')
})

test('la especie se combina con la búsqueda por nombre o arete', async () => {
  render(<App />)
  await screen.findByText('Mora')
  buscar('luna')
  expect(nombres()).toEqual(['Luna', 'Luna'])
  filtrar('Ovinos')
  expect(filas()).toHaveLength(1)
  expect(filas()[0].textContent).toContain('058')
  filtrar('Todos')
  buscar('031')
  expect(nombres()).toEqual(['Luna'])
  buscar('lucia') // sin tilde también
  expect(nombres()).toEqual(['Lucía'])
})

test('sin resultados explica por qué y deja quitar los filtros', async () => {
  render(<App />)
  await screen.findByText('Mora')
  filtrar('Ovinos')
  buscar('Lucero')
  expect(screen.getByText('No encontramos a Lucero')).toBeTruthy()
  expect(screen.getByText(/Solo se buscó entre ovinos/)).toBeTruthy()
  fireEvent.click(screen.getByText('Quitar filtros'))
  expect(filas()).toHaveLength(4)
  expect(window.location.search).toBe('')
})

test('los lotes tienen su pestaña con la cantidad de animales', async () => {
  render(<App />)
  await screen.findByText('Mora')
  filtrar('Lotes')
  expect(screen.getByText('Lotes · 1')).toBeTruthy()
  expect(nombres()).toEqual(['Lote Alto'])
  expect(screen.queryByLabelText('Buscar por arete o nombre')).toBeNull()
})

test('los filtros siguen puestos al volver a la dirección', async () => {
  window.history.replaceState(null, '', '/animales?especie=ovino&buscar=lu')
  render(<App />)
  expect(await screen.findByText('Ovinos · 1')).toBeTruthy()
})

test('una finca sin animales invita a registrar el primero', async () => {
  respuestas['/api/animales'] = []
  render(<App />)
  expect(await screen.findByText('Registra tu primer animal')).toBeTruthy()
  fireEvent.click(screen.getByText('Registrar animal o lote'))
  expect(window.location.pathname).toBe('/animales/registrar')
  expect(screen.getByText('Registrar animal')).toBeTruthy()
})

test('si no carga lo dice y se puede reintentar', async () => {
  respuestas['/api/animales'] = new Error('sin red')
  render(<App />)
  expect(screen.getByText('Cargando tus animales…')).toBeTruthy()
  expect((await screen.findByRole('alert')).textContent).toContain('No hay conexión')
  respuestas['/api/animales'] = FINCA
  fireEvent.click(screen.getByText('Intentar otra vez'))
  expect(await screen.findByText('Mora')).toBeTruthy()
})

test('avisa del control vencido más cercano y no de los completados', async () => {
  const recordatorio = (animal_id, vence, completado = false) => ({ animal_id, vence, completado })
  respuestas['/api/recordatorios'] = [
    recordatorio('1', '2000-01-01'), recordatorio('1', '2999-01-01'), recordatorio('2', hoy()), recordatorio('3', '2000-01-01', true),
  ]
  render(<App />)
  await screen.findByText('Vencido')
  const [mora, luna, otraLuna] = filas().map((fila) => fila.textContent)
  expect(mora).toContain('Vencido')
  expect(luna).toContain('Hoy')
  expect(otraLuna).toContain('Sin programar')
})

test('si fallan los recordatorios el inventario se ve igual', async () => {
  respuestas['/api/recordatorios'] = { mensaje: 'Sin servicio' }
  render(<App />)
  expect(await screen.findByText('Mora')).toBeTruthy()
  expect(screen.getAllByText('No disponible')).toHaveLength(4)
})

test('sin sesión primero pide entrar', () => {
  localStorage.clear()
  render(<App />)
  expect(screen.getByText('Entrar')).toBeTruthy()
  expect(fetch).not.toHaveBeenCalledWith('/api/animales', expect.anything())
})
