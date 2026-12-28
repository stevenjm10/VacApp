import { useState } from 'react'
import Tarjeta from './Tarjeta.jsx'
import { hoy, pedir, subir } from './api.js'
import Campo from './componentes/atomos/Campo.jsx'
import Icono from './componentes/atomos/Icono.jsx'

const TIPOS = { '': 'Nota', vacuna: 'Vacuna', medicamento: 'Medicamento', desparasitante: 'Desparasitante', vitamina: 'Vitamina' }

// Una novedad del dictado: aplicación (vacuna, medicamento…) o nota de bitácora
export default function Borrador({ propuesta, ...resto }) {
  const [datos, setDatos] = useState({
    animal_id: propuesta.animal_id ?? '',
    tipo: propuesta.tipo ?? '',
    producto: propuesta.producto ?? '',
    dosis: propuesta.dosis ?? '',
    nota: propuesta.nota,
    fotos: [],
    motivo_sin_foto: propuesta.motivo_sin_foto ?? '',
  })
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [errorFoto, setErrorFoto] = useState('')
  const [vacios] = useState({ producto: !datos.producto, dosis: !datos.dosis, nota: !datos.nota }) // el dictado no los dijo: se piden
  const campo = (nombre) => ({ value: datos[nombre], onChange: (evento) => setDatos({ ...datos, [nombre]: evento.target.value }) })
  const aplicacion = datos.tipo !== ''
  const vacio = (nombre) => !datos[nombre].trim()

  const faltan = [
    aplicacion && vacio('producto') && 'el producto',
    aplicacion && vacio('dosis') && 'la dosis',
    !aplicacion && vacio('nota') && 'la nota',
    subiendoFoto ? 'que termine de subir la foto' : !datos.fotos.length && vacio('motivo_sin_foto') && 'la foto o el motivo',
  ].filter(Boolean)

  async function seleccionarFoto(evento) {
    const archivo = evento.target.files?.[0]
    if (!archivo) return
    setErrorFoto('')
    setSubiendoFoto(true)
    try {
      const id = await subir(archivo)
      setDatos((anteriores) => ({ ...anteriores, fotos: [...anteriores.fotos, id], motivo_sin_foto: '' }))
    } catch (fallo) {
      setErrorFoto(fallo.message)
    } finally {
      setSubiendoFoto(false)
    }
  }

  async function guardar() {
    // Con la misma clave, reintentar no duplica el registro
    const comun = { animal_id: datos.animal_id, clave_idempotencia: propuesta.clave }
    if (datos.fotos.length) {
      comun.fotos = datos.fotos
    } else {
      comun.motivo_sin_foto = datos.motivo_sin_foto.trim()
    }
    // Si la propuesta nació de un dictado de voz, guardamos el dictado y lo vinculamos
    if (propuesta.referencia_audio) {
      const guardado = await pedir('/api/dictados', JSON.stringify({
        animal_id: datos.animal_id,
        referencia_audio: propuesta.referencia_audio,
        texto: propuesta.texto ?? datos.nota,
        clave_idempotencia: propuesta.clave,
      }))
      comun.dictado_id = guardado.dictado.id
    }
    if (aplicacion) {
      const { tipo, producto, dosis, nota } = datos
      await pedir('/api/tratamientos', JSON.stringify({ ...comun, tipo, producto, dosis, notas: nota, fecha_inicio: hoy() }))
    } else {
      await pedir('/api/bitacoras', JSON.stringify({ ...comun, nota: datos.nota }))
    }
  }

  return (
    <Tarjeta
      {...resto} propuesta={propuesta} animalId={datos.animal_id} alElegir={(animal_id) => setDatos({ ...datos, animal_id })}
      etiqueta={TIPOS[datos.tipo]} titulo={(aplicacion ? datos.producto : datos.nota) || 'Sin indicar'} dia={hoy()}
      detalle={aplicacion && [datos.dosis && `Dosis: ${datos.dosis}`, datos.nota].filter(Boolean).join(' · ')}
      faltan={faltan} guardar={guardar} confirmar="Confirmar y continuar" corregir="Corregir"
    >
      {(corrigiendo) => (
        <>
          {corrigiendo && (
            <Campo etiqueta="Tipo" como="select" {...campo('tipo')}>
              {Object.entries(TIPOS).map(([tipo, texto]) => <option key={tipo} value={tipo}>{tipo ? texto : 'Nota de bitácora'}</option>)}
            </Campo>
          )}
          {aplicacion && (corrigiendo || vacios.producto) && <Campo etiqueta="Producto" {...campo('producto')} />}
          {aplicacion && (corrigiendo || vacios.dosis) && <Campo etiqueta="Dosis" {...campo('dosis')} />}
          {(corrigiendo || (!aplicacion && vacios.nota)) && <Campo etiqueta="Nota" como="textarea" rows="2" {...campo('nota')} />}
          <label className="boton boton-borde revision-foto">
            <Icono nombre="camara" /> {subiendoFoto ? 'Subiendo foto…' : `Foto ${aplicacion ? 'del envase' : 'del animal'}`}
            <input type="file" className="solo-lector" accept="image/jpeg,image/png,image/webp" onChange={seleccionarFoto} disabled={subiendoFoto} />
          </label>
          {errorFoto && <p role="alert" className="revision-error">{errorFoto}</p>}
          {datos.fotos.length > 0
            ? <p role="status">Foto adjuntada ({datos.fotos.length})</p>
            : <Campo etiqueta="Motivo si no hay foto" {...campo('motivo_sin_foto')} />}
        </>
      )}
    </Tarjeta>
  )
}
