import { useState } from 'react'
import Tarjeta from './Tarjeta.jsx'
import { hoy, pedir } from './api.js'

export default function Borrador({ novedad }) {
  const [datos, setDatos] = useState({
    animal_id: novedad.animal_id ?? '',
    tipo: novedad.tipo ?? '',
    producto: novedad.producto ?? '',
    dosis: novedad.dosis ?? '',
    nota: novedad.nota,
  })
  const cambiar = (campo) => (evento) => setDatos({ ...datos, [campo]: evento.target.value })
  const aplicacion = datos.tipo !== ''
  const incompleto = aplicacion ? !datos.producto.trim() || !datos.dosis.trim() : !datos.nota.trim()

  async function guardar() {
    // Con la misma clave, reintentar no duplica el registro
    const comun = { animal_id: datos.animal_id, clave_idempotencia: novedad.clave }
    if (aplicacion) {
      const { tipo, producto, dosis, nota } = datos
      await pedir('/api/tratamientos', JSON.stringify({ ...comun, tipo, producto, dosis, notas: nota, fecha_inicio: hoy() }))
    } else {
      await pedir('/api/bitacoras', JSON.stringify({ ...comun, nota: datos.nota }))
    }
  }

  return (
    <Tarjeta
      titulo={novedad.mencion || 'Animal sin nombrar'}
      propuesta={novedad}
      animalId={datos.animal_id}
      onAnimal={(animal_id) => setDatos({ ...datos, animal_id })}
      incompleto={incompleto}
      guardar={guardar}
      resumen={`Guardado: ${datos.nota}`}
    >
      <label>
        Tipo{' '}
        <select value={datos.tipo} onChange={cambiar('tipo')}>
          <option value="">Nota de bitácora</option>
          <option value="vacuna">Vacuna</option>
          <option value="medicamento">Medicamento</option>
          <option value="desparasitante">Desparasitante</option>
          <option value="vitamina">Vitamina</option>
        </select>
      </label>
      {aplicacion && (
        <>
          <label>
            Producto <input value={datos.producto} onChange={cambiar('producto')} />
          </label>
          <label>
            Dosis <input value={datos.dosis} onChange={cambiar('dosis')} />
          </label>
        </>
      )}
      <label>
        Nota <textarea value={datos.nota} onChange={cambiar('nota')} />
      </label>
    </Tarjeta>
  )
}
