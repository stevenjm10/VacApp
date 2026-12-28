// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'
import { ir } from '../rutas.jsx'

const luna = (id, arete, datos) => ({ id, arete, nombre: 'Luna', especie: 'bovino', raza: null, sexo: 'hembra', lote: null, cantidad: null, nacimiento: null, ultimo_peso_real_kg: null, ...datos })
const FICHAS = {
  uno: {
    animal: luna('uno', '031', { nacimiento: '2024-02-10' }),
    tratamientos: [
      { id: 't1', tipo: 'vacuna', producto: 'Aftosa', dosis: '5 ml', fecha_inicio: '2024-09-01', fecha: '2024-09-01T12:00:00Z' },
      { id: 't2', tipo: 'vitamina', producto: 'ADE', dosis: '2 ml', fecha_inicio: '2025-09-01', fecha: '2025-09-01T12:00:00Z' },
    ],
  },
  dos: { animal: luna('dos', '058'), tratamientos: [] },
  lote: { animal: luna('lote', null, { nombre: null, sexo: null, lote: 'Lote Alto', cantidad: 18, especie: 'avicola' }), tratamientos: [] },
}
const NOVEDADES = { uno: [{ id: 'n1', nota: 'Pesaje', fecha: '2025-10-01T12:00:00Z', peso_real_kg: 310, alimentacion: 'Pasto', registrada_por: 'Beto', fotos: ['f1', 'f2'] }], dos: [], lote: [] }
const ANALISIS = {}
let fallos
let recordatorios

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('token', 'token')
  localStorage.setItem('sesion', JSON.stringify({ nombre: 'Ana', finca_nombre: 'La Norte' }))
  fallos = {}
  recordatorios = []
  window.scrollTo = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (ruta) => {
    const url = new URL(ruta, 'http://prueba')
    const fallo = Object.entries(fallos).find(([parte]) => ruta.includes(parte))?.[1]
    if (fallo) return new Response(JSON.stringify({ mensaje: 'Falló' }), { status: fallo })
    if (ruta.endsWith('/qr') || ruta.includes('/archivos/')) return new Response('png')
    const id = url.searchParams.get('animal_id') ?? url.pathname.split('/').pop()
    const datos = ruta.includes('recordatorios') ? recordatorios : ruta.includes('analisis') ? ANALISIS[id] ?? [] : ruta.includes('bitacoras') ? NOVEDADES[id] : FICHAS[id]
    return new Response(JSON.stringify(datos ?? { mensaje: 'Animal no encontrado' }), { status: datos ? 200 : 404 })
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

const abrir = (id) => {
  window.history.replaceState(null, '', `/animales/${id}`)
  render(<App />)
}
const entradas = () => [...document.querySelectorAll('.entrada h3')].map((titulo) => titulo.textContent)

test('muestra peso, alimentación, vacunas y vitaminas con el historial desde el nacimiento', async () => {
  abrir('uno')
  expect(await screen.findByText('Aftosa')).toBeTruthy()
  expect(entradas()).toEqual(['Pesaje', 'ADE', 'Aftosa', 'Nacimiento de Luna'])
  expect(screen.getByLabelText('Resumen').textContent).toMatch(/Hembra · \d+ años?Vacunas1Vitaminas1Tratamientos0Peso310 kg · 1 octAlimentaciónPastoÚltimo registro1 oct/)
  expect(screen.getByLabelText('Resumen').compareDocumentPosition(screen.getByText('Dictar novedad'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
})

test('dos animales con el mismo nombre no mezclan sus datos', async () => {
  abrir('uno')
  await screen.findByText('Aftosa')
  ir('/animales/dos')
  expect(await screen.findByText('058')).toBeTruthy()
  expect(screen.queryByText('031')).toBeNull()
  expect(entradas()).toEqual([])
  expect(screen.getByText('Aún no hay registros')).toBeTruthy()
})

test('el historial se filtra por tipo', async () => {
  abrir('uno')
  fireEvent.change(await screen.findByLabelText('Filtrar historial'), { target: { value: 'vacuna' } })
  expect(entradas()).toEqual(['Aftosa'])
  expect(screen.getByText('Historial · 1')).toBeTruthy()
})

test('un lote muestra su cantidad y su propio historial', async () => {
  abrir('lote')
  expect(await screen.findByText('18 aves')).toBeTruthy()
  const dictar = screen.getByText('Dictar para el lote')
  const resumen = screen.getByLabelText('Resumen')
  expect(dictar.compareDocumentPosition(resumen)).toBe(Node.DOCUMENT_POSITION_FOLLOWING) // sin registros, primero dictar
  expect(resumen.textContent).toContain('PesoSin registrarAlimentaciónSin registrar')
})

test('muestra solo el próximo control de este animal', async () => {
  const control = (animal_id, descripcion, completado = false) => ({ animal_id, descripcion, completado, vence: '2000-01-01' })
  recordatorios = [control('dos', 'De la otra Luna'), control('uno', 'Ya hecho', true), control('uno', 'Refuerzo')]
  abrir('uno')
  expect((await screen.findByText('Refuerzo')).closest('a').textContent).toContain('Venció hace')
  expect(screen.queryByText('De la otra Luna')).toBeNull()
  expect(screen.queryByText('Ya hecho')).toBeNull()
})

test('un animal que no existe o es de otra finca da el mismo aviso', async () => {
  abrir('ajeno')
  expect((await screen.findByRole('alert')).textContent).toContain('Puede que no exista o que no sea de tu finca')
  fireEvent.click(screen.getByText('Ver mis animales'))
  expect(window.location.pathname).toBe('/animales')
})

test('si falla una parte no muestra un historial incompleto y deja reintentar', async () => {
  fallos = { bitacoras: 500 }
  abrir('uno')
  expect(await screen.findByText('No pudimos cargar la ficha')).toBeTruthy()
  fallos = { recordatorios: 500 }
  fireEvent.click(screen.getByText('Intentar otra vez'))
  expect(await screen.findByText('Aftosa')).toBeTruthy()
  expect(await screen.findByText('No pudimos cargar el próximo control.')).toBeTruthy()
})

test('cada novedad dice quién la anotó y sus fotos se piden al tocar', async () => {
  URL.createObjectURL = () => 'blob:foto'
  URL.revokeObjectURL = () => {}
  abrir('uno')
  expect(await screen.findByText('310 kg · Alimentación: Pasto · Anotó Beto')).toBeTruthy()
  expect(fetch).not.toHaveBeenCalledWith('/api/archivos/f1', expect.anything())
  fireEvent.click(screen.getByText('Ver 2 fotos'))
  expect(await screen.findAllByAltText(/Foto \d de Pesaje/)).toHaveLength(2)
})

test('el código QR se pide solo al abrirlo', async () => {
  URL.createObjectURL = () => 'blob:qr'
  URL.revokeObjectURL = () => {}
  abrir('uno')
  const boton = await screen.findByText('Ver QR')
  expect(fetch).not.toHaveBeenCalledWith('/api/animales/uno/qr', expect.anything())
  fireEvent.click(boton)
  expect(await screen.findByAltText('Código QR de 031 · Luna')).toBeTruthy()
})

test('volver regresa al inventario si se llegó por un enlace directo', async () => {
  abrir('uno')
  await screen.findByText('Aftosa')
  fireEvent.click(screen.getByText('Volver'))
  expect(window.location.pathname).toBe('/animales')
})

test('ofrece analizar y muestra los análisis en el historial', async () => {
  ANALISIS.dos = [{ id: 'z1', nivel: 'REVISAR', motivo: 'Uno de los dos modelos ve algo.', fotos: ['f1'], analizado_por: 'Beto', creado_en: '2026-12-20T15:00:00Z' }]
  abrir('dos')
  expect(await screen.findByText('Conviene revisar')).toBeTruthy()
  expect(screen.getByText(/Uno de los dos modelos ve algo\. Lo pidió Beto/)).toBeTruthy()
  expect(screen.getByText('Analizar', { selector: '.ficha-datos a' }).getAttribute('href')).toBe('/animales/dos/analizar')
  delete ANALISIS.dos
})
