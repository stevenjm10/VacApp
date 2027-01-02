// @vitest-environment jsdom
import { IDBFactory } from 'fake-indexeddb'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'
import { hoy } from '../api.js'
import { guardarAnimales, pendientes } from '../offline.js'
import { ir } from '../rutas.jsx'

const mora = { id: 'a1', nombre: 'Mora', arete: '027', lote: null, especie: 'bovino' }
const luna = { id: 'a2', nombre: 'Luna', arete: '031', lote: null, especie: 'bovino' }
const base = { mencion: '', animal_id: 'a1', candidatos: [mora, luna], fecha: hoy(), producto: null, dosis: null, peso_real_kg: null, alimentacion: null }
const pesaje = { ...base, tipo: null, nota: 'Pesa 450 kilos y come pasto', peso_real_kg: 450, alimentacion: 'pasto' }
const vacuna = { ...base, tipo: 'vacuna', producto: 'Aftosa', dosis: '2 ml', nota: 'La vacuné' }
const aviso = { mencion: 'Mora', animal_id: 'a1', candidatos: [mora], tipo: 'VACUNA', descripcion: 'Refuerzo', vence: '2999-01-01', repetir_cantidad: 15, repetir_unidad: 'dias' }

let llamadas, respuestas, detenidas
const micro = vi.fn()

class Grabadora {
  mimeType = 'audio/webm'
  start() {}
  pause() {}
  resume() {}
  stop() {
    this.ondataavailable({ data: 'audio' })
    this.onstop?.()
  }
}

beforeEach(() => {
  llamadas = []
  detenidas = vi.fn()
  respuestas = {
    transcribir: { texto: 'un dictado' }, archivos: { id: 'audio1' }, interpretar: { novedades: [pesaje], recordatorios: [] },
    dictados: { dictado: { id: 'd1' } }, ficha: { animal: mora, tratamientos: [] }, bitacoras: [], analisis: [], recordatorios: [], tratamientos: {},
  }
  micro.mockResolvedValue({ getTracks: () => [{ stop: detenidas }] })
  vi.stubGlobal('MediaRecorder', Grabadora)
  URL.createObjectURL = () => 'blob:foto'
  URL.revokeObjectURL = () => {}
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: micro }, configurable: true })
  vi.stubGlobal('localStorage', { getItem: (clave) => (clave === 'sesion' ? '{"nombre":"Ana","finca_nombre":"La Norte"}' : 'token') })
  vi.stubGlobal('fetch', vi.fn(async (ruta, opciones = {}) => {
    const clave = Object.keys(respuestas).find((nombre) => ruta.split('?')[0].split('/').includes(nombre) && !(nombre === 'archivos' && ruta.includes('dictados')))
    if (opciones.method === 'POST') llamadas.push([ruta, typeof opciones.body === 'string' ? JSON.parse(opciones.body) : opciones.body, opciones])
    const dato = respuestas[clave]
    if (dato instanceof Error) return { ok: false, status: 500, json: async () => ({ mensaje: dato.message }) }
    return { ok: true, status: 200, json: async () => dato ?? {} }
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const enviado = (ruta) => llamadas.filter(([r]) => r === ruta).map(([, cuerpo]) => cuerpo)
const abrir = (ruta) => {
  window.history.replaceState(null, '', ruta)
  render(<App />)
}
async function dictar(ruta = '/animales/a1/dictar') {
  abrir(ruta)
  fireEvent.click(await screen.findByText('Grabar dictado', { selector: 'main button' }))
  fireEvent.click(await screen.findByText('Detener y revisar'))
}
const escribir = (etiqueta, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } })
const guardarTodo = () => screen.getByText('Guardar todo')

test('desde la ficha se dicta para ese animal y al guardar vuelve a ella', async () => {
  abrir('/animales/a1')
  fireEvent.click(await screen.findByText('Dictar novedad'))
  expect(window.location.pathname).toBe('/animales/a1/dictar')
  expect(window.location.search).toBe('') // al recargar no vuelve a grabar
  expect(await screen.findByText('Mora')).toBeTruthy()
  fireEvent.click(await screen.findByText('Detener y revisar'))
  await screen.findByText('Guardar todo')
  expect(enviado('/api/dictados/interpretar')).toEqual([{ texto: 'un dictado', hoy: hoy(), animal_id: 'a1' }]) // sola, sin otro botón
  expect(enviado('/api/bitacoras')).toEqual([]) // nada se guarda sin confirmar
  fireEvent.click(guardarTodo())
  await waitFor(() => expect(window.location.pathname).toBe('/animales/a1'))
  expect(enviado('/api/dictados')[0]).toMatchObject({ animal_id: 'a1', referencia_audio: 'audio1', texto: 'un dictado' })
  expect(enviado('/api/bitacoras')[0]).toMatchObject({
    animal_id: 'a1', dictado_id: 'd1', peso_real_kg: 450, alimentacion: 'pasto', fecha: null, motivo_sin_foto: 'Foto pendiente',
  })
})

test('guarda todo de una vez: vacuna, peso y recordatorio', async () => {
  respuestas.interpretar = { novedades: [vacuna, pesaje], recordatorios: [aviso] }
  await dictar('/dictar')
  fireEvent.click(await screen.findByText('Guardar todo'))
  await screen.findByText('Todo quedó guardado')
  expect(enviado('/api/tratamientos')[0]).toMatchObject({ tipo: 'vacuna', producto: 'Aftosa', dosis: '2 ml', fecha_inicio: hoy() })
  expect(enviado('/api/bitacoras')).toHaveLength(1)
  expect(enviado('/api/recordatorios')[0]).toMatchObject({ descripcion: 'Refuerzo', repetir_cantidad: 15, repetir_unidad: 'dias' })
})

test('lo de hoy pide la dosis; lo antiguo se guarda sin dato', async () => {
  respuestas.interpretar = { novedades: [{ ...vacuna, producto: null, dosis: null }], recordatorios: [] }
  await dictar('/dictar')
  expect((await screen.findByText('Guardar todo')).disabled).toBe(true)
  expect(screen.getByText('Escribe el producto y la dosis.')).toBeTruthy()
  escribir('Fecha', '2026-11-20')
  fireEvent.click(guardarTodo())
  await screen.findByText('Todo quedó guardado')
  expect(enviado('/api/tratamientos')[0]).toMatchObject({ fecha_inicio: '2026-11-20', producto: 'Producto sin dato', dosis: 'Dosis sin dato' })
})

test('si no se dijo cuándo, pide la fecha', async () => {
  respuestas.interpretar = { novedades: [{ ...vacuna, fecha: null }], recordatorios: [] }
  await dictar('/dictar')
  expect(await screen.findByText('¿Qué día fue? Elige la fecha.')).toBeTruthy()
  fireEvent.click(screen.getByText('Listo')) // el resumen también se ve sin fecha
  expect(guardarTodo().disabled).toBe(true)
})

test('pregunta cuál animal es y no deja guardar hasta elegirlo', async () => {
  respuestas.interpretar = { novedades: [{ ...vacuna, animal_id: null, mencion: 'Lola' }], recordatorios: [] }
  await dictar('/dictar')
  expect((await screen.findByText('Guardar todo')).disabled).toBe(true)
  escribir('Animal', 'a2')
  fireEvent.click(guardarTodo())
  await screen.findByText('Todo quedó guardado')
  expect(enviado('/api/tratamientos')[0].animal_id).toBe('a2')
})

test('si una parte falla, lo guardado no se repite y se puede reintentar', async () => {
  respuestas.interpretar = { novedades: [vacuna, pesaje], recordatorios: [] }
  respuestas.bitacoras = new Error('Sin servicio')
  await dictar('/dictar')
  fireEvent.click(await screen.findByText('Guardar todo'))
  expect(await screen.findByText('Sin servicio')).toBeTruthy()
  expect(screen.getByText(/^Guardado: Vacuna/)).toBeTruthy()
  expect(screen.queryByText('Corregir el texto')).toBeNull()
  respuestas.bitacoras = {}
  fireEvent.click(guardarTodo())
  await screen.findByText('Todo quedó guardado')
  expect(enviado('/api/tratamientos')).toHaveLength(1)
  const [primera, segunda] = enviado('/api/bitacoras')
  expect(segunda.clave_idempotencia).toBe(primera.clave_idempotencia)
})

test('descartar no guarda y se puede deshacer', async () => {
  await dictar('/dictar')
  fireEvent.click(await screen.findByText('Descartar'))
  expect(screen.getByText('Terminar')).toBeTruthy()
  fireEvent.click(screen.getByText('Deshacer'))
  expect(guardarTodo()).toBeTruthy()
  expect(enviado('/api/bitacoras')).toEqual([])
})

test('sin foto exige un motivo; con foto no lo envía', async () => {
  respuestas.interpretar = { novedades: [vacuna], recordatorios: [] }
  await dictar('/dictar')
  await screen.findByText('Guardar todo')
  escribir('Si no hay foto, ¿por qué?', ' ')
  expect(guardarTodo().disabled).toBe(true)
  respuestas.archivos = { id: 'foto1' }
  fireEvent.change(screen.getByLabelText(/Foto del envase/), { target: { files: [new File(['x'], 'envase.jpg', { type: 'image/jpeg' })] } })
  await screen.findByAltText('Foto 1')
  expect(llamadas.at(-1)[2].headers['Content-Type']).toBeUndefined() // lo pone el navegador, con su separador
  fireEvent.click(guardarTodo())
  await screen.findByText('Todo quedó guardado')
  expect(enviado('/api/tratamientos')[0]).toMatchObject({ fotos: ['foto1'] })
  expect(enviado('/api/tratamientos')[0].motivo_sin_foto).toBeUndefined()
})

test('corregir el texto y volver a interpretar cambia lo propuesto', async () => {
  await dictar('/dictar')
  await screen.findByText('Guardar todo')
  respuestas.interpretar = { novedades: [vacuna], recordatorios: [] }
  fireEvent.click(screen.getByText('Corregir el texto'))
  fireEvent.click(screen.getByText('Continuar'))
  expect(enviado('/api/dictados/interpretar')).toHaveLength(1) // sin cambios no se lee otra vez
  fireEvent.click(screen.getByText('Corregir el texto'))
  escribir('Texto del dictado', 'la vacuné')
  fireEvent.click(screen.getByText('Continuar'))
  const tarjeta = await screen.findByText('Vacuna · Mora · 027')
  expect(within(tarjeta.closest('fieldset')).getByText('Aftosa')).toBeTruthy()
  expect(enviado('/api/dictados/interpretar').at(-1).texto).toBe('la vacuné')
})

test('una propuesta completa se resume y se puede corregir', async () => {
  await dictar('/dictar')
  expect(await screen.findByText(/450 kg · Come: pasto/)).toBeTruthy()
  expect(screen.queryByLabelText('Peso (kg)')).toBeNull()
  fireEvent.click(screen.getByText('Corregir'))
  escribir('Peso (kg)', '2450')
  expect(screen.getByText(/2450 kg es mucho/)).toBeTruthy()
  escribir('Peso (kg)', '455.5')
  fireEvent.click(guardarTodo())
  await screen.findByText('Todo quedó guardado')
  expect(enviado('/api/bitacoras')[0].peso_real_kg).toBe(455.5)
})

test('pausa, continúa y pregunta antes de perder la grabación', async () => {
  abrir('/dictar?grabar')
  fireEvent.click(await screen.findByText('Pausar'))
  expect(screen.getByText('En pausa', { selector: '[role=status]' })).toBeTruthy()
  fireEvent.click(screen.getByText('Continuar'))
  fireEvent.click(screen.getByLabelText('Volver'))
  fireEvent.click(screen.getByText('Seguir grabando'))
  expect(screen.queryByText('¿Salir del dictado?')).toBeNull()
  fireEvent.click(screen.getByLabelText('Volver'))
  fireEvent.click(screen.getByText('Descartar grabación'))
  await waitFor(() => expect(window.location.pathname).toBe('/'))
  expect(detenidas).toHaveBeenCalled()
  expect(enviado('/api/dictados/transcribir')).toEqual([])
})

test('avisa antes de salir sin guardar lo revisado', async () => {
  await dictar('/dictar')
  await screen.findByText('Guardar todo')
  fireEvent.click(screen.getByLabelText('Volver'))
  fireEvent.click(screen.getByText('Seguir en el dictado'))
  expect(guardarTodo()).toBeTruthy()
})

test('suelta el micrófono al salir, aunque el permiso llegue tarde', async () => {
  let permitir
  micro.mockReturnValue(new Promise((resolver) => (permitir = resolver)))
  abrir('/dictar?grabar')
  await screen.findByText('Activa tu micrófono')
  cleanup()
  permitir({ getTracks: () => [{ stop: detenidas }] })
  await waitFor(() => expect(detenidas).toHaveBeenCalledOnce())
})

test('si el animal no existe suelta el micrófono y lo dice', async () => {
  const responder = fetch.getMockImplementation()
  fetch.mockImplementation(async (ruta, opciones) => (
    ruta.includes('/ficha/') ? { ok: false, status: 404, json: async () => ({ mensaje: 'No' }) } : responder(ruta, opciones)
  ))
  abrir('/animales/zz/dictar?grabar')
  expect(await screen.findByText('No encontramos este animal')).toBeTruthy()
  await waitFor(() => expect(detenidas).toHaveBeenCalled())
})

test('si falla la conversión, el audio se conserva para reintentar', async () => {
  respuestas.transcribir = new Error('No se pudo convertir el audio.')
  await dictar('/dictar')
  expect(await screen.findByText(/No se pudo convertir el audio\./)).toBeTruthy()
  respuestas.transcribir = { texto: 'pesa 450' }
  fireEvent.click(screen.getByText('Volver a intentar'))
  expect(await screen.findByText('Guardar todo')).toBeTruthy()
})

test('al grabar otra vez se guarda el último audio', async () => {
  await dictar('/dictar')
  fireEvent.click(await screen.findByText('Corregir el texto'))
  respuestas.archivos = { id: 'audio2' }
  fireEvent.click(screen.getByText('Grabar otra vez'))
  fireEvent.click(await screen.findByText('Detener y revisar'))
  fireEvent.click(await screen.findByText('Guardar todo'))
  await screen.findByText('Todo quedó guardado')
  expect(enviado('/api/dictados').map((d) => d.referencia_audio)).toEqual(['audio2'])
})

test('sin micrófono se puede escribir', async () => {
  micro.mockRejectedValue(new Error('denegado'))
  abrir('/dictar?grabar')
  expect(await screen.findByText('No pudimos usar el micrófono')).toBeTruthy()
  fireEvent.click(screen.getByText('Prefiero escribirlo'))
  escribir('Texto del dictado', 'Mora pesa 450 kilos')
  fireEvent.click(screen.getByText('Continuar'))
  fireEvent.click(await screen.findByText('Guardar todo'))
  await screen.findByText('Todo quedó guardado')
  expect(enviado('/api/dictados')).toEqual([]) // sin audio no hay dictado que enlazar
})

const foto = (nombre) => new File(['x'], nombre, { type: 'image/jpeg' })

test('agrega hasta 3 fotos por animal, sumando todas sus novedades, y se pueden quitar', async () => {
  respuestas.interpretar = { novedades: [pesaje, vacuna], recordatorios: [] }
  await dictar('/dictar')
  await screen.findByText('Guardar todo')
  let numero = 0
  Object.defineProperty(respuestas, 'archivos', { get: () => ({ id: `foto${(numero += 1)}` }) })
  fireEvent.change(screen.getByLabelText('Foto del envase'), { target: { files: [foto('a.jpg')] } })
  expect(guardarTodo().disabled).toBe(true) // espera a que suba
  await screen.findByAltText('Foto 1')
  fireEvent.change(screen.getByLabelText('Foto del animal'), { target: { files: [foto('b.jpg'), foto('c.jpg'), foto('d.jpg')] } })
  expect(await screen.findByText(/Solo caben 3 fotos por animal/)).toBeTruthy()
  await screen.findByAltText('Foto 2')
  await waitFor(() => expect(screen.queryByText(/Agregar otra foto|Subiendo/)).toBeNull()) // ya no caben más
  fireEvent.click(screen.getByLabelText('Quitar la foto 2'))
  expect(screen.getAllByText('Agregar otra foto')).toHaveLength(2)
  fireEvent.click(guardarTodo())
  await screen.findByText('Todo quedó guardado')
  expect(enviado('/api/bitacoras')[0].fotos).toHaveLength(1)
  expect(enviado('/api/tratamientos')[0].fotos).toHaveLength(1)
})

test('al terminar ofrece analizar las fotos del animal, no las del envase', async () => {
  respuestas.interpretar = { novedades: [pesaje, vacuna], recordatorios: [] }
  await dictar('/dictar')
  await screen.findByText('Guardar todo')
  let numero = 0
  Object.defineProperty(respuestas, 'archivos', { get: () => ({ id: `foto${(numero += 1)}` }) })
  fireEvent.change(screen.getByLabelText('Foto del envase'), { target: { files: [foto('a.jpg')] } })
  await screen.findByAltText('Foto 1')
  fireEvent.change(screen.getByLabelText('Foto del animal'), { target: { files: [foto('b.jpg')] } })
  await waitFor(() => expect(screen.getAllByAltText('Foto 1')).toHaveLength(2))
  await waitFor(() => expect(guardarTodo().disabled).toBe(false))
  fireEvent.click(guardarTodo())
  const enlace = await screen.findByText(/Analizar las fotos/)
  const suya = enviado('/api/bitacoras')[0].fotos
  expect(enlace.getAttribute('href')).toBe(`/animales/a1/analizar?fotos=${suya}`)
})

test('sin conexión la grabación espera en el teléfono, y al volver se revisa antes de guardarla', async () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  await guardarAnimales([mora])
  const conectado = fetch.getMockImplementation()
  fetch.mockImplementation(async () => ({ ok: false, status: 500, json: async () => ({ message: 'Internal Server Error' }) }))
  abrir('/animales/a1') // nunca se abrió con conexión: se ve con los datos del inventario
  expect(await screen.findByText(/su historial no está en este teléfono/)).toBeTruthy()
  fireEvent.click(screen.getByText('Dictar novedad'))
  fireEvent.click(await screen.findByText('Detener y revisar'))
  expect(await screen.findByText('Tu grabación quedó en el teléfono')).toBeTruthy()
  expect(await pendientes()).toMatchObject([{ animal_id: 'a1', nota: 'Grabación por revisar' }])

  fetch.mockImplementation(conectado)
  act(() => ir('/sin-conexion'))
  fireEvent.click(await screen.findByText('Revisar y guardar'))
  expect(await pendientes()).toHaveLength(1) // hasta guardarla no se borra
  fireEvent.click(await screen.findByText('Guardar todo'))
  await waitFor(async () => expect(await pendientes()).toEqual([]))
  expect(enviado('/api/bitacoras')).toMatchObject([{ animal_id: 'a1', peso_real_kg: 450 }])
})
