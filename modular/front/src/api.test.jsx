import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { pedir } from './api.js'

beforeEach(() => vi.stubGlobal('localStorage', { getItem: () => 'token' }))
afterEach(() => vi.unstubAllGlobals())

test('avisa en español si no hay conexión', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  await expect(pedir('/api/x')).rejects.toThrow('No hay conexión')
})

test('avisa en español si el servidor no responde en JSON', async () => {
  const json = async () => { throw new SyntaxError('Unexpected token') }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 502, json }))
  await expect(pedir('/api/x')).rejects.toThrow('El servidor tuvo un problema')
})

test('distingue un servidor apagado de un fallo que avisa la API', async () => {
  const contesta = (datos) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => datos }))
  contesta({ message: 'Internal Server Error' })
  await expect(pedir('/api/x')).rejects.toMatchObject({ sinConexion: true })
  contesta({ mensaje: 'No se pudo guardar' })
  await expect(pedir('/api/x')).rejects.toMatchObject({ sinConexion: false, message: 'No se pudo guardar' })
})
