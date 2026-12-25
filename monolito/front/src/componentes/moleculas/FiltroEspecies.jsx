import Especie from '../atomos/Especie.jsx'
import Icono from '../atomos/Icono.jsx'
import { ESPECIES, mayuscula } from '../../especies.js'
import './FiltroEspecies.css'

export default function FiltroEspecies({ elegida, alElegir }) {
  const opciones = [{ id: '', varios: 'todos' }, ...ESPECIES]
  return (
    <div className="filtro-especies" role="group" aria-label="Filtrar por especie">
      {opciones.map(({ id, varios }) => (
        <button
          key={id} type="button" aria-pressed={elegida === id}
          aria-label={mayuscula(varios)} title={mayuscula(varios)} onClick={() => alElegir(id)}
        >
          {id ? <Especie id={id} /> : 'Todos'}
          {elegida === id && <span className="filtro-marca"><Icono nombre="confirmar" tamano={14} /></span>}
        </button>
      ))}
    </div>
  )
}
