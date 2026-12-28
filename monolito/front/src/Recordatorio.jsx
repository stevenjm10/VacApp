import { useState } from 'react'
import Tarjeta from './Tarjeta.jsx'
import { pedir } from './api.js'
import { cadaCuanto } from './historial.js'
import Campo from './componentes/atomos/Campo.jsx'

export default function Recordatorio({ propuesta, ...resto }) {
  const [datos, setDatos] = useState({
    animal_id: propuesta.animal_id ?? '',
    tipo: propuesta.tipo,
    descripcion: propuesta.descripcion,
    vence: propuesta.vence ?? '',
    cada: propuesta.repetir_cantidad ?? '',
    unidad: propuesta.repetir_unidad ?? 'dias',
  })
  const campo = (nombre) => ({ value: datos[nombre], onChange: (evento) => setDatos({ ...datos, [nombre]: evento.target.value }) })
  const repite = datos.cada !== ''
  const cadaValido = Number(datos.cada) >= 1
  const faltan = [!datos.descripcion.trim() && 'qué hacer', !datos.vence && 'la fecha', repite && !cadaValido && 'cada cuánto se repite'].filter(Boolean)

  async function guardar() {
    const { animal_id, tipo, descripcion, vence, cada, unidad } = datos
    await pedir('/api/recordatorios', JSON.stringify({
      id: propuesta.clave, animal_id, tipo, descripcion, vence,
      repetir_cantidad: repite ? Number(cada) : null,
      repetir_unidad: repite ? unidad : null,
    }))
    window.dispatchEvent(new Event('recordatorio-guardado')) // la lista se recarga
  }

  return (
    <Tarjeta
      {...resto} propuesta={propuesta} animalId={datos.animal_id} alElegir={(animal_id) => setDatos({ ...datos, animal_id })}
      etiqueta="Recordatorio" titulo={datos.descripcion || 'Sin indicar'} dia={datos.vence}
      detalle={repite && cadaValido ? `Se repite ${cadaCuanto(Number(datos.cada), datos.unidad)}.` : 'No se repite.'}
      faltan={faltan} guardar={guardar} confirmar="Crear recordatorio" corregir="Editar tarea"
    >
      {(corrigiendo) => (
        <>
          {corrigiendo && (
            <>
              <Campo etiqueta="Tarea" {...campo('descripcion')} />
              <Campo etiqueta="Tipo" como="select" {...campo('tipo')}>
                <option value="VACUNA">Vacuna</option>
                <option value="DESPARASITANTE">Desparasitante</option>
                <option value="REFUERZO">Refuerzo</option>
                <option value="OTRO">Otro</option>
              </Campo>
            </>
          )}
          {(corrigiendo || !propuesta.vence) && <Campo etiqueta="Fecha del recordatorio" type="date" {...campo('vence')} />}
          {corrigiendo && (
            <div className="revision-pareja">
              <Campo etiqueta="Repetir cada" type="number" inputMode="numeric" min="1" max="365" {...campo('cada')} />
              <Campo etiqueta="Unidad" como="select" {...campo('unidad')}>
                <option value="dias">Días</option>
                <option value="semanas">Semanas</option>
                <option value="meses">Meses</option>
              </Campo>
            </div>
          )}
        </>
      )}
    </Tarjeta>
  )
}
