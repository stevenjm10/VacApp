// Lo que propone la IA, lo que le falta y cómo se guarda. Nada se guarda sin que la persona confirme (RN-08)
import { hoy, pedir } from './api.js'

export const TIPOS = { '': 'Observación', vacuna: 'Vacuna', medicamento: 'Medicamento', desparasitante: 'Desparasitante', vitamina: 'Vitamina' }
export const AVISOS = { VACUNA: 'Vacuna', DESPARASITANTE: 'Desparasitante', REFUERZO: 'Refuerzo', OTRO: 'Otro' }

// Los campos vacíos van como texto para poder escribir en ellos
export function preparar(propuesta, origen) {
  const texto = Object.fromEntries(Object.entries(propuesta).map(([campo, valor]) => [campo, valor ?? '']))
  return { ...texto, ...origen, clave: crypto.randomUUID(), fotos: [], estado: 'pendiente', error: '' }
}

export const MAXIMO_FOTOS = 3 // por animal en un dictado (VAC-77)

export const esRecordatorio = (p) => 'vence' in p

export const tituloDe = (p) => (esRecordatorio(p) ? p.descripcion : p.tipo ? p.producto || 'Producto sin dato' : p.nota) || 'Sin indicar'

export function falta(p, motivo) {
  if (!p.animal_id) return p.candidatos.length ? 'Elige el animal.' : 'Primero registra el animal.'
  if (esRecordatorio(p)) {
    if (!p.descripcion.trim()) return 'Escribe qué hay que hacer.'
    if (!p.vence) return 'Elige la fecha.'
    return p.repetir_cantidad !== '' && !(Number(p.repetir_cantidad) >= 1) ? 'Revisa cada cuánto se repite.' : ''
  }
  if (!p.fecha) return '¿Qué día fue? Elige la fecha.'
  if (p.fecha > hoy()) return 'La fecha no puede ser futura.'
  // Lo de hoy se tiene a la mano; de lo antiguo puede no haber dato
  if (p.tipo && p.fecha === hoy() && !(p.producto.trim() && p.dosis.trim())) return 'Escribe el producto y la dosis.'
  if (p.tipo && p.fecha_fin && p.fecha_fin < p.fecha) return 'La fecha final es anterior a la de inicio.'
  if (p.tipo && p.frecuencia_unidad && !(Number(p.frecuencia_cantidad) >= 1)) return 'Revisa cada cuánto se aplica.'
  if (!p.tipo && !p.nota.trim()) return 'Escribe qué pasó.'
  if (!p.tipo && p.peso_real_kg !== '' && !(Number(p.peso_real_kg) > 0)) return 'Revisa el peso.'
  return p.fotos.length || motivo.trim() ? '' : 'Adjunta una foto o escribe por qué falta.'
}

const ESPERA_MAXIMA = 120 // segundos: una espera más larga se le dice a la persona

// Si hay demasiados dictados a la vez, espera lo que pide el servidor y reintenta solo (VAC-80)
export async function conEspera(pedido, alEsperar, sigue) {
  for (let intento = 1; ; intento += 1) {
    try {
      return await pedido()
    } catch (fallo) {
      if (fallo.estado !== 429 || !fallo.espera || fallo.espera > ESPERA_MAXIMA || intento > 5) throw fallo
      // unos segundos distintos en cada teléfono, para que no reintenten todos a la vez
      for (let faltan = fallo.espera + Math.floor(Math.random() * 4); faltan > 0; faltan -= 1) {
        if (!sigue()) throw fallo
        alEsperar(faltan)
        await new Promise((listo) => setTimeout(listo, 1000))
      }
      alEsperar(0)
      if (!sigue()) throw fallo
    }
  }
}

const numero = (valor) => (valor === '' ? null : Number(valor))

// Con la misma clave, reintentar no duplica el registro
export async function guardar(p, motivo, enviar = pedir) {
  if (esRecordatorio(p)) {
    const { clave: id, animal_id, tipo, descripcion, vence } = p
    const repite = p.repetir_cantidad !== ''
    return pedir('/api/recordatorios', JSON.stringify({
      id, animal_id, tipo, descripcion, vence,
      repetir_cantidad: numero(p.repetir_cantidad), repetir_unidad: repite ? p.repetir_unidad || 'dias' : null,
    }))
  }
  const comun = { animal_id: p.animal_id, clave_idempotencia: p.clave }
  if (p.fotos.length) comun.fotos = p.fotos
  else comun.motivo_sin_foto = motivo.trim()
  if (p.referencia_audio) {
    const { dictado } = await pedir('/api/dictados', JSON.stringify({
      animal_id: p.animal_id, referencia_audio: p.referencia_audio, texto: p.texto, clave_idempotencia: p.clave,
    }))
    comun.dictado_id = dictado.id
  }
  if (!p.tipo) {
    return pedir('/api/bitacoras', JSON.stringify({
      ...comun, nota: p.nota, peso_real_kg: numero(p.peso_real_kg), alimentacion: p.alimentacion || null,
      fecha: p.fecha === hoy() ? null : p.fecha, // la de hoy conserva la hora
    }))
  }
  return enviar('/api/tratamientos', JSON.stringify({
    ...comun, tipo: p.tipo, notas: p.nota || null, fecha_inicio: p.fecha, fecha_fin: p.fecha_fin || null,
    producto: p.producto.trim() || 'Producto sin dato', dosis: p.dosis.trim() || 'Dosis sin dato',
    frecuencia_cantidad: p.frecuencia_unidad ? numero(p.frecuencia_cantidad) : null, frecuencia_unidad: p.frecuencia_unidad || null,
    indicado_por: p.indicado_por || null,
  }))
}
