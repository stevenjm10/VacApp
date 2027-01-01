// Sube las bitácoras guardadas en el teléfono cuando vuelve la señal (VAC-31, VAC-32)
import { hoy, pedir, subir } from './api.js'
import { cambiarPendientes, fotoDeDatos, pendientes } from './offline.js'

const enCurso = new Set() // en memoria: si la app se cierra a medias, se vuelve a intentar
export const estaSubiendo = (clave) => enCurso.has(clave)

function esDe(entrada, usuarioId) {
  return !usuarioId || entrada.usuario_id === usuarioId
}

// Mientras se sube puede salir quien la escribió y entrar otra persona: no debe quedar a nombre de ella
function esDeLaSesion(entrada) {
  const sesion = JSON.parse(localStorage.getItem('sesion'))
  return !sesion || esDe(entrada, sesion.usuario_id)
}

// Un 4xx no se arregla repitiendo, salvo la sesión vencida, la espera agotada y el límite de pedidos
const sinRemedio = ({ estado }) => estado >= 400 && estado < 500 && ![401, 408, 429].includes(estado)

export async function subirPendiente(clave, usuarioId) {
  const lista = await pendientes()
  const entrada = lista.find((p) => p.clave === clave && esDe(p, usuarioId))
  if (!entrada || enCurso.has(clave)) return lista
  enCurso.add(clave)
  const actualizar = (cambios) => cambiarPendientes((lista) => lista.map((p) => (p.clave === clave ? { ...p, ...cambios } : p)))
  const enviar = (pedido) => {
    if (!esDeLaSesion(entrada)) throw new Error('Cambió la sesión')
    return pedido()
  }

  try {
    // Las fotos guardadas antes de la clave reciben una estable, para que reintentar no duplique
    const fotos = (entrada.fotos ?? []).map((f) => ({ ...f, clave: f.clave || crypto.randomUUID() }))
    await actualizar({ estado: 'subiendo', error: '', rechazada: false, fotos })
    for (const foto of fotos.filter((f) => !f.id)) {
      foto.id = await enviar(() => subir(fotoDeDatos(foto.datos, foto.nombre), foto.nombre, foto.clave))
      await actualizar({ fotos }) // con señal débil, reintentar sigue desde la foto que falta
    }
    const cuerpo = {
      animal_id: entrada.animal_id,
      clave_idempotencia: entrada.clave,
      nota: entrada.nota,
      fecha: entrada.fecha === hoy() ? null : entrada.fecha,
      peso_real_kg: entrada.peso_real_kg || null,
      alimentacion: entrada.alimentacion || null,
    }
    if (fotos.length) cuerpo.fotos = fotos.map((f) => f.id)
    else cuerpo.motivo_sin_foto = entrada.motivo_sin_foto
    await enviar(() => pedir('/api/bitacoras', JSON.stringify(cuerpo)))
    const restantes = await cambiarPendientes((lista) => lista.filter((p) => p.clave !== clave))
    window.dispatchEvent(new Event('pendientes-cambiados'))
    return restantes
  } catch (fallo) {
    await actualizar(esDeLaSesion(entrada)
      ? { estado: 'error', error: fallo.message, rechazada: sinRemedio(fallo) }
      : { estado: 'pendiente' }) // sube cuando vuelva a entrar quien la escribió
    window.dispatchEvent(new Event('pendientes-cambiados'))
    return pendientes()
  } finally {
    enCurso.delete(clave)
  }
}

export async function subirTodo(usuarioId, cuales = () => true) {
  const lista = (await pendientes()).filter((p) => esDe(p, usuarioId) && cuales(p))
  for (const entrada of lista) {
    try {
      await subirPendiente(entrada.clave, usuarioId)
    } catch {
      // Una entrada rara no debe frenar las demás
    }
  }
  return pendientes()
}

let ronda = null
let otraVez = false // algo se guardó o volvió la señal con una ronda en marcha

// Sin que nadie toque nada: una ronda a la vez y sin insistir con lo que el servidor ya rechazó
export function subirSola(usuarioId) {
  if (!navigator.onLine) return ronda
  otraVez = true
  ronda ??= darRondas(usuarioId).finally(() => { ronda = null })
  return ronda
}

async function darRondas(usuarioId) {
  while (otraVez) {
    otraVez = false
    await subirTodo(usuarioId, (p) => !p.rechazada)
  }
}
