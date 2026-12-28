import './Arete.css'

// La placa amarilla de un animal con arete. Si el número es largo, la placa se ensancha: nunca se recorta
export default function Arete({ numero }) {
  const largo = numero.length
  return (
    <span className={`arete ${largo > 5 ? 'arete-ancho' : ''}`} data-largo={largo}>
      <svg viewBox="0 0 46.3 54.9" aria-hidden="true">
        <path d="M15.43 7.71a7.71 7.71 0 0 1 15.43 0v2.58c0 2.57 1.71 4.28 4.28 5.14l6 2.14a7.71 7.71 0 0 1 5.15 7.29v21.43a8.57 8.57 0 0 1-8.58 8.57H8.57A8.57 8.57 0 0 1 0 46.29V24.86a7.71 7.71 0 0 1 5.14-7.29l6-2.14c2.57-.86 4.29-2.57 4.29-5.14z" />
        <circle cx="23.7" cy="7.7" r="3.4" />
      </svg>
      <span className="arete-numero">
        <span className="solo-lector">Arete </span>
        {numero}
      </span>
    </span>
  )
}
