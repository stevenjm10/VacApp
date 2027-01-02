import { useState } from 'react'
import { hoy, subir } from '../../api.js'
import { guardar, TIPOS } from '../../dictado.js'
import { pedirODejar } from '../../sincronizar.js'
import Campo from '../atomos/Campo.jsx'
import Icono from '../atomos/Icono.jsx'
import Aviso from '../moleculas/Aviso.jsx'
import './Propuesta.css'

const APLICA = { VACUNA: 'vacuna', REFUERZO: 'vacuna', DESPARASITANTE: 'desparasitante' }
export const seAplica = (recordatorio) => recordatorio.tipo in APLICA

// Lo que se puso al cumplir el recordatorio, para que quede en la ficha del animal (VAC-71)
export default function Aplicado({ recordatorio, alCerrar, alGuardar }) {
  const [datos, setDatos] = useState({ tipo: APLICA[recordatorio.tipo], producto: '', dosis: '', fecha: hoy(), nota: '', fotos: [] })
  const [ocupado, setOcupado] = useState('') // 'foto' o 'guardando'
  const [fallo, setFallo] = useState('')
  const campo = (nombre) => ({ value: datos[nombre], onChange: (evento) => setDatos({ ...datos, [nombre]: evento.target.value }) })

  async function intentar(tarea, accion) {
    setOcupado(tarea)
    setFallo('')
    try {
      await accion()
    } catch (error) {
      setFallo(error.estado === 409 ? 'Otra persona ya registró lo aplicado. Revísalo en la ficha.' : error.message)
    }
    setOcupado('')
  }

  function adjuntar(evento) {
    const archivo = evento.target.files?.[0]
    if (archivo) void intentar('foto', async () => {
      const id = await subir(archivo)
      setDatos((previos) => ({ ...previos, fotos: [...previos.fotos, id] }))
    })
  }

  function enviar(evento) {
    evento.preventDefault()
    void intentar('guardando', async () => {
      // El id del recordatorio es la clave: reintentar o volver a abrirlo no duplica la aplicación
      const dejar = (ruta, cuerpo) => pedirODejar(`Aplicado: ${datos.producto.trim()}`, ruta, cuerpo)
      const { producto, dosis, enEspera } = await guardar({ ...datos, animal_id: recordatorio.animal_id, clave: recordatorio.id }, 'Foto pendiente', dejar)
      if (producto !== datos.producto.trim() || dosis !== datos.dosis.trim()) throw new Error(`Ya se había registrado ${producto}, ${dosis}. Revísalo en la ficha.`)
      alGuardar(enEspera)
    })
  }

  return (
    <form className="propuesta-campos" onSubmit={enviar}>
      <Campo etiqueta="Producto" required autoComplete="off" {...campo('producto')} />
      <Campo etiqueta="Tipo" como="select" {...campo('tipo')}>
        {Object.entries(TIPOS).filter(([tipo]) => tipo).map(([tipo, texto]) => <option key={tipo} value={tipo}>{texto}</option>)}
      </Campo>
      <Campo etiqueta="Dosis" required autoComplete="off" {...campo('dosis')} />
      <Campo etiqueta="Fecha" type="date" required max={hoy()} {...campo('fecha')} />
      <Campo etiqueta="Nota (opcional)" {...campo('nota')} />
      <div className="aplicado-acciones">
        <label className="boton-texto propuesta-foto">
          <Icono nombre="camara" tamano={20} /> {ocupado === 'foto' ? 'Subiendo foto…' : datos.fotos.length ? `Foto adjuntada (${datos.fotos.length})` : 'Foto del envase (opcional)'}
          <input type="file" className="solo-lector" accept="image/jpeg,image/png,image/webp" onChange={adjuntar} disabled={Boolean(ocupado) || datos.fotos.length >= 10} />
        </label>
        {fallo && <Aviso titulo="No se registró">{fallo}</Aviso>}
        <button type="submit" className="boton boton-grande" disabled={Boolean(ocupado)}><Icono nombre="confirmar" /> {ocupado === 'guardando' ? 'Guardando…' : 'Guardar en la ficha'}</button>
        <button type="button" className="boton-texto" disabled={Boolean(ocupado)} onClick={alCerrar}>Ahora no</button>
      </div>
    </form>
  )
}
