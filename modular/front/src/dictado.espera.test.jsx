import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { conEspera } from './dictado.js'

const limite = (espera) => Object.assign(new Error('límite'), { estado: 429, espera })
beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('espera lo que pide el servidor y reintenta solo', async () => {
  const pedido = vi.fn().mockRejectedValueOnce(limite(3)).mockResolvedValue('listo')
  const avisos = []
  const resultado = conEspera(pedido, (s) => avisos.push(s), () => true)
  await vi.advanceTimersByTimeAsync(10_000)
  expect(await resultado).toBe('listo')
  expect(pedido).toHaveBeenCalledTimes(2)
  expect(avisos.at(-1)).toBe(0)
})

test('una espera larga no se reintenta: se avisa', async () => {
  const pedido = vi.fn().mockRejectedValue(limite(600))
  await expect(conEspera(pedido, () => {}, () => true)).rejects.toThrow('límite')
  expect(pedido).toHaveBeenCalledTimes(1)
})

test('al salir de la pantalla deja de reintentar', async () => {
  const pedido = vi.fn().mockRejectedValue(limite(3))
  await expect(conEspera(pedido, () => {}, () => false)).rejects.toThrow('límite')
  expect(pedido).toHaveBeenCalledTimes(1)
})
