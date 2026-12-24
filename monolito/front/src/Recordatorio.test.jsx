// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Recordatorio from './Recordatorio.jsx'

const propuesta = {
  clave: 'r1', mencion: 'Lola', animal_id: 'a1', candidatos: [{ id: 'a1', nombre: 'Lola', arete: 'EC-1', lote: null }],
  tipo: 'VACUNA', descripcion: 'Vacunar', vence: '2026-12-28', repetir_cantidad: 15, repetir_unidad: 'dias',
}

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => 'token' })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}) }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('muestra fecha y repetición y guarda solo al confirmar', async () => {
  render(<Recordatorio propuesta={propuesta} />)
  expect(screen.getByText(/lunes.*se repite cada 15 días/)).toBeTruthy()
  expect(fetch).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Confirmar y guardar'))
  expect(await screen.findByText(/Recordatorio guardado/)).toBeTruthy()
  expect(fetch.mock.calls[0][0]).toBe('/api/recordatorios')
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ id: 'r1', vence: '2026-12-28', repetir_cantidad: 15 })
})

test('sin fecha no deja guardar', () => {
  render(<Recordatorio propuesta={{ ...propuesta, vence: null, repetir_cantidad: null, repetir_unidad: null }} />)
  expect(screen.getByText(/falta la fecha; no se repite/)).toBeTruthy()
  expect(screen.getByText('Confirmar y guardar').disabled).toBe(true)
})
