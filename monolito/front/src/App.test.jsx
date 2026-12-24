// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.jsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('avisa cuando la API responde', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  render(<App />)
  expect(await screen.findByText('API conectada')).toBeTruthy()
})

test('avisa cuando no hay conexión', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')))
  render(<App />)
  expect(await screen.findByText('No se pudo conectar con la API')).toBeTruthy()
})
