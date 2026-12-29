import { useEffect, useRef, useState } from 'react'
import { hoy, subir } from '../../api.js'
import { AVISOS, esRecordatorio, falta, MAXIMO_FOTOS, TIPOS, tituloDe } from '../../dictado.js'
import { cadaCuanto, fechaLarga } from '../../historial.js'
import Campo from '../atomos/Campo.jsx'
import Icono from '../atomos/Icono.jsx'
import Animal from '../moleculas/Animal.jsx'
import './Propuesta.css'

const UNIDADES = { horas: 'horas', dias: 'días', semanas: 'semanas', meses: 'meses' }
const PESO_RARO = 1500 // kg: casi siempre es un número mal entendido

const nombreDe = (animal) => [animal.nombre, animal.arete, animal.lote].filter(Boolean).join(' · ')
const opciones = (lista) => Object.entries(lista).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)

// Lo entendido en pocas líneas, para revisar de un vistazo
function detalleDe(p) {
  if (esRecordatorio(p)) return [p.repetir_cantidad && cadaCuanto(Number(p.repetir_cantidad), p.repetir_unidad || 'dias')]
  if (!p.tipo) return [p.peso_real_kg && `${p.peso_real_kg} kg`, p.alimentacion && `Come: ${p.alimentacion}`]
  return [
    p.dosis || 'Dosis sin dato', p.frecuencia_unidad && cadaCuanto(Number(p.frecuencia_cantidad), p.frecuencia_unidad),
    p.fecha_fin && `hasta el ${fechaLarga(p.fecha_fin).toLowerCase()}`, p.indicado_por && `Indicó ${p.indicado_por}`,
  ]
}

// Una novedad, aplicación o recordatorio entendido del dictado, listo para corregir
// `cupo` es cuántas fotos más caben para ese animal en todo el dictado
export default function Propuesta({ propuesta: p, animales, motivo, bloqueada, cupo = MAXIMO_FOTOS, alCambiar }) {
  const vistas = useRef({}) // cada foto se muestra desde el teléfono, sin volver a descargarla
  useEffect(() => () => Object.values(vistas.current).forEach((vista) => URL.revokeObjectURL(vista)), [])
  const [errorFoto, setErrorFoto] = useState('')
  const [corrigiendo, setCorrigiendo] = useState(() => Boolean(falta(p, motivo))) // si falta algo, ya sale abierta
  const campo = (nombre) => ({ value: p[nombre], onChange: (evento) => alCambiar({ [nombre]: evento.target.value }) })
  const aviso = esRecordatorio(p)
  const candidato = p.candidatos.find((animal) => animal.id === p.animal_id)
  const titulo = `${aviso ? 'Recordatorio' : TIPOS[p.tipo]} · ${candidato ? nombreDe(candidato) : p.mencion || 'animal sin elegir'}`

  if (p.estado === 'guardado') return <p role="status" className="propuesta-linea"><Icono nombre="confirmar" /> Guardado: {titulo}</p>
  if (p.estado === 'descartado') {
    return (
      <p className="propuesta-linea">
        Descartado: {titulo} <button type="button" className="boton-texto" onClick={() => alCambiar({ estado: 'pendiente' })}>Deshacer</button>
      </p>
    )
  }

  async function adjuntar(evento) {
    const elegidas = [...(evento.target.files ?? [])]
    if (!elegidas.length) return
    setErrorFoto(elegidas.length > cupo ? `Solo caben ${MAXIMO_FOTOS} fotos por animal. Se agregaron las primeras.` : '')
    alCambiar({ subiendo: true }) // mientras sube no se puede guardar: la foto se perdería
    let fotos = p.fotos
    try {
      for (const archivo of elegidas.slice(0, cupo)) { // de una en una: si una falla, quedan las anteriores
        const id = await subir(archivo)
        vistas.current[id] = URL.createObjectURL(archivo)
        fotos = [...fotos, id]
        alCambiar({ fotos })
      }
    } catch (fallo) {
      setErrorFoto(fallo.message)
    }
    alCambiar({ subiendo: false })
  }

  const pendiente = falta(p, motivo)
  const detalle = detalleDe(p).filter(Boolean).join(' · ')
  const fecha = aviso ? p.vence : p.fecha
  return (
    <fieldset className="propuesta" disabled={bloqueada}>
      <legend className="solo-lector">{titulo}</legend>
      <div className="propuesta-animal">
        <Animal animal={candidato ? { ...candidato, ...animales[candidato.id] } : { nombre: p.mencion || 'Animal sin elegir' }} />
        <span className="etiqueta">{aviso ? 'Recordatorio' : TIPOS[p.tipo]}</span>
      </div>
      {corrigiendo ? (
        <div className="propuesta-campos">
          <Campo etiqueta="Animal" como="select" {...campo('animal_id')}>
            <option value="">¿Cuál animal es?</option>
            {p.candidatos.map((animal) => <option key={animal.id} value={animal.id}>{nombreDe(animal)}</option>)}
          </Campo>
          {aviso ? (
            <>
              <Campo etiqueta="Tipo" como="select" {...campo('tipo')}>{opciones(AVISOS)}</Campo>
              <Campo etiqueta="Fecha" type="date" {...campo('vence')} />
              <Campo etiqueta="Qué hacer" {...campo('descripcion')} />
              <Campo etiqueta="Repetir cada" type="number" inputMode="numeric" min="1" max="365" placeholder="No se repite" {...campo('repetir_cantidad')} />
              {p.repetir_cantidad !== '' && (
                <Campo etiqueta="Unidad" como="select" value={p.repetir_unidad || 'dias'} onChange={campo('repetir_unidad').onChange}>{opciones(UNIDADES).slice(1)}</Campo>
              )}
            </>
          ) : (
            <>
              {/* El peso y la alimentación solo caben en una observación */}
              <Campo etiqueta="Tipo" como="select" {...campo('tipo')} disabled={Boolean(p.peso_real_kg || p.alimentacion)}>{opciones(TIPOS)}</Campo>
              <Campo etiqueta="Fecha" type="date" max={hoy()} {...campo('fecha')} />
              {p.tipo ? (
                <>
                  <Campo etiqueta="Producto" {...campo('producto')} placeholder={p.fecha < hoy() ? 'Sin dato' : ''} />
                  <Campo etiqueta="Dosis" {...campo('dosis')} placeholder={p.fecha < hoy() ? 'Sin dato' : ''} />
                  {p.frecuencia_unidad && (
                    <>
                      <Campo etiqueta="Cada" type="number" inputMode="numeric" min="1" {...campo('frecuencia_cantidad')} />
                      <Campo etiqueta="Unidad" como="select" {...campo('frecuencia_unidad')}><option value="">Una sola vez</option>{opciones(UNIDADES)}</Campo>
                    </>
                  )}
                  {p.fecha_fin && <Campo etiqueta="Hasta" type="date" min={p.fecha} {...campo('fecha_fin')} />}
                  {p.indicado_por && <Campo etiqueta="Indicado por" {...campo('indicado_por')} />}
                </>
              ) : (
                <>
                  <Campo etiqueta="Peso (kg)" type="number" min="0" step="any" placeholder="Sin dato" {...campo('peso_real_kg')} />
                  <Campo etiqueta="Alimentación" placeholder="Sin dato" {...campo('alimentacion')} />
                </>
              )}
              <Campo etiqueta="Nota" como="textarea" rows="2" {...campo('nota')} />
            </>
          )}
        </div>
      ) : (
        <>
          <h2>{tituloDe(p)}</h2>
          <p className="propuesta-fecha"><Icono nombre="calendario" tamano={20} /> {fecha ? fechaLarga(fecha) : 'Falta la fecha'}</p>
          {detalle && <p>{detalle}</p>}
        </>
      )}
      {Number(p.peso_real_kg) > PESO_RARO && <p className="propuesta-aviso">{p.peso_real_kg} kg es mucho. Revisa el peso antes de guardar.</p>}
      {pendiente && <p className="propuesta-aviso"><Icono nombre="aviso" tamano={20} /> {pendiente}</p>}
      {(p.error || errorFoto) && <p role="alert" className="propuesta-error">{p.error || errorFoto}</p>}
      {p.fotos.length > 0 && (
        <ul className="propuesta-fotos">
          {p.fotos.map((id, n) => (
            <li key={id}>
              <img src={vistas.current[id]} alt={`Foto ${n + 1}`} />
              <button type="button" aria-label={`Quitar la foto ${n + 1}`} disabled={p.subiendo} onClick={() => alCambiar({ fotos: p.fotos.filter((otra) => otra !== id) })}><Icono nombre="cerrar" tamano={20} /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="propuesta-acciones">
        {!aviso && cupo > 0 && (
          <label className="boton-texto propuesta-foto">
            <Icono nombre="camara" tamano={20} /> {p.subiendo ? 'Subiendo foto…' : p.fotos.length ? 'Agregar otra foto' : `Foto ${p.tipo ? 'del envase' : 'del animal'}`}
            <input type="file" className="solo-lector" accept="image/jpeg,image/png,image/webp" multiple onChange={adjuntar} disabled={p.subiendo} />
          </label>
        )}
        <button type="button" className="boton-texto" aria-expanded={corrigiendo} onClick={() => setCorrigiendo(!corrigiendo)}>{corrigiendo ? 'Listo' : 'Corregir'}</button>
        <button type="button" className="boton-texto boton-peligro" onClick={() => alCambiar({ estado: 'descartado' })}>Descartar</button>
      </div>
    </fieldset>
  )
}
