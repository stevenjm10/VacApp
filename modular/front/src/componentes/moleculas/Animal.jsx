import Arete from '../atomos/Arete.jsx'
import Especie from '../atomos/Especie.jsx'
import Icono from '../atomos/Icono.jsx'
import { describir } from '../../especies.js'
import './Animal.css'

// Identifica a un animal por su arete, o a un lote por su especie
export default function Animal({ animal, titulo, detalle = describir(animal), children }) {
  return (
    <span className="animal">
      {animal.arete ? (
        <Arete numero={animal.arete} />
      ) : (
        <span className="animal-simbolo">
          {animal.especie ? <Especie id={animal.especie} tamano={36} /> : <Icono nombre="animales" />}
        </span>
      )}
      <span className="animal-texto">
        <strong>{titulo ?? animal.nombre ?? animal.lote ?? 'Sin nombre'}</strong>
        {detalle && <span>{detalle}</span>}
        {children}
      </span>
    </span>
  )
}
