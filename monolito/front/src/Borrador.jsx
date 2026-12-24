import { useState } from 'react'
import { pedir } from './api.js'

const nombreDe = (animal) => [animal.nombre, animal.arete, animal.lote].filter(Boolean).join(' · ')

export default function Borrador({ novedad }) {
  const [datos, setDatos] = useState({
    animal_id: novedad.animal_id ?? '',
    tipo: novedad.tipo ?? '',
    producto: novedad.producto ?? '',
    dosis: novedad.dosis ?? '',
    nota: novedad.nota,
    fotos: novedad.fotos ?? '',
    motivo_sin_foto: novedad.motivo_sin_foto ?? '',
  })
  const [estado, setEstado] = useState('pendiente') // pendiente, guardando, guardado o descartado
  const [error, setError] = useState('')
  const cambiar = (campo) => (evento) => setDatos({ ...datos, [campo]: evento.target.value })
  const aplicacion = datos.tipo !== ''
  const incompleto = !datos.animal_id || (aplicacion ? !datos.producto.trim() || !datos.dosis.trim() : !datos.nota.trim())

  async function confirmar() {
    setError('')
    setEstado('guardando')
    // Con la misma clave, reintentar no duplica el registro
    const comun = { animal_id: datos.animal_id, clave_idempotencia: novedad.clave }
    const fotos = datos.fotos.split(',').map((s) => s.trim()).filter(Boolean)
    if (fotos.length) comun.fotos = fotos
    if (datos.motivo_sin_foto.trim()) comun.motivo_sin_foto = datos.motivo_sin_foto.trim()
    try {
      // Si la propuesta nació de un dictado de voz, guardamos el dictado y lo vinculamos
      if (novedad.referencia_audio) {
        const guardado = await pedir('/api/dictados', JSON.stringify({
          animal_id: datos.animal_id,
          referencia_audio: novedad.referencia_audio,
          texto: novedad.texto ?? datos.nota,
          clave_idempotencia: novedad.clave,
        }))
        comun.dictado_id = guardado.dictado.id
      }
      if (aplicacion) {
        const hoy = new Date().toLocaleDateString('en-CA') // AAAA-MM-DD en la hora del teléfono
        const { tipo, producto, dosis, nota } = datos
        await pedir('/api/tratamientos', JSON.stringify({ ...comun, tipo, producto, dosis, notas: nota, fecha_inicio: hoy }))
      } else {
        await pedir('/api/bitacoras', JSON.stringify({ ...comun, nota: datos.nota }))
      }
      setEstado('guardado')
    } catch (fallo) {
      setError(fallo.message)
      setEstado('pendiente')
    }
  }

  if (estado === 'descartado') return null
  if (estado === 'guardado') return <p role="status">Guardado: {datos.nota}</p>

  return (
    <fieldset style={{ maxWidth: '24rem', margin: '1rem auto', display: 'grid', gap: '0.5rem' }}>
      <legend>{novedad.mencion || 'Animal sin nombrar'}</legend>
      <label>
        {novedad.animal_id ? 'Animal' : '¿Cuál animal es?'}{' '}
        <select value={datos.animal_id} onChange={cambiar('animal_id')}>
          <option value="">Elige un animal</option>
          {novedad.candidatos.map((animal) => (
            <option key={animal.id} value={animal.id}>
              {nombreDe(animal)}
            </option>
          ))}
        </select>
      </label>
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
      <label>
        Fotos (ids separados por coma) <input value={datos.fotos} onChange={cambiar('fotos')} />
      </label>
      <label>
        Motivo si no hay foto <input value={datos.motivo_sin_foto} onChange={cambiar('motivo_sin_foto')} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="button" disabled={incompleto || estado === 'guardando'} onClick={confirmar}>
        Confirmar y guardar
      </button>
      <button type="button" onClick={() => setEstado('descartado')}>
        Descartar
      </button>
    </fieldset>
  )
}
