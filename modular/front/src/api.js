import { guardar, leer } from './offline.js'

const avisarConexion = (hay) => globalThis.window?.dispatchEvent(new CustomEvent('conexion', { detail: hay }))

async function enviar(ruta, cuerpo, tipo, metodo) {
  let respuesta
  try {
    respuesta = await fetch(ruta, {
      method: metodo,
      headers: { ...(tipo && { 'Content-Type': tipo }), Authorization: `Bearer ${localStorage.getItem('token')}` },
      body: cuerpo,
    })
  } catch {
    avisarConexion(false)
    throw Object.assign(new Error('No hay conexión. Revisa tu internet e inténtalo otra vez.'), { sinConexion: true })
  }
  if (respuesta.ok) {
    avisarConexion(true)
    return respuesta
  }
  const datos = await respuesta.json().catch(() => ({})) // un fallo del servidor puede no venir en JSON
  const sinConexion = respuesta.status >= 500 && !datos.mensaje // no contestó la API sino lo que está delante: está apagada
  avisarConexion(!sinConexion)
  const mensaje = datos.mensaje ?? 'El servidor tuvo un problema. Inténtalo otra vez.'
  const espera = Number(respuesta.headers?.get('Retry-After')) || 0 // segundos, cuando se llega a un límite
  throw Object.assign(new Error(mensaje), { estado: respuesta.status, espera, sinConexion })
}

export async function pedir(ruta, cuerpo, tipo = 'application/json', metodo = 'POST') {
  if (metodo === 'GET') return consultar(ruta)
  const respuesta = await enviar(ruta, cuerpo, tipo, metodo)
  return respuesta.json().catch(() => ({}))
}

// Lo que se ve con conexión queda en el teléfono, y sin ella se muestra eso. Las fechas no cuentan: cambian cada día
async function consultar(ruta) {
  const nombre = `leido:${ruta.replace(/(desde|hasta)=[^&]*&?/g, '')}`
  const token = localStorage.getItem('token')
  try {
    const datos = await (await enviar(ruta, undefined, 'application/json', 'GET')).json().catch(() => ({}))
    if (token === localStorage.getItem('token')) void guardar(nombre, datos) // si ya salió, no se deja nada suyo
    return datos
  } catch (fallo) {
    const guardado = fallo.sinConexion ? await leer(nombre) : null
    if (guardado === null) throw fallo
    return guardado
  }
}

// Una imagen protegida: <img src> no envía la sesión, por eso se pide aparte
export async function pedirImagen(ruta) {
  const respuesta = await enviar(ruta, undefined, 'application/json', 'GET')
  return respuesta.blob()
}

// Sube una foto o un audio y devuelve su id
export async function subir(archivo, nombre = archivo.name, clave = crypto.randomUUID()) {
  const cuerpo = new FormData()
  cuerpo.append('archivo', archivo, nombre)
  cuerpo.append('clave_idempotencia', clave)
  return (await pedir('/api/archivos', cuerpo, null)).id // sin tipo: el navegador pone el separador
}

// AAAA-MM-DD en la hora del teléfono
export const hoy = () => new Date().toLocaleDateString('en-CA')
