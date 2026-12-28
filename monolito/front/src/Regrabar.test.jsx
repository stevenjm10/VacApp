// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Dictado from './Dictado.jsx'
test('al grabar otra vez se guarda el último audio con su texto', async () => {
  let n = 0, t = 0
  const dictados = []
  const ok = (d) => ({ ok: true, status: 200, json: async () => d })
  vi.stubGlobal('localStorage', { getItem: () => 'x' })
  vi.stubGlobal('fetch', vi.fn(async (u, o) => {
    if (u.includes('transcribir')) return ok({ texto: `texto${++t}` })
    if (u.includes('archivos')) return ok({ id: `audio${++n}` })
    if (u.includes('interpretar')) return ok({ novedades: [{ mencion: 'Lola', animal_id: 'a1', candidatos: [], tipo: null, nota: 'Come' }], recordatorios: [] })
    if (u.endsWith('/dictados')) { dictados.push(JSON.parse(o.body)); return ok({ dictado: { id: 'd' } }) }
    return ok({})
  }))
  vi.stubGlobal('MediaRecorder', class { mimeType = 'audio/webm'; start() {} stop() { this.ondataavailable({ data: 'x' }); this.onstop() } })
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => ({ getTracks: () => [] }) }, configurable: true })
  render(<Dictado />)
  const grabar = async (boton, i) => {
    fireEvent.click(screen.getByText(boton))
    fireEvent.click(await screen.findByText('Detener y guardar'))
    await screen.findByDisplayValue(`texto${i}`)
  }
  await grabar('Grabar dictado', 1)
  await grabar('Grabar otra vez', 2)
  fireEvent.click(screen.getByText('Continuar'))
  await screen.findByText('Confirmar y continuar')
  fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: 'Sin cámara' } })
  fireEvent.click(screen.getByText('Confirmar y continuar'))
  await screen.findByText('Todo quedó guardado')
  expect(dictados[0]).toMatchObject({ referencia_audio: 'audio2', texto: 'texto2' })
})
