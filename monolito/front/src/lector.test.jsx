// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import jsQR from 'jsqr'
import { crearLector, esCodigo } from './lector.js'

vi.mock('jsqr', () => ({ default: vi.fn() }))

const pincel = { drawImage: vi.fn(), getImageData: () => ({ data: new Uint8ClampedArray(4) }) }
const video = { videoWidth: 1280, videoHeight: 720, clientWidth: 390, clientHeight: 720 }
let visibles

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pincel)
  visibles = []
})
afterEach(() => vi.unstubAllGlobals())

function conDetector(formatos) {
  class Detector {
    static getSupportedFormats = async () => formatos
    detect = async () => visibles.map((rawValue) => ({ rawValue }))
  }
  vi.stubGlobal('BarcodeDetector', Detector)
}

test('usa el lector del navegador y, con dos códigos a la vista, no adivina', async () => {
  conDetector(['qr_code'])
  const leer = await crearLector()
  visibles = ['uno']
  expect(await leer(video)).toBe('uno')
  visibles = ['uno', 'dos']
  expect(await leer(video)).toBe('')
  expect(jsQR).not.toHaveBeenCalled()
})

test.each([['no existe', undefined], ['no lee QR', ['ean_13']]])('si el del navegador %s usa jsQR', async (_, formatos) => {
  if (formatos) conDetector(formatos)
  const leer = await crearLector()
  jsQR.mockReturnValueOnce({ data: 'código' }).mockReturnValueOnce(null)
  expect(await leer(video)).toBe('código')
  expect(await leer(video)).toBe('')
})

test('solo mira el centro de la imagen, no los aretes vecinos', async () => {
  const leer = await crearLector()
  await leer(video)
  const [, x, y, ancho, alto] = pincel.drawImage.mock.calls[0]
  expect(ancho).toBeCloseTo(264 * 1.3)
  expect([x + ancho / 2, y + alto / 2]).toEqual([640, 360])
})

test('mientras la cámara no da imagen no lee nada', async () => {
  const leer = await crearLector()
  expect(await leer({ ...video, videoWidth: 0 })).toBe('')
  expect(pincel.drawImage).not.toHaveBeenCalled()
})

test('distingue un código de VacApp de cualquier otro QR', () => {
  expect(esCodigo('f49ed3a3-4191-44fd-8594-217dc778788e')).toBe(true)
  for (const otro of ['', 'https://ejemplo.com', 'WIFI:S:finca;P:clave;;', '..', ' f49ed3a3-4191-44fd-8594-217dc778788e']) {
    expect(esCodigo(otro)).toBe(false)
  }
})
