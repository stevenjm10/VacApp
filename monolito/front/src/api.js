export async function pedir(ruta, cuerpo, tipo = 'application/json') {
  const respuesta = await fetch(ruta, {
    method: 'POST',
    headers: { 'Content-Type': tipo, Authorization: `Bearer ${localStorage.getItem('token')}` },
    body: cuerpo,
  })
  if (respuesta.status === 401) throw new Error('Inicia sesión para dictar.')
  const datos = await respuesta.json()
  if (!respuesta.ok) throw new Error(datos.mensaje)
  return datos
}

// AAAA-MM-DD en la hora del teléfono
export const hoy = () => new Date().toLocaleDateString('en-CA')
