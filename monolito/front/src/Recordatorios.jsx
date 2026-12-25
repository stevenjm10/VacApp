import { useCallback, useEffect, useState } from 'react'
import { hoy, pedir } from './api.js'

const SECCIONES = [
  ['Vencidos', (r, dia) => !r.completado && r.vence < dia],
  ['De hoy', (r, dia) => !r.completado && r.vence === dia],
  ['Próximos', (r, dia) => !r.completado && r.vence > dia],
  ['Completados', (r) => r.completado],
]

const fecha = (vence) => new Date(`${vence}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' })

export default function Recordatorios() {
  const [lista, setLista] = useState([])
  const [error, setError] = useState('')

  const cargar = useCallback(
    () =>
      pedir('/api/recordatorios', undefined, undefined, 'GET')
        .then((datos) => {
          setLista(datos)
          setError('')
        })
        .catch((fallo) => setError(fallo.message)),
    [],
  )

  useEffect(() => {
    cargar().catch(() => {}) // cargar ya muestra sus errores
    window.addEventListener('recordatorio-guardado', cargar)
    return () => window.removeEventListener('recordatorio-guardado', cargar)
  }, [cargar])

  async function cambiar(recordatorio, completado) {
    try {
      const cuerpo = JSON.stringify({ completado, hoy: hoy() })
      await pedir(`/api/recordatorios/${encodeURIComponent(recordatorio.id)}`, cuerpo, undefined, 'PATCH')
      await cargar()
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  const dia = hoy()
  return (
    <section>
      <h2>Recordatorios</h2>
      {error && <p role="alert">{error}</p>}
      {SECCIONES.map(([titulo, va]) => (
        <div key={titulo}>
          <h3>{titulo}</h3>
          {!lista.some((r) => va(r, dia)) && <p>Nada aquí.</p>}
          {lista
            .filter((r) => va(r, dia))
            .map((r) => (
              <p key={r.id}>
                <strong>{r.animal}</strong>: {r.descripcion} ({fecha(r.vence)}){' '}
                <button type="button" onClick={() => cambiar(r, !r.completado)}>
                  {r.completado ? 'Deshacer' : 'Completar'}
                </button>
              </p>
            ))}
        </div>
      ))}
    </section>
  )
}
