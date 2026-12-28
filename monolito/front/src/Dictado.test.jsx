// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Dictado from './Dictado.jsx'

class Grabadora {
  mimeType = 'audio/webm'
  start() {}
  pause() {}
  resume() {}
  stop() {
    this.ondataavailable({ data: 'audio' })
    this.onstop()
  }
}

const microfono = vi.fn()

beforeEach(() => {
  microfono.mockReset()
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
  fireEvent.click(screen.getByText('Grabar dictado'))
  fireEvent.click(await screen.findByText('Detener y guardar'))
}

test('muestra el texto y deja corregirlo', async () => {
  await dictar({ ok: true, status: 200, json: async () => ({ texto: 'vacuné a la Lola' }) })
  const caja = await screen.findByDisplayValue('vacuné a la Lola')
  fireEvent.change(caja, { target: { value: 'vacuné a la Luna' } })
  expect(caja.value).toBe('vacuné a la Luna')
})

test('pide iniciar sesión', async () => {
  await dictar({ ok: false, status: 401, json: async () => ({ mensaje: 'Inicia sesión para continuar.' }) })
  expect(await screen.findByText(/Inicia sesión para continuar\./)).toBeTruthy()
})

test('muestra el error del servidor', async () => {
  await dictar({ ok: false, status: 502, json: async () => ({ mensaje: 'No se pudo convertir el audio.' }) })
  expect(await screen.findByText(/No se pudo convertir el audio\./)).toBeTruthy()
})

test('avisa si no hay micrófono', async () => {
  microfono.mockRejectedValue(new Error('denegado'))
  render(<Dictado />)
  fireEvent.click(screen.getByText('Grabar dictado'))
  expect(await screen.findByText('No pudimos usar el micrófono')).toBeTruthy()
  fireEvent.click(screen.getByText('Prefiero escribirlo'))
  expect(screen.getByLabelText('Texto del dictado')).toBeTruthy()
})

test('si falla el envío conserva la grabación y la vuelve a enviar', async () => {
  await dictar({ ok: false, status: 502, json: async () => ({ mensaje: 'Sin servicio.' }) })
  fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ texto: 'vacuné a Mora' }) })
  fireEvent.click(await screen.findByText('Volver a intentar'))
  expect(await screen.findByDisplayValue('vacuné a Mora')).toBeTruthy()
  expect(microfono).toHaveBeenCalledOnce()
})

test('si se arrepiente de grabar otra vez conserva el texto', async () => {
  microfono.mockReturnValue(new Promise(() => {})) // el permiso sigue sin responder
  render(<Dictado />)
  fireEvent.click(screen.getByText('Prefiero escribirlo'))
  fireEvent.change(screen.getByLabelText('Texto del dictado'), { target: { value: 'vacuné a Mora' } })
  fireEvent.click(screen.getByText('Grabar dictado'))
  fireEvent.click(await screen.findByText('Ahora no'))
  expect(screen.getByLabelText('Texto del dictado').value).toBe('vacuné a Mora')
})

test('pausa, continúa y pregunta antes de perder la grabación', async () => {
  render(<Dictado />)
  fireEvent.click(screen.getByText('Grabar dictado'))
  fireEvent.click(await screen.findByText('Pausar'))
  expect(screen.getByRole('status').textContent).toBe('En pausa')
  fireEvent.click(screen.getByText('Continuar'))
  expect(screen.getByRole('status').textContent).toBe('Grabando')
  fireEvent.click(screen.getByLabelText('Volver'))
  expect(screen.getByText('¿Salir del dictado?')).toBeTruthy()
  fireEvent.click(screen.getByText('Seguir grabando'))
  expect(screen.queryByText('¿Salir del dictado?')).toBeNull()
})

test('suelta el micrófono al salir, aunque el permiso llegue tarde', async () => {
  const parar = vi.fn()
  let permitir
  microfono.mockReturnValue(new Promise((resolver) => (permitir = resolver)))
  const { unmount } = render(<Dictado />)
  fireEvent.click(screen.getByText('Grabar dictado'))
  unmount()
  permitir({ getTracks: () => [{ stop: parar }] })
  await vi.waitFor(() => expect(parar).toHaveBeenCalledOnce())
})
