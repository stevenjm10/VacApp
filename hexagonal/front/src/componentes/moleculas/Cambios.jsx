import { useEffect, useState } from 'react'
import { pedir } from '../../api.js'
import Icono from '../atomos/Icono.jsx'
import './Cambios.css'

const CAMPOS = {
  nombre: 'Nombre', especie: 'Especie', arete: 'Arete', lote: 'Lote', cantidad: 'Cantidad', raza: 'Raza',
  sexo: 'Sexo', nacimiento: 'Nacimiento', nota: 'Nota', peso_real_kg: 'Peso (kg)', alimentacion: 'Alimentación',
  fecha: 'Fecha', tipo: 'Tipo', producto: 'Producto', dosis: 'Dosis', frecuencia_cantidad: 'Cada cuánto',
  frecuencia_unidad: 'Unidad de frecuencia', fecha_inicio: 'Inicio', fecha_fin: 'Fin', indicado_por: 'Indicado por',
  notas: 'Notas',
}
const cuando = (fecha) => new Date(fecha).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })
const valor = (dato) => (dato === null || dato === '' ? 'sin dato' : String(dato))

// Se pide al tocar: en el campo los datos cuestan. `version` cambia al corregir algo y vuelve a leer
export default function Cambios({ animalId, version }) {
  const [abierto, setAbierto] = useState(false)
  const [lista, setLista] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!abierto) return undefined
    let vigente = true
    setError(null)
    pedir(`/api/animales/${encodeURIComponent(animalId)}/cambios`, undefined, undefined, 'GET')
      .then((datos) => vigente && setLista(datos))
      .catch((fallo) => vigente && setError(fallo.message))
    return () => {
      vigente = false
    }
  }, [abierto, animalId, version])

  return (
    <section className="cambios">
      <button type="button" className="tarjeta-enlace" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        <span className="tarjeta-icono"><Icono nombre="editar" /></span>
        <span><strong>Quién registró y cambió</strong><span>Persona, fecha y dato</span></span>
        <Icono nombre="avanzar" tamano={22} />
      </button>
      {abierto && error && <p role="alert">{error}</p>}
      {abierto && !error && !lista && <p role="status">Cargando…</p>}
      {abierto && !error && lista && (
        <ol className="cambios-lista">
          {lista.map((m, n) => (
            <li key={n}>
              <strong>{m.persona} {m.accion === 'REGISTRO' ? 'registró' : 'corrigió'}</strong>
              <span>{m.registro}</span>
              {Object.keys(m.despues).map((campo) => (
                <span key={campo}>{CAMPOS[campo] ?? campo}: {valor(m.antes[campo])} → {valor(m.despues[campo])}</span>
              ))}
              <time dateTime={m.fecha}>{cuando(m.fecha)}</time>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
