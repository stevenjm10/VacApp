// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Qr from './Qr.jsx'

const mora = { id: 'a-1', arete: '027', nombre: 'Mora' }
const imagen = () => ({ ok: true, status: 200, blob: async () => new Blob(['png']) })

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => imagen()))
  URL.createObjectURL = vi.fn(() => 'blob:qr')
  URL.revokeObjectURL = vi.fn()
  window.print = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('muestra el QR del animal pedido con la sesión', async () => {
  render(<Qr animal={mora} />)
  expect((await screen.findByAltText('Código QR de 027 · Mora')).src).toBe('blob:qr')
  const [ruta, opciones] = fetch.mock.calls[0]
  expect([ruta, opciones.method]).toEqual(['/api/animales/a-1/qr', 'GET'])
  expect(opciones.headers.Authorization).toBe('Bearer token')
})

test('se descarga con el arete en el nombre y se imprime', async () => {
  render(<Qr animal={mora} />)
  const descargar = await screen.findByText('Descargar')
  expect([descargar.getAttribute('href'), descargar.download]).toEqual(['blob:qr', 'qr-027.png'])
  fireEvent.click(screen.getByText('Imprimir'))
  expect(window.print).toHaveBeenCalledOnce()
})

test('un lote usa su nombre', async () => {
  render(<Qr animal={{ id: 'l-1', lote: 'Lote Sur' }} />)
  expect((await screen.findByText('Descargar')).download).toBe('qr-Lote Sur.png')
})

test('si falla avisa y deja intentar otra vez', async () => {
  fetch.mockRejectedValueOnce(new Error('sin red'))
  render(<Qr animal={mora} />)
  expect((await screen.findByRole('alert')).textContent).toContain('No hay conexión')
  fireEvent.click(screen.getByText('Intentar otra vez'))
  expect(screen.getByText('Intentando otra vez…').getAttribute('aria-disabled')).toBe('true')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(await screen.findByAltText('Código QR de 027 · Mora')).toBeTruthy()
})

test('al cambiar de animal no deja el QR del anterior', async () => {
  let responderMora
  fetch.mockImplementationOnce(() => new Promise((resolver) => (responderMora = resolver)))
  const { rerender } = render(<Qr animal={mora} />)
  rerender(<Qr animal={{ id: 'a-2', arete: '031', nombre: 'Luna' }} />)
  await screen.findByAltText('Código QR de 031 · Luna')
  responderMora(imagen())
  await Promise.resolve()
  expect(URL.createObjectURL).toHaveBeenCalledOnce()
})
