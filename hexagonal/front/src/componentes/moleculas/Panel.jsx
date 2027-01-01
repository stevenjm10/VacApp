import { useEffect, useRef } from 'react'
import './Panel.css'

// Ventana sobre la pantalla: sale de abajo en el teléfono y va al centro en la computadora.
// Con `enPagina`, en la computadora ocupa su lugar en la página y no tapa nada
export default function Panel({ etiqueta, enPagina = false, alCerrar, children }) {
  const ventana = useRef(null)

  useEffect(() => {
    const dialogo = ventana.current
    if (!dialogo.showModal) dialogo.setAttribute('open', '') // navegadores sin ventanas nativas
    else if (enPagina && window.matchMedia('(min-width: 1024px)').matches) dialogo.show()
    else dialogo.showModal()
  }, [enPagina])

  return (
    <dialog
      ref={ventana} className={`panel ${enPagina ? 'panel-en-pagina' : ''}`} aria-label={etiqueta} onClose={alCerrar}
      onClick={(evento) => evento.target === evento.currentTarget && alCerrar()} // tocar fuera también cierra
    >
      <div className="panel-contenido">{children}</div>
    </dialog>
  )
}
