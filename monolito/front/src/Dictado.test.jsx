// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Dictado from './Dictado.jsx'

class Grabadora {
  mimeType = 'audio/webm'
  start() {}
  stop() {
    this.ondataavailable({ data: 'audio' })
    this.onstop()
  }
}

const microfono = vi.fn()

beforeEach(() => {
  microfono.mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] })
  vi.stubGlobal('MediaRecorder', Grabadora)
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: microfono } })
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function dictar(respuesta) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta))
  render(<Dictado />)
  fireEvent.click(screen.getByText('Grabar'))
  fireEvent.click(await screen.findByText('Detener'))
}

test('muestra el texto y deja corregirlo', async () => {
  await dictar({ ok: true, status: 200, json: async () => ({ texto: 'vacuné a la Lola' }) })
  const caja = await screen.findByDisplayValue('vacuné a la Lola')
  fireEvent.change(caja, { target: { value: 'vacuné a la Luna' } })
  expect(caja.value).toBe('vacuné a la Luna')
})

test('pide iniciar sesión', async () => {
  await dictar({ ok: false, status: 401, json: async () => ({ mensaje: 'Inicia sesión para continuar.' }) })
  expect(await screen.findByText('Inicia sesión para continuar.')).toBeTruthy()
})

test('muestra el error del servidor', async () => {
  await dictar({ ok: false, status: 502, json: async () => ({ mensaje: 'No se pudo convertir el audio.' }) })
  expect(await screen.findByText('No se pudo convertir el audio.')).toBeTruthy()
})

test('avisa si no hay micrófono', async () => {
  microfono.mockRejectedValue(new Error('denegado'))
  render(<Dictado />)
  fireEvent.click(screen.getByText('Grabar'))
  expect(await screen.findByText('No se pudo usar el micrófono.')).toBeTruthy()
})
