import Icono from '../atomos/Icono.jsx'
import { hoy } from '../../api.js'
import { fechaLarga } from '../../historial.js'
import './Cabecera.css'

// Título de una pantalla de un solo paso. En la computadora añade la fecha
export default function Cabecera({ titulo, detalle, alVolver }) {
  return (
    <header className="cabecera">
      {alVolver && (
        <button type="button" className="volver" aria-label="Volver" onClick={alVolver}>
          <Icono nombre="volver" /> <span>Volver</span>
        </button>
      )}
      <h1>{titulo}</h1>
      {detalle && <p>{detalle}</p>}
      <span className="cabecera-fecha">{fechaLarga(hoy())}</span>
    </header>
  )
}
