// Sube lo guardado en el teléfono cuando vuelve la señal (VAC-31, VAC-32)
import { useEffect, useState } from 'react'
import { hoy, pedir, subir } from './api.js'
import { cambiarPendientes, fotoDeDatos, leerFoto, pendientes } from './offline.js'

const enCurso = new Set() // en memoria: si la app se cierra a medias, se vuelve a intentar
export const estaSubiendo = (clave) => enCurso.has(clave)

function esDe(entrada, usuarioId) {
  return !usuarioId || entrada.usuario_id === usuarioId
}

// Envía un registro; sin conexión lo deja en espera y devuelve lo enviado con `enEspera`
export async function pedirODejar(titulo, ruta, cuerpo, metodo = 'POST') {
  try {
    return await pedir(ruta, cuerpo, undefined, metodo)
  } catch (fallo) {
    if (!fallo.sinConexion) throw fallo
    const entrada = {
      clave: crypto.randomUUID(), usuario_id: JSON.parse(localStorage.getItem('sesion'))?.usuario_id ?? null, nota: titulo, fecha: hoy(),
      pedido: { ruta, cuerpo, metodo }, estado: 'pendiente', error: '', creado_en: new Date().toISOString(),
    }
    await cambiarPendientes((lista) => [...lista, entrada])
    window.dispatchEvent(new Event('pendientes-cambiados'))
    return { ...JSON.parse(cuerpo), enEspera: true }
  }
}

// Una grabación sin conexión. No sube sola: lo que se entienda de ella hay que revisarlo antes de guardar (RN-08)
export async function dejarGrabacion(audio, animalId) {
  const { clave, datos } = await leerFoto(audio)
  const entrada = {
    clave, usuario_id: JSON.parse(localStorage.getItem('sesion'))?.usuario_id ?? null, animal_id: animalId ?? null,
    nota: 'Grabación por revisar', fecha: hoy(), audio: datos, estado: 'pendiente', error: '', creado_en: new Date().toISOString(),
  }
  await cambiarPendientes((lista) => [...lista, entrada])
  window.dispatchEvent(new Event('pendientes-cambiados'))
}

export async function descartarPendiente(clave) {
  await cambiarPendientes((lista) => lista.filter((p) => p.clave !== clave))
  window.dispatchEvent(new Event('pendientes-cambiados'))
}

// Cuántos registros de esta persona faltan por subir
export function usePorSubir(usuarioId) {
  const [cuantos, setCuantos] = useState(0)
  useEffect(() => {
    const contar = () => pendientes()
      .then((lista) => setCuantos(lista.filter((p) => esDe(p, usuarioId) && !estaSubiendo(p.clave)).length))
      .catch(() => setCuantos(0))
    void contar()
    window.addEventListener('pendientes-cambiados', contar)
    window.addEventListener('online', contar)
    return () => {
      window.removeEventListener('pendientes-cambiados', contar)
      window.removeEventListener('online', contar)
    }
  }, [usuarioId])
  return cuantos
}

// El registro de animales no lleva clave: si la respuesta se perdió, el animal ya está y no se repite
const DATOS_DEL_ANIMAL = ['especie', 'arete', 'lote', 'nombre', 'cantidad']
const limpio = (valor) => String(valor ?? '').trim().toUpperCase()
async function yaRegistrado(animal) {
  const lista = await pedir('/api/animales', undefined, undefined, 'GET')
  return lista.some((otro) => DATOS_DEL_ANIMAL.every((dato) => limpio(otro[dato]) === limpio(animal[dato])))
}

// Dos lotes distintos sí pueden tener los mismos datos: eso lo decide la persona. Un arete no se repite
async function subirPedido({ ruta, cuerpo, metodo }, esOtroLote) {
  if (ruta === '/api/animales' && !esOtroLote && await yaRegistrado(JSON.parse(cuerpo))) {
    if (JSON.parse(cuerpo).arete) return
    throw Object.assign(new Error('Ya hay un lote con estos datos. Si es otro, toca «Subir ahora»; si es el mismo, descártalo.'), { estado: 409, loteIgual: true })
  }
  await pedir(ruta, cuerpo, undefined, metodo)
}

function cuerpoDe(entrada, fotos) {
  return {
    animal_id: entrada.animal_id,
    clave_idempotencia: entrada.clave,
    nota: entrada.nota,
    fecha: entrada.fecha === hoy() ? null : entrada.fecha,
    peso_real_kg: entrada.peso_real_kg || null,
    alimentacion: entrada.alimentacion || null,
    ...(fotos.length ? { fotos: fotos.map((f) => f.id) } : { motivo_sin_foto: entrada.motivo_sin_foto }),
  }
}

// Mientras se sube puede salir quien la escribió y entrar otra persona: no debe quedar a nombre de ella
function esDeLaSesion(entrada) {
  const sesion = JSON.parse(localStorage.getItem('sesion'))
  return !sesion || esDe(entrada, sesion.usuario_id)
}

// Un 4xx no se arregla repitiendo, salvo la sesión vencida, la espera agotada y el límite de pedidos
const sinRemedio = ({ estado }) => estado >= 400 && estado < 500 && ![401, 408, 429].includes(estado)

export async function subirPendiente(clave, usuarioId, esOtroLote) {
  const lista = await pendientes()
  const entrada = lista.find((p) => p.clave === clave && esDe(p, usuarioId))
  if (!entrada || entrada.audio || enCurso.has(clave)) return lista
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
    if (entrada.pedido) await enviar(() => subirPedido(entrada.pedido, esOtroLote))
    else await enviar(() => pedir('/api/bitacoras', JSON.stringify(cuerpoDe(entrada, fotos))))
    const restantes = await cambiarPendientes((lista) => lista.filter((p) => p.clave !== clave))
    window.dispatchEvent(new Event('pendientes-cambiados'))
    return restantes
  } catch (fallo) {
    await actualizar(esDeLaSesion(entrada)
      ? { estado: 'error', error: fallo.message, rechazada: sinRemedio(fallo), loteIgual: Boolean(fallo.loteIgual) }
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
