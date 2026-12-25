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
    fotos: [],
    motivo_sin_foto: novedad.motivo_sin_foto ?? 'Foto pendiente',
  })
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [errorFoto, setErrorFoto] = useState('')
  const cambiar = (campo) => (evento) => setDatos({ ...datos, [campo]: evento.target.value })
  const aplicacion = datos.tipo !== ''
  const sinEvidencia = !datos.fotos.length && !datos.motivo_sin_foto.trim()
  const incompleto = sinEvidencia
    || (aplicacion ? !datos.producto.trim() || !datos.dosis.trim() : !datos.nota.trim())

  async function seleccionarFoto(evento) {
    const archivo = evento.target.files?.[0]
    if (!archivo) return
    setErrorFoto('')
    setSubiendoFoto(true)
    try {
      const multipart = new FormData()
      multipart.append('archivo', archivo)
      multipart.append('clave_idempotencia', crypto.randomUUID())
      const respuesta = await fetch('/api/archivos', {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: multipart,
      })
      const subida = await respuesta.json()
      if (!respuesta.ok) throw new Error(subida.mensaje || 'No se pudo subir la foto')
      setDatos((anteriores) => ({ ...anteriores, fotos: [...anteriores.fotos, subida.id], motivo_sin_foto: '' }))
    } catch (fallo) {
      setErrorFoto(fallo.message)
    } finally {
      setSubiendoFoto(false)
    }
  }

  async function guardar() {
    // Con la misma clave, reintentar no duplica el registro
    const comun = { animal_id: datos.animal_id, clave_idempotencia: novedad.clave }
    if (datos.fotos.length) {
      comun.fotos = datos.fotos
    } else {
      comun.motivo_sin_foto = datos.motivo_sin_foto.trim() || 'Foto pendiente'
    }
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
      incompleto={incompleto || subiendoFoto}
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
      <label>
        Foto {aplicacion ? 'del envase' : 'del animal'}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={seleccionarFoto} disabled={subiendoFoto} />
      </label>
      {subiendoFoto && <p>Subiendo foto…</p>}
      {datos.fotos.length > 0 && <p>Foto adjuntada ({datos.fotos.length})</p>}
      {errorFoto && <p role="alert">{errorFoto}</p>}
      <label>
        Motivo si no hay foto
        <input
          value={datos.motivo_sin_foto}
          onChange={cambiar('motivo_sin_foto')}
          disabled={datos.fotos.length > 0}
        />
      </label>
    </Tarjeta>
  )
}
