import Arete from '../atomos/Arete.jsx'
import Especie from '../atomos/Especie.jsx'
import Icono from '../atomos/Icono.jsx'
import { cuantos, especieDe, mayuscula } from '../../especies.js'
import { hoy } from '../../api.js'
import { Enlace } from '../../rutas.jsx'
import './ListaAnimales.css'

const corta = (vence) => new Date(`${vence}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' })

function Control({ vence, disponible }) {
  if (!disponible) return <span className="control-vacio">No disponible</span>
  if (!vence) return <span className="control-vacio">Sin programar</span>
  if (vence >= hoy()) return <span className="control-fecha">{vence === hoy() ? 'Hoy' : corta(vence)}</span>
  return <span className="control-vencido"><Icono nombre="aviso" tamano={17} /> Vencido</span>
}

const COLUMNAS = ['Arete', 'Nombre', 'Especie', 'Raza', 'Próximo control']
const COLUMNAS_DE_LOTES = ['Especie', 'Lote', 'Animales', 'Raza', 'Próximo control']

// Tarjetas en el teléfono y tabla en la computadora, con el mismo contenido.
// `controles` es el próximo recordatorio de cada animal, o null si no se pudieron leer
export default function ListaAnimales({ animales, controles }) {
  const columnas = animales.every((animal) => animal.lote) ? COLUMNAS_DE_LOTES : COLUMNAS
  return (
    <div className="lista-animales">
      <p className="lista-columnas" aria-hidden="true">
        {columnas.map((columna) => <span key={columna}>{columna}</span>)}
      </p>
      <ul>
        {animales.map((animal) => {
          const especie = mayuscula(especieDe(animal.especie).uno)
          return (
            <li key={animal.id}><Enlace a={`/animales/${animal.id}`} className="fila-animal">
              {animal.arete ? (
                <Arete numero={animal.arete} />
              ) : (
                <span className="fila-especie"><Especie id={animal.especie} /></span>
              )}
              <span className="fila-texto">
                <strong>{animal.nombre ?? animal.lote ?? 'Sin nombre'}</strong>
                <span className="fila-detalle">
                  {animal.lote ? cuantos(animal.cantidad, animal.especie) : [especie, animal.raza].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="fila-columna" aria-hidden="true">
                {animal.lote ? cuantos(animal.cantidad, animal.especie) : especie}
              </span>
              <span className="fila-columna" aria-hidden="true">{animal.raza ?? '—'}</span>
              <span className="fila-control"><Control vence={controles?.[animal.id]} disponible={controles} /></span>
              <Icono nombre="avanzar" tamano={20} />
            </Enlace></li>
          )
        })}
      </ul>
    </div>
  )
}
