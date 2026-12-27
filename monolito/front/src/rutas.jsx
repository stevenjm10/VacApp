import { useSyncExternalStore } from 'react'

// La dirección del navegador decide la pantalla: «atrás» y recargar funcionan sin otra librería
const CAMBIO = 'cambio-de-ruta'

function suscribir(avisar) {
  window.addEventListener('popstate', avisar)
  window.addEventListener(CAMBIO, avisar)
  return () => {
    window.removeEventListener('popstate', avisar)
    window.removeEventListener(CAMBIO, avisar)
  }
}

export function useRuta() {
  const direccion = useSyncExternalStore(suscribir, () => window.location.pathname + window.location.search)
  const { pathname, searchParams } = new URL(direccion, window.location.origin)
  return { ruta: pathname, parametros: searchParams }
}

export function ir(direccion, { reemplazar = false } = {}) {
  // Al reemplazar, lo que hay detrás no cambia: si se llegó por un enlace directo sigue siéndolo
  if (reemplazar) window.history.replaceState(window.history.state, '', direccion)
  else window.history.pushState({ interna: true }, '', direccion)
  window.dispatchEvent(new Event(CAMBIO))
  if (!reemplazar) window.scrollTo?.(0, 0)
}

// Vuelve a la pantalla anterior con sus filtros; si se llegó por un enlace directo, a la dirección dada
export function volver(direccion) {
  if (window.history.state?.interna) window.history.back()
  else ir(direccion)
}

export function Enlace({ a, children, ...resto }) {
  function abrir(evento) {
    if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.button !== 0) return // otra pestaña
    evento.preventDefault()
    ir(a)
  }
  return <a {...resto} href={a} onClick={abrir}>{children}</a>
}
