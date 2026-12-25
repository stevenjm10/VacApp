import './Cargando.css'

// Las filas solo reservan el espacio; lo que se está cargando lo dice el texto (RNF-09)
export default function Cargando({ texto, filas = 4 }) {
  return (
    <>
      <p className="cargando-texto" role="status">{texto}</p>
      <div className="cargando" aria-hidden="true">
        {Array.from({ length: filas }, (_, fila) => <div key={fila}><span /><span /></div>)}
      </div>
    </>
  )
}
