export async function pedir(ruta, cuerpo, tipo = 'application/json', metodo = 'POST') {
  let respuesta
  try {
    respuesta = await fetch(ruta, {
      method: metodo,
      headers: { 'Content-Type': tipo, Authorization: `Bearer ${localStorage.getItem('token')}` },
      body: cuerpo,
    })
  } catch {
    throw new Error('No hay conexión. Revisa tu internet e inténtalo otra vez.')
  }
  const datos = await respuesta.json().catch(() => ({})) // un fallo del servidor puede no venir en JSON
  if (!respuesta.ok) throw new Error(datos.mensaje ?? 'El servidor tuvo un problema. Inténtalo otra vez.')
  return datos
}

// AAAA-MM-DD en la hora del teléfono
export const hoy = () => new Date().toLocaleDateString('en-CA')
