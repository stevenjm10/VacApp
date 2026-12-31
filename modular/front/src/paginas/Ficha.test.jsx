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
  vi.stubGlobal('fetch', vi.fn(async (ruta, opciones) => {
    const url = new URL(ruta, 'http://prueba')
    const fallo = Object.entries(fallos).find(([parte]) => ruta.includes(parte))?.[1]
    if (fallo) return new Response(JSON.stringify({ mensaje: 'Falló' }), { status: fallo })
    if (opciones?.method === 'PATCH') return new Response('{}')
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

const enviado = () => {
  const [ruta, { body }] = fetch.mock.calls.find(([, opciones]) => opciones?.method === 'PATCH')
  return [ruta, JSON.parse(body)]
}

test('edita el animal y solo envía lo que cambió', async () => {
  abrir('uno')
  fireEvent.click(await screen.findByText('Editar'))
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Lunita' } })
  fireEvent.change(screen.getByLabelText('Fecha de nacimiento'), { target: { value: '' } })
  fireEvent.click(screen.getByText('Guardar cambios'))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(enviado()).toEqual(['/api/animales/uno', { nombre: 'Lunita', nacimiento: null, visto: { nombre: 'Luna', nacimiento: '2024-02-10' } }])
})

test('corrige una novedad y una aplicación desde el historial', async () => {
  abrir('uno')
  fireEvent.click(await screen.findByLabelText('Corregir Pesaje'))
  expect(screen.getByLabelText('Fecha').value).toBe('2025-10-01')
  fireEvent.change(screen.getByLabelText('Peso (kg)'), { target: { value: '301' } })
  fireEvent.click(screen.getByText('Guardar cambios'))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(enviado()).toEqual(['/api/bitacoras/n1', { peso_real_kg: '301', visto: { peso_real_kg: 310 } }])

  fetch.mockClear()
  fireEvent.click(screen.getByLabelText('Corregir Aftosa'))
  fireEvent.change(screen.getByLabelText('Repetir cada'), { target: { value: '6' } })
  fireEvent.click(screen.getByText('Guardar cambios'))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(enviado()).toEqual(['/api/tratamientos/t1', { frecuencia_cantidad: '6', frecuencia_unidad: 'dias', visto: { frecuencia_cantidad: null, frecuencia_unidad: null } }])
})

test('si no se guarda la corrección lo dice y conserva lo escrito', async () => {
  abrir('uno')
  fireEvent.click(await screen.findByText('Editar'))
  fireEvent.change(screen.getByLabelText('Arete'), { target: { value: '058' } })
  fallos = { '/api/animales/uno': 409 }
  fireEvent.click(screen.getByText('Guardar cambios'))
  expect((await screen.findByRole('alert')).textContent).toContain('Falló')
  expect(screen.getByLabelText('Arete').value).toBe('058')
})

test('de un lote se edita su nombre y su cantidad', async () => {
  abrir('lote')
  fireEvent.click(await screen.findByText('Editar'))
  expect(screen.getByLabelText('Nombre del lote').value).toBe('Lote Alto')
  expect(screen.getByLabelText('Animales sin arete').value).toBe('18')
  expect(screen.queryByLabelText('Arete')).toBeNull()
})

test('si otra persona cambió lo mismo muestra qué dice ahora y deja decidir', async () => {
  const original = FICHAS.uno.animal
  abrir('uno')
  fireEvent.click(await screen.findByText('Editar'))
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Lunita' } })
  FICHAS.uno.animal = { ...original, nombre: 'Lunera', raza: 'Holstein' } // Beto guardó primero
  const responder = fetch.getMockImplementation()
  fetch.mockImplementation(async (ruta, opciones) => (opciones?.method === 'PATCH'
    ? new Response(JSON.stringify({ mensaje: 'Beto cambió esto mientras lo corregías.' }), { status: 412 })
    : responder(ruta, opciones)))
  fireEvent.click(screen.getByText('Guardar cambios'))
  const aviso = await screen.findByText(/ahora dice/)
  expect(aviso.textContent).toBe('Beto cambió esto mientras lo corregías. Nombre: ahora dice «Lunera». Si guardas otra vez, queda lo tuyo.')
  expect(screen.getByLabelText('Nombre').value).toBe('Lunita') // lo escrito se queda
  expect(screen.getByLabelText('Raza').value).toBe('Holstein') // lo que no tocó se pone al día

  fetch.mockClear()
  fetch.mockImplementation(responder)
  fireEvent.click(screen.getByText('Guardar cambios'))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(enviado()).toEqual(['/api/animales/uno', { nombre: 'Lunita', visto: { nombre: 'Lunera' } }])
  FICHAS.uno.animal = original
})

test('si no puede releer lo que cambió la otra persona, lo dice y no pisa nada', async () => {
  abrir('uno')
  fireEvent.click(await screen.findByText('Editar'))
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Lunita' } })
  fallos = { '/api/animales/uno': 412, '/ficha/': 503 }
  fireEvent.click(screen.getByText('Guardar cambios'))
  expect((await screen.findByRole('alert')).textContent).toContain('Falló')
  await vi.waitFor(() => expect(screen.getByText('Guardar cambios').disabled).toBe(false))
  expect(screen.getByLabelText('Nombre').value).toBe('Lunita')
  fetch.mockClear()
  fireEvent.click(screen.getByText('Guardar cambios'))
  expect(enviado()[1].visto).toEqual({ nombre: 'Luna' }) // sigue diciendo lo que vio: la API lo rechaza otra vez
})
