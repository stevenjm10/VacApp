// @vitest-environment jsdom
import { IDBFactory } from 'fake-indexeddb'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.jsx'
import { animalesGuardados, guardarAnimales } from './offline.js'

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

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
  expect(await screen.findByText(/No pudimos conectar con VacApp/)).toBeTruthy()
})

test('al salir borra los animales guardados en el teléfono', async () => {
  await guardarAnimales([{ id: 'a1', nombre: 'Mora' }])
  localStorage.setItem('token', 'solo-prueba')
  localStorage.setItem('sesion', JSON.stringify({ nombre: 'Ana', finca_nombre: 'La Norte', finca_id: 'f1', usuario_id: 'u1' }))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Ana La Norte/ }))
  fireEvent.click(screen.getByRole('button', { name: /Salir de la cuenta/ }))
  await vi.waitFor(async () => expect(await animalesGuardados()).toBeNull())
  expect(localStorage.getItem('token')).toBeNull()
})
