// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import RegistroAnimal from './RegistroAnimal.jsx'

const respuesta = (datos, status = 200) => ({ ok: status < 400, status, json: async () => datos })
const escribir = (etiqueta, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } })
const guardar = () => fireEvent.click(screen.getByText('Guardar animal'))

beforeEach(() => {
  window.history.replaceState(null, '', '/animales/registrar')
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
  vi.stubGlobal('fetch', vi.fn(async () => respuesta({ id: 'a9' })))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('registra un animal con sus datos y abre su ficha', async () => {
  render(<RegistroAnimal finca="La Loma" />)
  fireEvent.click(screen.getByLabelText('Ovino'))
  escribir('Arete', '052')
  escribir('Nombre (opcional)', 'Estrella')
  escribir('Peso en kilos (opcional)', '48.5')
  fireEvent.click(screen.getByText('Agregar más datos'))
  escribir(/Raza/, 'Dorper')
  escribir(/Sexo/, 'hembra')
  escribir(/Fecha de nacimiento/, '2026-01-10')
  guardar()
  await vi.waitFor(() => expect(window.location.pathname).toBe('/animales/a9'))
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    especie: 'ovino', arete: '052', nombre: 'Estrella', peso_real_kg: '48.5', raza: 'Dorper', sexo: 'hembra', nacimiento: '2026-01-10',
  })
})

test('si el arete ya existe dice de quién es y abre su ficha', async () => {
  fetch.mockImplementation(async (_, { method }) =>
    method === 'POST' ? respuesta({ mensaje: "Ya existe un animal con arete ' ec-1'" }, 409) : respuesta([{ id: 'a1', arete: 'EC-1', nombre: 'Mora' }]))
  render(<RegistroAnimal />)
  escribir('Arete', ' ec-1')
  guardar()
  const ficha = await screen.findByText('Abrir ficha de Mora (EC-1)')
  expect(ficha.getAttribute('href')).toBe('/animales/a1')
  expect(screen.getByRole('alert').textContent).toContain('ya pertenece a Mora')
  escribir('Arete', 'EC-2')
  expect(screen.queryByRole('alert')).toBeNull()
})

test('si falla muestra el motivo y conserva lo escrito', async () => {
  fetch.mockResolvedValue(respuesta({ mensaje: 'Sin servicio' }, 500))
  render(<RegistroAnimal />)
  escribir('Arete', '052')
  guardar()
  expect((await screen.findByRole('alert')).textContent).toContain('Sin servicio')
  expect(screen.getByLabelText('Arete').value).toBe('052')
})

test('un animal analizado antes de comprarlo conserva sus análisis, aunque haya que reintentar', async () => {
  window.history.replaceState(null, '', '/animales/registrar?analizado=Toro')
  let falla = true
  fetch.mockImplementation(async (ruta) => (ruta.includes('compras') && falla ? respuesta({ mensaje: 'Sin servicio' }, 500) : respuesta({ id: 'a9' })))
  render(<RegistroAnimal />)
  expect(screen.getByLabelText('Nombre (opcional)').value).toBe('Toro')
  escribir('Arete', '052')
  guardar()
  expect((await screen.findByRole('alert')).textContent).toContain('El animal se guardó')
  falla = false
  guardar()
  await vi.waitFor(() => expect(window.location.pathname).toBe('/animales/a9'))
  const rutas = fetch.mock.calls.map(([ruta]) => ruta)
  expect(rutas).toEqual(['/api/animales', '/api/analisis/compras', '/api/analisis/compras'])
  expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({ nombre: 'Toro', animal_id: 'a9' })
})
