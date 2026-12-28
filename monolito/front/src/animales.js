import { useEffect, useState } from 'react'
import { pedir } from './api.js'

// Los animales de la finca por su id. Solo completan lo que se ve: si fallan, queda vacío
export function useAnimales() {
  const [animales, setAnimales] = useState({})
  useEffect(() => {
    let vigente = true
    pedir('/api/animales', undefined, undefined, 'GET')
      .then((lista) => vigente && setAnimales(Object.fromEntries(Array.from(lista, (animal) => [animal.id, animal]))))
      .catch(() => {})
    return () => {
      vigente = false
    }
  }, [])
  return animales
}
