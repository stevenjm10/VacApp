import { useEffect, useState } from 'react'
import { activar, desactivar, disponible, estado } from '../../push.js'
import Icono from '../atomos/Icono.jsx'

// Botón para activar o quitar los avisos a la hora del recordatorio (VAC-24)
export default function AvisosPush() {
  const [activos, setActivos] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState('')

  useEffect(() => {
    if (disponible()) estado().then(setActivos).catch(() => setActivos(false))
  }, [])

  async function cambiar() {
    setOcupado(true)
    setFallo('')
    try {
      setActivos(activos ? await desactivar() : await activar())
    } catch (error) {
      setFallo(error.message)
    }
    setOcupado(false)
  }

  if (!disponible()) return null
  return (
    <div className="avisos-push">
      <button type="button" className="boton-texto" disabled={ocupado} onClick={cambiar} aria-pressed={activos}>
        <Icono nombre={activos ? 'confirmar' : 'aviso'} tamano={18} />
        {activos ? 'Avisos activados' : 'Activar avisos'}
      </button>
      {fallo && <p role="alert">{fallo}</p>}
    </div>
  )
}
