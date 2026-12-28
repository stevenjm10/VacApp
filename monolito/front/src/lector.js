// Lado del recuadro que ve la persona, en píxeles de la pantalla
const RECUADRO = 264
const MARGEN = 1.3 // nadie centra perfecto: se mira un poco más allá del recuadro
const LADO = 480 // suficiente para leer el QR sin cargar al teléfono

// Copia solo la zona del recuadro: un arete vecino no se lee por error
function recortar(video, lienzo) {
  const { videoWidth: ancho, videoHeight: alto, clientWidth, clientHeight } = video
  if (!ancho || !alto) return null
  const escala = Math.max(clientWidth / ancho, clientHeight / alto) // object-fit: cover
  const lado = Math.min((RECUADRO * MARGEN) / escala, ancho, alto)
  const pincel = lienzo.getContext('2d', { willReadFrequently: true })
  pincel.drawImage(video, (ancho - lado) / 2, (alto - lado) / 2, lado, lado, 0, 0, LADO, LADO)
  return pincel
}

async function detectorDelNavegador() {
  try {
    const formatos = await window.BarcodeDetector.getSupportedFormats()
    return formatos.includes('qr_code') ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null
  } catch {
    return null // no existe en este navegador
  }
}

// Devuelve una función que lee el texto del QR en la imagen actual del video, o '' si no hay
export async function crearLector() {
  const lienzo = Object.assign(document.createElement('canvas'), { width: LADO, height: LADO })
  const detector = await detectorDelNavegador()
  if (detector) {
    return async (video) => {
      if (!recortar(video, lienzo)) return ''
      const codigos = await detector.detect(lienzo)
      return codigos.length === 1 ? codigos[0].rawValue : '' // con dos a la vista no se adivina cuál es
    }
  }
  const { default: jsQR } = await import('jsqr') // solo lo descarga quien lo necesita
  return async (video) => {
    const pincel = recortar(video, lienzo)
    if (!pincel) return ''
    return jsQR(pincel.getImageData(0, 0, LADO, LADO).data, LADO, LADO, { inversionAttempts: 'dontInvert' })?.data ?? ''
  }
}

// Un código de VacApp. Cualquier otro QR (una web, una clave de wifi) no se envía a ningún lado
export const esCodigo = (texto) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(texto)
