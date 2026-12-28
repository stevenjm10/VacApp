import { useState } from 'react'
import { hoy } from '../../api.js'
import { esRecordatorio, falta, subir } from '../../dictado.js'
import { diaYMes } from '../../historial.js'
import Icono from '../atomos/Icono.jsx'

const TIPOS = { '': 'Observación', vacuna: 'Vacuna', medicamento: 'Medicamento', desparasitante: 'Desparasitante', vitamina: 'Vitamina' }
const AVISOS = { VACUNA: 'Vacuna', DESPARASITANTE: 'Desparasitante', REFUERZO: 'Refuerzo', OTRO: 'Otro' }
const UNIDADES = { horas: 'horas', dias: 'días', semanas: 'semanas', meses: 'meses' }
const PESO_RARO = 1500 // kg: casi siempre es un número mal entendido

const nombreDe = (animal) => [animal.nombre, animal.arete, animal.lote].filter(Boolean).join(' · ')

const dia = (fecha) => fecha && diaYMes(fecha)

// Lo entendido en pocas líneas, para revisar de un vistazo
function resumir(p) {
  if (esRecordatorio(p)) {
    return [p.descripcion, dia(p.vence), p.repetir_cantidad && `cada ${p.repetir_cantidad} ${UNIDADES[p.repetir_unidad || 'dias']}`]
  }
  if (!p.tipo) return [dia(p.fecha), p.peso_real_kg && `${p.peso_real_kg} kg`, p.alimentacion && `Come: ${p.alimentacion}`, p.nota]
  return [
    p.producto || 'Producto sin dato', p.dosis || 'Dosis sin dato', dia(p.fecha),
    p.frecuencia_unidad && `cada ${p.frecuencia_cantidad} ${UNIDADES[p.frecuencia_unidad]}`, p.fecha_fin && `hasta el ${diaYMes(p.fecha_fin)}`,
    p.indicado_por && `Indicó ${p.indicado_por}`,
  ]
}

const opciones = (lista) => Object.entries(lista).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)

// Una novedad, aplicación o recordatorio entendido del dictado, listo para corregir
export default function Propuesta({ propuesta: p, motivo, bloqueada, alCambiar }) {
  const [subiendo, setSubiendo] = useState(false)
  const [errorFoto, setErrorFoto] = useState('')
  const [corrigiendo, setCorrigiendo] = useState(() => Boolean(falta(p, motivo))) // si falta algo, ya sale abierta
  const campo = (nombre) => ({ value: p[nombre], onChange: (evento) => alCambiar({ [nombre]: evento.target.value }) })
  const aviso = esRecordatorio(p)
  const elegido = p.candidatos.find((animal) => animal.id === p.animal_id)
  const titulo = `${aviso ? 'Recordatorio' : TIPOS[p.tipo]} · ${elegido ? nombreDe(elegido) : p.mencion || 'animal sin elegir'}`

  if (p.estado === 'guardado') return <p role="status" className="propuesta propuesta-guardada"><Icono nombre="confirmar" /> Guardado: {titulo}</p>
  if (p.estado === 'descartado') {
    return (
      <p className="propuesta propuesta-descartada">
        Descartado: {titulo} <button type="button" onClick={() => alCambiar({ estado: 'pendiente' })}>Deshacer</button>
      </p>
    )
  }

  async function adjuntar(evento) {
    const archivo = evento.target.files?.[0]
    if (!archivo) return
    setErrorFoto('')
    setSubiendo(true)
    try {
      alCambiar({ fotos: [...p.fotos, await subir(archivo, archivo.name)] })
    } catch (fallo) {
      setErrorFoto(fallo.message)
    }
    setSubiendo(false)
  }

  const pendiente = falta(p, motivo)
  return (
    <fieldset className="propuesta" disabled={bloqueada}>
      <legend>{titulo}</legend>
      {!corrigiendo && <p className="propuesta-ancha propuesta-resumen">{resumir(p).filter(Boolean).join(' · ')}</p>}
      {corrigiendo && (
        <label>
          Animal
          <select {...campo('animal_id')}>
            <option value="">¿Cuál animal es?</option>
            {p.candidatos.map((animal) => <option key={animal.id} value={animal.id}>{nombreDe(animal)}</option>)}
          </select>
        </label>
      )}
      {corrigiendo && (aviso ? (
        <>
          <label>Tipo <select {...campo('tipo')}>{opciones(AVISOS)}</select></label>
          <label>Qué hacer <input {...campo('descripcion')} /></label>
          <label>Fecha <input type="date" {...campo('vence')} /></label>
          <label>Repetir cada <input type="number" min="1" max="365" placeholder="No se repite" {...campo('repetir_cantidad')} /></label>
          {p.repetir_cantidad !== '' && (
            <label>Unidad <select value={p.repetir_unidad || 'dias'} onChange={campo('repetir_unidad').onChange}>{opciones(UNIDADES).slice(1)}</select></label>
          )}
        </>
      ) : (
        <>
          <label>
            Tipo
            {/* El peso y la alimentación solo caben en una observación */}
            <select {...campo('tipo')} disabled={Boolean(p.peso_real_kg || p.alimentacion)}>{opciones(TIPOS)}</select>
          </label>
          <label>Fecha <input type="date" max={hoy()} {...campo('fecha')} /></label>
          {p.tipo ? (
            <>
              <label>Producto <input {...campo('producto')} placeholder={p.fecha < hoy() ? 'Sin dato' : ''} /></label>
              <label>Dosis <input {...campo('dosis')} placeholder={p.fecha < hoy() ? 'Sin dato' : ''} /></label>
              {p.frecuencia_unidad && (
                <>
                  <label>Cada <input type="number" min="1" {...campo('frecuencia_cantidad')} /></label>
                  <label>Unidad <select {...campo('frecuencia_unidad')}><option value="">Una sola vez</option>{opciones(UNIDADES)}</select></label>
                </>
              )}
              {p.fecha_fin && <label>Hasta <input type="date" min={p.fecha} {...campo('fecha_fin')} /></label>}
              {p.indicado_por && <label>Indicado por <input {...campo('indicado_por')} /></label>}
            </>
          ) : (
            <>
              <label>Peso (kg) <input type="number" min="0" step="any" placeholder="Sin dato" {...campo('peso_real_kg')} /></label>
              <label>Alimentación <input placeholder="Sin dato" {...campo('alimentacion')} /></label>
            </>
          )}
          <label className="propuesta-ancha">Nota <textarea rows="2" {...campo('nota')} /></label>
        </>
      ))}
      {Number(p.peso_real_kg) > PESO_RARO && <p className="propuesta-aviso propuesta-ancha">{p.peso_real_kg} kg es mucho. Revisa el peso antes de guardar.</p>}
      {!aviso && (
        <label className="propuesta-foto propuesta-ancha">
          <Icono nombre="camara" /> {subiendo ? 'Subiendo foto…' : p.fotos.length ? `Foto adjuntada (${p.fotos.length})` : `Foto ${p.tipo ? 'del envase' : 'del animal'}`}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={adjuntar} disabled={subiendo} />
        </label>
      )}
      <button type="button" aria-expanded={corrigiendo} onClick={() => setCorrigiendo(!corrigiendo)}>{corrigiendo ? 'Listo' : 'Corregir'}</button>
      <button type="button" onClick={() => alCambiar({ estado: 'descartado' })}>Descartar</button>
      {pendiente && <p className="propuesta-aviso propuesta-ancha"><Icono nombre="aviso" tamano={20} /> {pendiente}</p>}
      {(p.error || errorFoto) && <p role="alert" className="propuesta-ancha">{p.error || errorFoto}</p>}
    </fieldset>
  )
}
