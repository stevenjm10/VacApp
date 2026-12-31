import { randomUUID } from 'node:crypto'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test as base } from '@playwright/test'

const CLAVE = 'solo-prueba'

// AAAA-MM-DD en Ecuador, dentro de tantos días
export function dia(faltan = 0) {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() + faltan)
  return fecha.toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' })
}

async function enviar(api, ruta, data) {
  const respuesta = await api.post(ruta, { data })
  expect(respuesta.ok(), `${ruta}: ${await respuesta.text()}`).toBe(true)
  return respuesta.json()
}

export const test = base.extend({
  // La cámara del navegador muestra este archivo; se escribe antes de abrirla. Uno por proceso
  camara: [async ({}, use, { workerIndex }) => {
    const archivo = join(tmpdir(), `vacapp-camara-${process.pid}-${workerIndex}.mjpeg`)
    await use(archivo)
    await rm(archivo, { force: true })
  }, { scope: 'worker' }],
  launchOptions: [async ({ camara }, use) => {
    await use({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${camara}`] })
  }, { scope: 'worker' }],

  // Una persona con su finca nueva: ninguna prueba ve los datos de otra ni los tuyos
  cuenta: async ({ playwright, baseURL }, use) => {
    const finca = `Finca ${randomUUID()}`
    const correo = `${randomUUID()}@ejemplo.com`
    const anonimo = await playwright.request.newContext({ baseURL })
    const { token, sesion } = await enviar(anonimo, '/api/usuarios', { finca_nombre: finca, nombre: 'Ana', correo, password: CLAVE })
    const api = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Authorization: `Bearer ${token}` } })
    await use({
      finca, correo, clave: CLAVE, token, sesion,
      registrar: (nombre, arete, especie = 'bovino') => enviar(api, '/api/animales', { nombre, arete, especie }),
      leer: async (ruta) => (await api.get(ruta)).json(),
    })
    await Promise.all([anonimo.dispose(), api.dispose()])
  },
  // La app se abre con la sesión iniciada. Para probar sin ella: test.use({ storageState: SIN_SESION })
  storageState: async ({ cuenta, baseURL }, use) => {
    const localStorage = [{ name: 'token', value: cuenta.token }, { name: 'sesion', value: JSON.stringify(cuenta.sesion) }]
    await use({ cookies: [], origins: [{ origin: baseURL, localStorage }] })
  },
})

export const SIN_SESION = { cookies: [], origins: [] }

export async function ingresar(page, { correo, clave }) {
  await page.getByLabel('Correo o teléfono').fill(correo)
  await page.getByLabel('Contraseña', { exact: true }).fill(clave)
  await page.getByRole('button', { name: 'Ingresar' }).click()
}

export const irA = (page, seccion) => page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: seccion }).click()

const candidatos = (animales) => animales.map(({ id, nombre, arete, lote }) => ({ id, nombre, arete, lote }))

// Lo que propone POST /dictados/interpretar para un animal. Con varios, la app pregunta cuál es
export const novedad = (animales, nota, datos) => ({
  mencion: animales[0].nombre, animal_id: animales.length === 1 ? animales[0].id : null, candidatos: candidatos(animales),
  tipo: null, producto: null, dosis: null, nota, fecha: dia(), fecha_fin: null, frecuencia_cantidad: null, frecuencia_unidad: null,
  indicado_por: null, peso_real_kg: null, alimentacion: null, ...datos,
})
export const recordatorio = (animal, descripcion, datos) => ({
  mencion: animal.nombre, animal_id: animal.id, candidatos: candidatos([animal]), tipo: 'OTRO', descripcion, vence: dia(),
  repetir_cantidad: null, repetir_unidad: null, ...datos,
})

// Groq cobra, tiene límite y no responde siempre igual: aquí se simula lo que contesta. Lo demás es real
export async function simularIa(page, { texto, novedades = [], recordatorios = [] }) {
  await page.route('**/api/dictados/transcribir', (pedido) => pedido.fulfill({ json: { texto } }))
  await page.route('**/api/dictados/interpretar', (pedido) => pedido.fulfill({ json: { novedades, recordatorios } }))
}

export { expect }
