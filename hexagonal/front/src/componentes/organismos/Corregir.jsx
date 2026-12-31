import { useState } from 'react'
import { hoy, pedir } from '../../api.js'
import { TIPOS } from '../../dictado.js'
import { diaDe } from '../../historial.js'
import Campo from '../atomos/Campo.jsx'
import Icono from '../atomos/Icono.jsx'
import Aviso from '../moleculas/Aviso.jsx'
import Panel from '../moleculas/Panel.jsx'
import './Propuesta.css'

const SEXOS = { '': 'Sin indicar', hembra: 'Hembra', macho: 'Macho' }
const UNIDADES = { horas: 'horas', dias: 'días', semanas: 'semanas', meses: 'meses' }
const APLICADOS = Object.fromEntries(Object.entries(TIPOS).filter(([tipo]) => tipo)) // una aplicación no puede pasar a observación

// Lo que se puede corregir de cada cosa: [campo de la API, etiqueta, control]
function camposDe(ruta, registro) {
  const fecha = { type: 'date', required: true, max: hoy() }
  const nacimiento = ['nacimiento', 'Fecha de nacimiento', { type: 'date', max: hoy() }]
  if (ruta === 'bitacoras') {
    return [
      ['nota', 'Qué pasó', { como: 'textarea', rows: 3, required: true }],
      ['fecha', 'Fecha', fecha],
      ['peso_real_kg', 'Peso (kg)', { type: 'number', inputMode: 'decimal', step: 'any', min: '0.01', max: '99999' }],
      ['alimentacion', 'Alimentación', {}],
    ]
  }
  if (ruta === 'tratamientos') {
    return [
      ['producto', 'Producto', { required: true }],
      ['tipo', 'Tipo', { opciones: APLICADOS }],
      ['dosis', 'Dosis', { required: true }],
      ['fecha_inicio', 'Fecha', fecha],
      ['fecha_fin', 'Hasta', { type: 'date' }],
      ['frecuencia_cantidad', 'Repetir cada', { type: 'number', inputMode: 'numeric', min: '1', placeholder: 'Una sola vez' }],
      ['frecuencia_unidad', 'Unidad', { opciones: UNIDADES }],
      ['indicado_por', 'Indicado por', {}],
      ['notas', 'Nota', { como: 'textarea', rows: 2 }],
    ]
  }
  if (registro.lote) {
    return [
      ['lote', 'Nombre del lote', { required: true }],
      ['cantidad', 'Animales sin arete', { type: 'number', inputMode: 'numeric', min: '1', max: '1000000', required: true }],
      nacimiento,
    ]
  }
  return [
    ['arete', 'Arete', { required: true, autoComplete: 'off' }],
    ['nombre', 'Nombre', { autoComplete: 'off' }],
    ['raza', 'Raza', {}],
    ['sexo', 'Sexo', { opciones: SEXOS }],
    nacimiento,
  ]
}

function valoresDe(campos, registro) {
  const valores = Object.fromEntries(campos.map(([nombre]) => [nombre, String(registro[nombre] ?? '')]))
  if (valores.fecha) valores.fecha = diaDe(valores.fecha)
  return valores
}

// Corrige un animal, una novedad o una aplicación. La API guarda quién lo cambió y qué decía antes (VAC-69).
// Si otra persona cambió lo mismo, no lo pisa: muestra qué dice ahora y deja decidir (VAC-32)
export default function Corregir({ ruta, registro, titulo, alCerrar, alGuardar, alReleer }) {
  const campos = camposDe(ruta, registro)
  const [base, setBase] = useState(registro) // lo último que se leyó de la API
  const antes = valoresDe(campos, base)
  const [valores, setValores] = useState(antes)
  const [enviando, setEnviando] = useState(false)
  const [fallo, setFallo] = useState('')

  // Trae lo que hay ahora: lo que la persona no tocó se pone al día y lo que escribió se queda
  async function ponerAlDia(mensaje) {
    const nuevo = await alReleer()
    const ahora = valoresDe(campos, nuevo)
    const mios = campos.filter(([nombre]) => valores[nombre] !== antes[nombre])
    const pisados = mios.filter(([nombre]) => ahora[nombre] !== antes[nombre] && ahora[nombre] !== valores[nombre])
    const dicen = pisados.map(([nombre, etiqueta, { opciones }]) => `${etiqueta}: ahora dice «${opciones?.[ahora[nombre]] ?? (ahora[nombre] || 'sin dato')}».`)
    setBase(nuevo)
    setValores((escritos) => ({ ...ahora, ...Object.fromEntries(mios.map(([nombre]) => [nombre, escritos[nombre]])) }))
    setFallo([mensaje, ...dicen, 'Si guardas otra vez, queda lo tuyo.'].join(' '))
  }

  async function guardar(evento) {
    evento.preventDefault()
    const finales = { ...valores }
    if ('frecuencia_unidad' in finales) finales.frecuencia_unidad = finales.frecuencia_cantidad && (finales.frecuencia_unidad || 'dias')
    // Solo viaja lo que cambió; vacío borra el dato
    const cambios = Object.fromEntries(Object.entries(finales).filter(([nombre, valor]) => valor !== antes[nombre]).map(([nombre, valor]) => [nombre, valor || null]))
    if (!Object.keys(cambios).length) return alCerrar()
    setEnviando(true)
    setFallo('')
    try {
      const visto = Object.fromEntries(Object.keys(cambios).map((nombre) => [nombre, base[nombre] ?? null]))
      await pedir(`/api/${ruta}/${registro.id}`, JSON.stringify({ ...cambios, visto }), undefined, 'PATCH')
      await alGuardar()
      alCerrar()
    } catch (error) {
      setFallo(error.message)
      if (error.estado === 412) await ponerAlDia(error.message).catch(() => {}) // sin releer, la API lo vuelve a rechazar: nada se pisa
      setEnviando(false)
    }
  }

  return (
    <Panel etiqueta={titulo} alCerrar={alCerrar}>
      <h2>{titulo}</h2>
      <form className="propuesta-campos" onSubmit={guardar}>
        {campos.map(([nombre, etiqueta, { opciones, ...control }]) => (
          <Campo
            key={nombre} etiqueta={etiqueta} como={opciones && 'select'} {...control} value={valores[nombre] || (nombre === 'frecuencia_unidad' ? 'dias' : '')}
            disabled={nombre === 'frecuencia_unidad' && !valores.frecuencia_cantidad} min={nombre === 'fecha_fin' ? valores.fecha_inicio : control.min}
            onChange={(evento) => setValores({ ...valores, [nombre]: evento.target.value })}
          >
            {opciones && Object.entries(opciones).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </Campo>
        ))}
        <div className="corregir-acciones">
          {fallo && <Aviso titulo="No se guardó el cambio">{fallo}</Aviso>}
          <button type="submit" className="boton boton-grande" disabled={enviando}><Icono nombre="confirmar" /> {enviando ? 'Guardando…' : 'Guardar cambios'}</button>
          <button type="button" className="boton-texto" disabled={enviando} onClick={alCerrar}>Cancelar</button>
        </div>
      </form>
    </Panel>
  )
}
