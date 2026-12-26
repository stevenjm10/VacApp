import { useState } from 'react'
import Tarjeta from './Tarjeta.jsx'
import { pedir } from './api.js'

const UNIDADES = { dias: 'días', semanas: 'semanas', meses: 'meses' }

export default function Recordatorio({ propuesta }) {
  const [datos, setDatos] = useState({
    animal_id: propuesta.animal_id ?? '',
    tipo: propuesta.tipo,
    descripcion: propuesta.descripcion,
    vence: propuesta.vence ?? '',
    cada: propuesta.repetir_cantidad ?? '',
    unidad: propuesta.repetir_unidad ?? 'dias',
  })
  const cambiar = (campo) => (evento) => setDatos({ ...datos, [campo]: evento.target.value })
  const repite = datos.cada !== ''
  const incompleto = !datos.descripcion.trim() || !datos.vence || (repite && !(Number(datos.cada) >= 1))
  const fecha = datos.vence
    ? new Date(`${datos.vence}T12:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })
    : 'falta la fecha'
  const repeticion = repite ? `se repite cada ${datos.cada} ${UNIDADES[datos.unidad]}` : 'no se repite'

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
      titulo={`Recordatorio · ${propuesta.mencion || 'animal sin nombrar'}`}
      propuesta={propuesta}
      animalId={datos.animal_id}
      onAnimal={(animal_id) => setDatos({ ...datos, animal_id })}
      incompleto={incompleto}
      guardar={guardar}
      resumen={`Recordatorio guardado: ${datos.descripcion} (${fecha}, ${repeticion})`}
    >
      <label>
        Tipo{' '}
        <select value={datos.tipo} onChange={cambiar('tipo')}>
          <option value="VACUNA">Vacuna</option>
          <option value="DESPARASITANTE">Desparasitante</option>
          <option value="REFUERZO">Refuerzo</option>
          <option value="OTRO">Otro</option>
        </select>
      </label>
      <label>
        Qué hacer <input value={datos.descripcion} onChange={cambiar('descripcion')} />
      </label>
      <label>
        Fecha <input type="date" value={datos.vence} onChange={cambiar('vence')} />
      </label>
      <label>
        Repetir cada <input type="number" min="1" max="365" value={datos.cada} onChange={cambiar('cada')} />
      </label>
      <label>
        Unidad{' '}
        <select value={datos.unidad} onChange={cambiar('unidad')}>
          <option value="dias">Días</option>
          <option value="semanas">Semanas</option>
          <option value="meses">Meses</option>
        </select>
      </label>
      <p>
        Vence: {fecha}; {repeticion}.
      </p>
    </Tarjeta>
  )
}
