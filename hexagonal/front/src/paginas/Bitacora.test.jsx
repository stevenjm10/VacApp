// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Bitacora, { aCsv } from './Bitacora.jsx'
import Navegacion from '../componentes/organismos/Navegacion.jsx'
import { hoy } from '../api.js'

const novedad = (id, fecha, nota, animal_id = 'a1') => ({ id, animal_id, nota, fecha, peso_real_kg: null, alimentacion: null, registrada_por: 'Ana', fotos: [] })
const vacuna = (id, fecha_inicio, producto) => ({ id, animal_id: 'a2', tipo: 'vacuna', producto, dosis: '2 ml', fecha_inicio, fecha: `${fecha_inicio}T15:00:00Z`, fotos: [] })
let reporte
let analisis
let fallo

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 15, 12), toFake: ['Date'] }) // en otro año, las fechas llevan el año
  fallo = false
  analisis = []
  reporte = {
    bitacoras: [novedad('n1', '2026-12-10T15:00:00Z', 'Cojea'), novedad('n2', '2026-12-12T12:00:00Z', 'Se arregló la cerca', null)],
    tratamientos: [vacuna('t1', '2026-12-10', 'Aftosa'), vacuna('t0', '2026-11-01', 'Empezó antes')],
    tareas: [],
  }
  window.history.replaceState(null, '', '/bitacora?desde=2026-12-01&hasta=2026-12-15')
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
  vi.stubGlobal('fetch', vi.fn(async (ruta) => {
    if (ruta === '/api/animales') return new Response(JSON.stringify([{ id: 'a1', nombre: 'Mora', arete: '027', especie: 'bovino' }, { id: 'a2', nombre: 'Luna', arete: '031', especie: 'bovino' }]))
    if (ruta.startsWith('/api/analisis/bitacora')) return new Response(JSON.stringify(analisis))
    return fallo ? new Response('{"mensaje":"Sin servicio"}', { status: 500 }) : new Response(JSON.stringify(reporte))
  }))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

const filas = () => [...document.querySelectorAll('.bitacora-fila')].map((fila) => fila.textContent)
const elegir = (etiqueta, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } })

test('muestra los registros por fecha, de lo más reciente a lo más antiguo', async () => {
  render(<Bitacora />)
  await screen.findByText('3 registros')
  await screen.findAllByText('Mora')
  expect([...document.querySelectorAll('.bitacora-dia h2')].map((h) => h.textContent)).toEqual(['Sábado 12 de diciembre', 'Jueves 10 de diciembre'])
  expect(filas()[0]).toContain('Toda la finca')
  expect(filas().join()).not.toContain('Empezó antes')
})

test('filtra por animal y por tipo, y el filtro queda en la dirección', async () => {
  render(<Bitacora />)
  await screen.findByText('Mora · 027')
  await screen.findByText('3 registros')
  elegir('Animal', 'a1')
  expect(filas()).toHaveLength(1)
  expect(window.location.search).toContain('animal=a1')
  elegir('Tipo', 'vacuna')
  expect(screen.getByText('Prueba con otro animal u otro tipo.')).toBeTruthy()
  elegir('Animal', '')
  expect(filas()[0]).toContain('Aftosa')
})

test('cada registro abre su detalle y lleva a la ficha del animal', async () => {
  render(<Bitacora />)
  fireEvent.click(await screen.findByText('Aftosa'))
  expect(screen.getByRole('dialog').textContent).toContain('2 ml')
  expect(screen.getByText('Ver su ficha').getAttribute('href')).toBe('/animales/a2')
  fireEvent.click(screen.getByText('Cerrar'))
  fireEvent.click(screen.getByText('Se arregló la cerca'))
  expect(screen.queryByText('Ver su ficha')).toBeNull()
})

test('lo que se notó en un animal sale con los demás registros y se puede filtrar', async () => {
  analisis = [{ id: 'z1', animal_id: 'a1', nivel: 'VETERINARIO', motivo: 'Se notó que no come.', fotos: [], analizado_por: 'Beto', creado_en: '2026-12-11T15:00:00Z' }]
  render(<Bitacora />)
  await screen.findByText('4 registros')
  await screen.findAllByText('Mora')
  elegir('Tipo', 'analisis')
  expect(filas()).toHaveLength(1)
  expect(filas()[0]).toContain('Mora')
  fireEvent.click(screen.getByText('Llama al veterinario'))
  expect(screen.getByRole('dialog').textContent).toContain('Se notó que no come. Lo pidió Beto.')
})

test('lo anotado de noche sale en su día aunque en UTC ya sea el siguiente', async () => {
  vi.stubEnv('TZ', 'America/Guayaquil')
  reporte = { tareas: [], tratamientos: [], bitacoras: [novedad('n3', '2026-12-16T02:30:00Z', 'Parió anoche'), novedad('n4', '2026-12-16T14:00:00Z', 'Del día siguiente')] }
  render(<Bitacora />)
  await screen.findByText('Parió anoche')
  expect(screen.queryByText('Del día siguiente')).toBeNull()
  expect(fetch.mock.calls.find(([ruta]) => ruta.includes('reportes'))[0]).toContain('hasta=2026-12-16')
})

test('avisa si falla o si las fechas están al revés', async () => {
  fallo = true
  render(<Bitacora />)
  expect((await screen.findByRole('alert')).textContent).toContain('Sin servicio')
  elegir('Desde', '2026-12-20')
  expect(screen.getByText('Revisa las fechas')).toBeTruthy()
})

test('está en el menú y abre los últimos 30 días', async () => {
  window.history.replaceState(null, '', '/bitacora')
  render(<><Bitacora /><Navegacion ruta="/bitacora" sesion={{ nombre: 'Ana', finca_nombre: 'La Norte' }} /></>)
  expect(screen.getByRole('link', { name: 'Bitácora' }).getAttribute('aria-current')).toBe('page')
  expect(screen.getByLabelText('Hasta').value).toBe(hoy())
  await screen.findByText(/registro/, { selector: '[role=status], h2' })
})

test('incluye las tareas cumplidas y descarga lo que se ve', async () => {
  reporte.tareas = [{ id: 'r1', animal_id: 'a1', tipo: 'VACUNA', descripcion: 'Vacunar contra la rabia', completado: '2026-12-11T15:00:00Z' }]
  let archivo
  URL.createObjectURL = (blob) => { archivo = blob; return 'blob:reporte' }
  const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () { this.dataset.nombre = this.download })
  render(<Bitacora />)
  await screen.findByText('Mora · 027')
  await screen.findByText('4 registros')
  elegir('Tipo', 'tarea')
  fireEvent.click(screen.getByText('Descargar reporte'))
  expect(clic.mock.contexts[0].dataset.nombre).toBe('vacapp-reporte-2026-12-01-a-2026-12-15.csv')
  const lineas = new TextDecoder().decode(await archivo.arrayBuffer()).split('\r\n')
  expect(lineas).toContain('"2026-12-11";"Mora";"027";"Tarea cumplida";"Vacunar contra la rabia";""')
  expect(lineas).toHaveLength(3) // encabezado, la tarea y el salto final
  clic.mockRestore()
})

test('un texto dictado no se convierte en fórmula ni rompe las columnas', () => {
  expect(aCsv([['=1+1', 'dijo "ya"; y siguió', null]])).toBe('\uFEFF"\'=1+1";"dijo ""ya""; y siguió";""\r\n')
})
