// Datos guardados en el teléfono para trabajar sin señal (VAC-31):
// - 'animales': la última lista descargada de la finca
// - 'leido:…': lo último que contestó la API en cada consulta
// - 'pendientes': lo registrado que aún no subió, con sus fotos
// Van en IndexedDB, que admite fotos grandes.
const BASE = 'vacapp-offline'
const Version = 1

function abrir() {
  return new Promise((resolver, rechazar) => {
    if (!('indexedDB' in window)) return rechazar(new Error('sin IndexedDB'))
    const pedido = indexedDB.open(BASE, Version)
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('datos')
    pedido.onsuccess = () => resolver(pedido.result)
    pedido.onerror = () => rechazar(pedido.error)
  })
}

export async function leer(nombre) {
  try {
    const db = await abrir()
    return await new Promise((resolver, rechazar) => {
      const peticion = db.transaction('datos', 'readonly').objectStore('datos').get(nombre)
      peticion.onsuccess = () => resolver(peticion.result ?? null)
      peticion.onerror = () => rechazar(peticion.error)
    })
  } catch {
    return null
  }
}

export async function guardar(nombre, valor) {
  try {
    const db = await abrir()
    await new Promise((resolver, rechazar) => {
      const peticion = db.transaction('datos', 'readwrite').objectStore('datos').put(valor, nombre)
      peticion.onsuccess = () => resolver()
      peticion.onerror = () => rechazar(peticion.error)
    })
  } catch {
    // Sin almacenamiento la app sigue funcionando con señal
  }
}

// Lee y escribe en una sola transacción: si se anota y se sube a la vez, ninguna escritura pisa a la otra.
// Si el teléfono no puede guardar, falla: quien llama debe decirlo
export async function cambiarPendientes(cambio) {
  const db = await abrir()
  return new Promise((resolver, rechazar) => {
    const transaccion = db.transaction('datos', 'readwrite')
    const datos = transaccion.objectStore('datos')
    let lista
    datos.get('pendientes').onsuccess = ({ target }) => {
      lista = cambio(target.result ?? [])
      datos.put(lista, 'pendientes')
    }
    transaccion.oncomplete = () => { db.close(); resolver(lista) }
    transaccion.onabort = () => { db.close(); rechazar(transaccion.error ?? new Error('No se pudo guardar')) }
  })
}

// Al salir no quedan en el teléfono los datos de esa persona; lo pendiente sí, hasta que vuelva a entrar
export async function olvidarLoDescargado() {
  await guardarAnimales(null)
  try {
    const db = await abrir()
    db.transaction('datos', 'readwrite').objectStore('datos').delete(IDBKeyRange.bound('leido:', 'leido:\uffff'))
  } catch {
    // Sin almacenamiento no hay nada que borrar
  }
}

export const animalesGuardados = () => leer('animales')
export const guardarAnimales = (lista) => guardar('animales', lista)
export const pendientes = async () => (await leer('pendientes')) ?? []
export const guardarPendientes = (lista) => guardar('pendientes', lista)

// Una foto del teléfono se convierte en texto para poder guardarla junto a la bitácora
export function leerFoto(archivo) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader()
    lector.onload = () => resolver({ clave: crypto.randomUUID(), nombre: archivo.name, tipo: archivo.type, datos: lector.result })
    lector.onerror = () => rechazar(lector.error)
    lector.readAsDataURL(archivo)
  })
}

export function fotoDeDatos(datos, nombre = 'foto.jpg') {
  const [cabeza, base64] = datos.split(',')
  const tipo = /data:([^;]+)/.exec(cabeza)?.[1] || 'image/jpeg'
  const binario = atob(base64)
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0))
  return new File([bytes], nombre, { type: tipo })
}
