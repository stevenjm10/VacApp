import { useEffect, useState } from 'react'
import { pedirImagen } from './api.js'

// Una imagen que solo se ve con la sesión: el QR o una foto
export function useImagen(ruta) {
  const [imagen, setImagen] = useState('')
  const [fallo, setFallo] = useState(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let direccion = ''
    let vigente = true // si cambia la ruta, la respuesta anterior ya no sirve
    setImagen('')
    setFallo(null)
    pedirImagen(ruta)
      .then((archivo) => {
        if (!vigente) return
        direccion = URL.createObjectURL(archivo)
        setImagen(direccion)
      })
      .catch((causa) => vigente && setFallo(causa))
    return () => {
      vigente = false
      if (direccion) URL.revokeObjectURL(direccion)
    }
  }, [ruta, intento])

  return {
    imagen,
    error: fallo?.message ?? '',
    sinConexion: Boolean(fallo?.sinConexion),
    reintentando: intento > 0 && !imagen && !fallo,
    reintentar: () => setIntento(intento + 1),
  }
}
