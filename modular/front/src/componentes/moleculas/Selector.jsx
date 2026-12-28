import './Selector.css'

// Alterna entre dos vistas o formularios; `elegida` es la posición de la opción activa
export default function Selector({ etiqueta, opciones, elegida, alElegir }) {
  return (
    <div className="selector" role="group" aria-label={etiqueta}>
      {opciones.map((opcion, posicion) => (
        <button key={opcion} type="button" aria-pressed={posicion === elegida} onClick={() => alElegir(posicion)}>{opcion}</button>
      ))}
    </div>
  )
}
