// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import Cambios from './Cambios.jsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('muestra quién corrigió y qué decía antes, solo al tocar', async () => {
  const movimiento = { accion: 'CORRECCION', persona: 'Beto', fecha: '2026-12-01T12:00:00Z', registro: 'Datos del animal', antes: { nombre: null }, despues: { nombre: 'Mora' } }
  const pedido = vi.fn(async () => new Response(JSON.stringify([movimiento])))
  vi.stubGlobal('fetch', pedido)
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
  render(<Cambios animalId="uno" />)
  expect(pedido).not.toHaveBeenCalled()

  fireEvent.click(screen.getByText('Quién registró y cambió'))

  expect(await screen.findByText('Beto corrigió')).toBeTruthy()
  expect(screen.getByText('Nombre: sin dato → Mora')).toBeTruthy()
})
