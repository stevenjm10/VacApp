import { useImagen } from '../../imagen.js'
import './Qr.css'

// El QR del animal, para descargarlo o imprimirlo y pegarlo en el arete (VAC-12)
export default function Qr({ animal }) {
  const { imagen, error, reintentar } = useImagen(`/api/animales/${encodeURIComponent(animal.id)}/qr`)
  const nombre = [animal.arete ?? animal.lote, animal.nombre].filter(Boolean).join(' · ')

  if (error) {
    return (
      <div className="qr">
        <p role="alert">{error}</p>
        <button type="button" className="boton boton-borde" onClick={reintentar}>Intentar otra vez</button>
      </div>
    )
  }
  if (!imagen) return <p role="status">Cargando el código…</p>
  return (
    <div className="qr">
      <figure className="qr-etiqueta">
        <img src={imagen} alt={`Código QR de ${nombre}`} />
        <figcaption>{nombre}</figcaption>
      </figure>
      <a className="boton" href={imagen} download={`qr-${animal.arete ?? animal.lote}.png`}>Descargar</a>
      <button type="button" className="boton boton-borde" onClick={() => window.print()}>Imprimir</button>
    </div>
  )
}
