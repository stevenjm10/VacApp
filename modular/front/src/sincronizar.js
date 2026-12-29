// Sube las bitácoras guardadas en el teléfono cuando vuelve la señal (VAC-31)
import { hoy, pedir, subir } from './api.js'
import { fotoDeDatos, guardarPendientes, pendientes } from './offline.js'

async function subirFotos(fotos) {
  const ids = []
  for (const { datos, nombre } of fotos) {
    ids.push(await subir(fotoDeDatos(datos, nombre), nombre))
  }
  return ids
}

export async function subirPendiente(clave) {
  const lista = await pendientes()
  const entrada = lista.find((p) => p.clave === clave)
  if (!entrada || entrada.estado === 'subiendo') return lista
  const actualizar = (cambios) => guardarPendientes(lista.map((p) => (p.clave === clave ? { ...p, ...cambios } : p)))

  await actualizar({ estado: 'subiendo', error: '' })
  try {
    const fotos = await subirFotos(entrada.fotos ?? [])
    const cuerpo = {
      animal_id: entrada.animal_id,
      clave_idempotencia: entrada.clave,
      nota: entrada.nota,
      fecha: entrada.fecha === hoy() ? null : entrada.fecha,
      peso_real_kg: entrada.peso_real_kg || null,
      alimentacion: entrada.alimentacion || null,
    }
    if (fotos.length) cuerpo.fotos = fotos
    else cuerpo.motivo_sin_foto = entrada.motivo_sin_foto
    await pedir('/api/bitacoras', JSON.stringify(cuerpo))
    const restantes = (await pendientes()).filter((p) => p.clave !== clave)
    await guardarPendientes(restantes)
    window.dispatchEvent(new Event('pendientes-cambiados'))
    return restantes
  } catch (fallo) {
    await actualizar({ estado: 'error', error: fallo.message })
    window.dispatchEvent(new Event('pendientes-cambiados'))
    return pendientes()
  }
}

export async function subirTodo() {
  const lista = await pendientes()
  let restantes = lista
  for (const entrada of lista) {
    restantes = await subirPendiente(entrada.clave)
  }
  return restantes
}
