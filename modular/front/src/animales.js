import { useEffect, useState } from 'react'
import { pedir } from './api.js'
import { animalesGuardados, guardarAnimales } from './offline.js'

// Los animales de la finca por su id. Sin conexión muestra los ya descargados (VAC-31)
export function useAnimales() {
  const [animales, setAnimales] = useState({})
  useEffect(() => {
    let vigente = true
    animalesGuardados()
      .then((lista) => {
        if (vigente && lista) setAnimales(Object.fromEntries(lista.map((animal) => [animal.id, animal])))
      })
      .catch(() => {})
    pedir('/api/animales', undefined, undefined, 'GET')
      .then((lista) => {
        void guardarAnimales(lista)
        if (vigente) setAnimales(Object.fromEntries(lista.map((animal) => [animal.id, animal])))
      })
      .catch(() => {}) // sin señal se quedan los descargados
    return () => {
      vigente = false
    }
  }, [])
  return animales
}
