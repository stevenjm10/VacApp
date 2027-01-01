import { useEffect, useState } from 'react'
import { pedir } from './api.js'
import { animalesGuardados, guardarAnimales } from './offline.js'

// Los animales de la finca por su id. Sin conexión muestra los ya descargados (VAC-31)
// `motivo`: cuando cambia, se piden otra vez
export function useAnimales(motivo) {
  const [animales, setAnimales] = useState({})
  useEffect(() => {
    let vigente = true
    let alDia = false // la lista guardada no debe pisar a la que ya llegó de la API
    animalesGuardados()
      .then((lista) => {
        if (vigente && !alDia && lista) setAnimales(Object.fromEntries(lista.map((animal) => [animal.id, animal])))
      })
      .catch(() => {})
    pedir('/api/animales', undefined, undefined, 'GET')
      .then((lista) => {
        alDia = true
        void guardarAnimales(lista)
        if (vigente) setAnimales(Object.fromEntries(lista.map((animal) => [animal.id, animal])))
      })
      .catch(() => {}) // sin señal se quedan los descargados
    return () => {
      vigente = false
    }
  }, [motivo])
  return animales
}
