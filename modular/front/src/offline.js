// Datos guardados en el teléfono para trabajar sin señal (VAC-31):
// - 'animales': la última lista descargada de la finca
// - 'pendientes': bitácoras con sus fotos que aún no subieron
// IndexedDB guarda fotos grandes; si no está disponible, se usa localStorage.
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

function claveLocal(nombre) {
  return `${BASE}:${nombre}`
}

function leerLocal(nombre) {
  try {
    const crudo = localStorage.getItem(claveLocal(nombre))
    if (!crudo) return null
    // Antes se guardaba JSON directo; ahora va codificado para no inyectar nada al leerlo
    try {
      return JSON.parse(decodeURIComponent(crudo))
    } catch {
      return JSON.parse(crudo)
    }
  } catch {
    return null
  }
}

function escribirLocal(nombre, valor) {
  try {
    localStorage.setItem(claveLocal(nombre), encodeURIComponent(JSON.stringify(valor)))
  } catch {
    // Sin almacenamiento disponible (por ejemplo, en una prueba): no romper la pantalla
  }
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
    return leerLocal(nombre)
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
    escribirLocal(nombre, valor)
  }
}

// El localStorage puede haber sido tocado por otra página: solo se aceptan los campos esperados
function pendientesDeLocal() {
  const guardado = leerLocal('pendientes')
  if (!Array.isArray(guardado)) return []
  return guardado
    .filter((p) => p && typeof p === 'object' && typeof p.clave === 'string' && typeof p.animal_id === 'string'
      && typeof p.nota === 'string' && typeof p.fecha === 'string')
    .map((p) => ({
      clave: p.clave,
      usuario_id: typeof p.usuario_id === 'string' ? p.usuario_id : null,
      animal_id: p.animal_id,
      nota: p.nota,
      fecha: p.fecha,
      motivo_sin_foto: typeof p.motivo_sin_foto === 'string' ? p.motivo_sin_foto : null,
      estado: typeof p.estado === 'string' ? p.estado : 'pendiente',
      error: typeof p.error === 'string' ? p.error : '',
      creado_en: typeof p.creado_en === 'string' ? p.creado_en : '',
      fotos: Array.isArray(p.fotos)
        ? p.fotos
          .filter((f) => f && typeof f.clave === 'string' && typeof f.datos === 'string' && typeof f.nombre === 'string')
          .map((f) => ({ clave: f.clave, datos: f.datos, nombre: f.nombre, tipo: typeof f.tipo === 'string' ? f.tipo : 'image/jpeg' }))
        : [],
    }))
}

// Lee y escribe en una sola transacción: si se anota y se sube a la vez, ninguna escritura pisa a la otra.
// Si el teléfono no puede guardar, falla: quien llama debe decirlo
export async function cambiarPendientes(cambio) {
  const db = await abrir().catch(() => null)
  if (!db) {
    const lista = cambio(pendientesDeLocal())
    localStorage.setItem(claveLocal('pendientes'), encodeURIComponent(JSON.stringify(lista)))
    return lista
  }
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
