// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cambiarPendientes, pendientes } from './offline.js'

const UNA = { clave: 'c1', usuario_id: 'u1', animal_id: 'a1', nota: 'Nota', fecha: '2026-12-31', fotos: [], estado: 'pendiente', error: '' }

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('sin IndexedDB guarda y lee pendientes en localStorage sin aceptar campos extraños', async () => {
  vi.stubGlobal('indexedDB', undefined)
  await cambiarPendientes((lista) => [...lista, UNA])
  expect(await pendientes()).toMatchObject([UNA])

  // Si otra página mete basura en el almacenamiento, se descarta al volver a guardar
  localStorage.setItem('vacapp-offline:pendientes', JSON.stringify([{ clave: 'x', nota: '<script>' }, UNA]))
  const limpias = await cambiarPendientes((lista) => lista)
  expect(limpias).toHaveLength(1)
  expect(limpias[0]).toMatchObject({ clave: 'c1', nota: 'Nota' })
})

test('si el teléfono no puede escribir, avisa fallando', async () => {
  vi.stubGlobal('indexedDB', undefined)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('sin espacio') })
  await expect(cambiarPendientes((lista) => [...lista, UNA])).rejects.toThrow('sin espacio')
})
