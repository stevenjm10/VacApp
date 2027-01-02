import Icono from '../atomos/Icono.jsx'
import './Buscador.css'

export default function Buscador({ texto, alCambiar }) {
  return (
    <div className="buscador" role="search">
      <Icono nombre="buscar" tamano={23} />
      <input
        type="text" inputMode="search" autoComplete="off" value={texto} aria-label="Buscar por arete o nombre"
        placeholder="Buscar por arete o nombre" onChange={(evento) => alCambiar(evento.target.value)}
      />
      {texto && <button type="button" aria-label="Borrar búsqueda" onClick={() => alCambiar('')}>Borrar</button>}
    </div>
  )
}
