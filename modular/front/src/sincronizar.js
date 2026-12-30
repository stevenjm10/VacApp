// Sube las bitácoras guardadas en el teléfono cuando vuelve la señal (VAC-31)
import { hoy, pedir, subir } from './api.js'
import { fotoDeDatos, guardarPendientes, pendientes } from './offline.js'

const enCurso = new Set() // en memoria: si la app se cierra a medias, se vuelve a intentar
export const estaSubiendo = (clave) => enCurso.has(clave)

function esDe(entrada, usuarioId) {
  return !usuarioId || entrada.usuario_id === usuarioId
}

async function subirFotos(fotos) {
  const ids = []
  for (const { clave, datos, nombre } of fotos) {
    ids.push(await subir(fotoDeDatos(datos, nombre), nombre, clave))
  }
  return ids
}

export async function subirPendiente(clave, usuarioId) {
  const lista = await pendientes()
  const entrada = lista.find((p) => p.clave === clave && esDe(p, usuarioId))
  if (!entrada || enCurso.has(clave)) return lista
  enCurso.add(clave)
  const actualizar = async (cambios) => guardarPendientes((await pendientes()).map((p) => (p.clave === clave ? { ...p, ...cambios } : p)))

  try {
    // Las fotos guardadas antes de la clave reciben una estable, para que reintentar no duplique
    const fotosConClave = (entrada.fotos ?? []).map((f) => ({ ...f, clave: f.clave || crypto.randomUUID() }))
    await actualizar({ estado: 'subiendo', error: '', fotos: fotosConClave })
    const fotos = await subirFotos(fotosConClave)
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
  } finally {
    enCurso.delete(clave)
  }
}

export async function subirTodo(usuarioId) {
  const lista = (await pendientes()).filter((p) => esDe(p, usuarioId))
  for (const entrada of lista) {
    try {
      await subirPendiente(entrada.clave, usuarioId)
    } catch {
      // Una entrada rara no debe frenar las demás
    }
  }
  return pendientes()
}
