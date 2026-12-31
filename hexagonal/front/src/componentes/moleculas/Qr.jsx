import { useImagen } from '../../imagen.js'
import Icono from '../atomos/Icono.jsx'
import './Qr.css'

// El QR del animal, para descargarlo o imprimirlo y pegarlo en el arete (VAC-12)
export default function Qr({ animal }) {
  const { imagen, error, sinConexion, reintentando, reintentar } = useImagen(`/api/animales/${encodeURIComponent(animal.id)}/qr`)
  const nombre = [animal.arete ?? animal.lote, animal.nombre].filter(Boolean).join(' · ')

  if (error || reintentando) {
    return (
      <div className="qr">
        {error && <p role="alert" className="qr-aviso"><Icono nombre={sinConexion ? 'sinconexion' : 'aviso'} />{error}</p>}
        {/* Es el mismo botón mientras reintenta, para no perder el foco del teclado */}
        <button type="button" className="boton boton-borde" aria-disabled={reintentando} onClick={reintentando ? undefined : reintentar}>
          {reintentando ? 'Intentando otra vez…' : 'Intentar otra vez'}
        </button>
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
      <div className="qr-acciones">
        <a className="boton" href={imagen} download={`qr-${animal.arete ?? animal.lote}.png`}>Descargar</a>
        <button type="button" className="boton boton-borde" onClick={() => window.print()}>Imprimir</button>
      </div>
    </div>
  )
}
