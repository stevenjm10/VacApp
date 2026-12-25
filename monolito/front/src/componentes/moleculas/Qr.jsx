import { useEffect, useState } from 'react'
import { pedirImagen } from '../../api.js'
import './Qr.css'

// El QR del animal, para descargarlo o imprimirlo y pegarlo en el arete (VAC-12)
export default function Qr({ animal }) {
  const [imagen, setImagen] = useState('')
  const [error, setError] = useState('')
  const [intento, setIntento] = useState(0)
  const nombre = [animal.arete ?? animal.lote, animal.nombre].filter(Boolean).join(' · ')

  useEffect(() => {
    let direccion = ''
    let vigente = true // si cambia el animal, la respuesta anterior ya no sirve
    setImagen('')
    setError('')
    pedirImagen(`/api/animales/${encodeURIComponent(animal.id)}/qr`)
      .then((archivo) => {
        if (!vigente) return
        direccion = URL.createObjectURL(archivo)
        setImagen(direccion)
      })
      .catch((fallo) => vigente && setError(fallo.message))
    return () => {
      vigente = false
      if (direccion) URL.revokeObjectURL(direccion)
    }
  }, [animal.id, intento])

  if (error) {
    return (
      <div className="qr">
        <p role="alert">{error}</p>
        <button type="button" className="boton boton-borde" onClick={() => setIntento(intento + 1)}>Intentar otra vez</button>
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
