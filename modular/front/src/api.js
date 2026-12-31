async function enviar(ruta, cuerpo, tipo, metodo) {
  let respuesta
  try {
    respuesta = await fetch(ruta, {
      method: metodo,
      headers: { ...(tipo && { 'Content-Type': tipo }), Authorization: `Bearer ${localStorage.getItem('token')}` },
      body: cuerpo,
    })
  } catch {
    throw Object.assign(new Error('No hay conexión. Revisa tu internet e inténtalo otra vez.'), { sinConexion: true })
  }
  if (respuesta.ok) return respuesta
  const datos = await respuesta.json().catch(() => ({})) // un fallo del servidor puede no venir en JSON
  const mensaje = datos.mensaje ?? 'El servidor tuvo un problema. Inténtalo otra vez.'
  const espera = Number(respuesta.headers?.get('Retry-After')) || 0 // segundos, cuando se llega a un límite
  throw Object.assign(new Error(mensaje), { estado: respuesta.status, espera })
}

export async function pedir(ruta, cuerpo, tipo = 'application/json', metodo = 'POST') {
  const respuesta = await enviar(ruta, cuerpo, tipo, metodo)
  return respuesta.json().catch(() => ({}))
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
