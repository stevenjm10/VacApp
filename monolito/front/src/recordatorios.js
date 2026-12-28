import { useCallback, useEffect, useState } from 'react'
import { hoy, pedir } from './api.js'

const GRUPOS = [
  ['Vencidos', (r, dia) => !r.completado && r.vence < dia],
  ['Hoy', (r, dia) => !r.completado && r.vence === dia],
  ['Próximos', (r, dia) => !r.completado && r.vence > dia],
  ['Completados', (r) => r.completado],
]

// [título, recordatorios] de cada grupo que tiene alguno
export function agrupar(lista) {
  const dia = hoy()
  return GRUPOS.map(([titulo, va]) => [titulo, lista.filter((r) => va(r, dia))]).filter(([, suyos]) => suyos.length)
}

// Los recordatorios de la finca. Se leen otra vez al cambiar de pantalla y al guardar uno
export function useRecordatorios(ruta) {
  const [lista, setLista] = useState(null) // null: aún no llegan
  const [error, setError] = useState(null)

  const cargar = useCallback(
    () =>
      pedir('/api/recordatorios', undefined, undefined, 'GET')
        .then((datos) => {
          setLista(Array.isArray(datos) ? datos : [])
          setError(null)
        })
        .catch(setError),
    [],
  )

  useEffect(() => {
    cargar()
    window.addEventListener('recordatorio-guardado', cargar)
    return () => window.removeEventListener('recordatorio-guardado', cargar)
  }, [cargar, ruta])

  return { lista, error, cargar }
}
