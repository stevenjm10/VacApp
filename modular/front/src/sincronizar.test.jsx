// @vitest-environment jsdom
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { guardarPendientes, pendientes } from './offline.js'
import { subirPendiente, subirSola, subirTodo } from './sincronizar.js'

const respuesta = (datos, status = 200) => ({ ok: status < 400, status, json: async () => datos })
const foto = (nombre) => ({ clave: `clave-${nombre}`, nombre, tipo: 'image/png', datos: 'data:image/png;base64,AAAA' })
const bitacora = (clave, cambios) => ({
  clave, usuario_id: 'u-ana', animal_id: 'a1', nota: clave, fecha: '2026-12-29', fotos: [], motivo_sin_foto: 'Sin foto', estado: 'pendiente', error: '', ...cambios,
})
const entra = (usuario) => localStorage.setItem('sesion', JSON.stringify({ usuario_id: usuario }))
const enviadas = (ruta) => fetch.mock.calls.filter(([r]) => r === ruta)
const notas = () => enviadas('/api/bitacoras').map(([, { body }]) => JSON.parse(body).nota)

let alEnviar // lo que contesta el servidor: (ruta, vez) => respuesta
beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  localStorage.clear()
  entra('u-ana')
  alEnviar = () => respuesta({ id: 'id-1' })
  vi.stubGlobal('fetch', vi.fn(async (ruta) => alEnviar(ruta, enviadas(ruta).length)))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('si sale quien la escribió y entra otra persona, lo que falta no sube a nombre de ella', async () => {
  await guardarPendientes([bitacora('una'), bitacora('dos')])
  alEnviar = () => { entra('u-luis'); return respuesta({}) }
  await subirTodo('u-ana')
  expect(notas()).toEqual(['una'])

  entra('u-ana')
  await subirTodo('u-ana')
  expect(notas()).toEqual(['una', 'dos'])
  expect(await pendientes()).toEqual([])
})

test('si la persona cambia entre la foto y la bitácora, la bitácora espera a su dueña', async () => {
  await guardarPendientes([bitacora('una', { fotos: [foto('f1')] })])
  alEnviar = () => { entra('u-luis'); return respuesta({ id: 'id-1' }) }
  await subirTodo('u-ana')
  expect(notas()).toEqual([])
  expect(await pendientes()).toMatchObject([{ clave: 'una', estado: 'pendiente', error: '' }])
})

test('al reintentar sigue desde la foto que falta', async () => {
  await guardarPendientes([bitacora('una', { fotos: [foto('f1'), foto('f2')] })])
  alEnviar = (ruta, vez) => (ruta === '/api/archivos' && vez === 2 ? respuesta({}, 503) : respuesta({ id: `id-${vez}` }))
  await subirTodo('u-ana')
  await subirTodo('u-ana')
  expect(enviadas('/api/archivos').map(([, { body }]) => body.get('clave_idempotencia'))).toEqual(['clave-f1', 'clave-f2', 'clave-f2'])
  expect(JSON.parse(enviadas('/api/bitacoras')[0][1].body).fotos).toEqual(['id-1', 'id-3'])
})

test('sola no insiste con lo que el servidor rechazó; a mano se puede', async () => {
  await guardarPendientes([bitacora('mala'), bitacora('buena')])
  alEnviar = (ruta, vez) => (vez === 1 ? respuesta({ mensaje: 'Animal no encontrado' }, 404) : respuesta({}))
  await subirSola('u-ana')
  await subirSola('u-ana')
  expect(notas()).toEqual(['mala', 'buena'])
  expect(await pendientes()).toMatchObject([{ clave: 'mala', estado: 'error', error: 'Animal no encontrado' }])

  await subirPendiente('mala', 'u-ana')
  expect(await pendientes()).toEqual([])
})

test.each([401, 408, 429, 500, 503])('sola vuelve a intentar si el servidor respondió %i', async (estado) => {
  await guardarPendientes([bitacora('una')])
  alEnviar = (ruta, vez) => respuesta({}, vez === 1 ? estado : 200)
  await subirSola('u-ana')
  expect(await pendientes()).toHaveLength(1)
  await subirSola('u-ana')
  expect(await pendientes()).toEqual([])
})

test('sin señal no intenta nada, y con una ronda en marcha no empieza otra', async () => {
  await guardarPendientes([bitacora('una'), bitacora('dos')])
  const senal = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  await subirSola('u-ana')
  expect(fetch).not.toHaveBeenCalled()

  senal.mockReturnValue(true)
  let enviando = 0
  let aLaVez = 0
  alEnviar = async () => {
    aLaVez = Math.max(aLaVez, ++enviando)
    await new Promise((listo) => setTimeout(listo, 20))
    enviando--
    return respuesta({})
  }
  await Promise.all([subirSola('u-ana'), subirSola('u-ana')])
  expect(notas()).toEqual(['una', 'dos'])
  expect(aLaVez).toBe(1)
})

const alta = (clave, animal) => ({ clave, usuario_id: 'u-ana', nota: clave, fecha: '2026-12-29', pedido: { ruta: '/api/animales', metodo: 'POST', cuerpo: JSON.stringify(animal) } })
const altas = () => enviadas('/api/animales').filter(([, { method }]) => method === 'POST').map(([, { body }]) => JSON.parse(body))

test('un animal que sí se guardó aunque se perdiera la respuesta no se registra otra vez', async () => {
  await guardarPendientes([alta('mora', { especie: 'bovino', arete: 'ec-001', nombre: 'Mora' }), alta('luna', { especie: 'bovino', arete: 'EC-002', nombre: 'Luna' })])
  alEnviar = () => respuesta([{ id: 'a1', especie: 'bovino', arete: 'EC-001', nombre: 'Mora', lote: null, cantidad: null }])
  await subirTodo('u-ana')
  expect(altas().map(({ nombre }) => nombre)).toEqual(['Luna'])
  expect(await pendientes()).toEqual([])
})

test('un lote igual a otro de la finca no se pierde ni se repite: espera a que la persona decida', async () => {
  const lote = { especie: 'porcino', lote: 'Corral 1', cantidad: '40' }
  await guardarPendientes([alta('lote', lote)])
  alEnviar = () => respuesta([{ id: 'l1', ...lote, cantidad: 40, arete: null, nombre: null }])
  await subirSola('u-ana')
  await subirTodo('u-ana') // «Subir todo» no responde por ella
  expect(altas()).toEqual([])
  const [espera] = await pendientes()
  expect(espera).toMatchObject({ estado: 'error', rechazada: true, loteIgual: true, error: expect.stringContaining('Ya hay un lote con estos datos') })

  await subirPendiente('lote', 'u-ana', espera.loteIgual)
  expect(altas()).toEqual([lote])
  expect(await pendientes()).toEqual([])
})
