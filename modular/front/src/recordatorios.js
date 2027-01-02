import { useCallback, useEffect, useState } from 'react'
import { hoy, pedir } from './api.js'
import { pendientes } from './offline.js'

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

// Lo marcado sin conexión se ve marcado, aunque aún no haya subido
async function conLoMarcado(lista) {
  const marcados = Object.fromEntries((await pendientes())
    .filter(({ pedido }) => pedido?.ruta === '/api/recordatorios' && pedido.metodo === 'PATCH')
    .map(({ pedido }) => JSON.parse(pedido.cuerpo)).map(({ id, completado }) => [id, completado]))
  return lista.map((r) => (r.id in marcados ? { ...r, completado: marcados[r.id] } : r))
}

// Los recordatorios de la finca. Se leen otra vez al cambiar de pantalla y al guardar uno
export function useRecordatorios(ruta) {
  const [lista, setLista] = useState(null) // null: aún no llegan
  const [error, setError] = useState(null)

  const cargar = useCallback(
    () =>
      pedir('/api/recordatorios', undefined, undefined, 'GET')
        .then((datos) => conLoMarcado(Array.isArray(datos) ? datos : []))
        .then((datos) => {
          setLista(datos)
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
