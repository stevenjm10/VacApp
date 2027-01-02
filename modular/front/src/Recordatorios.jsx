import { useState } from 'react'
import { useAnimales } from './animales.js'
import { hoy } from './api.js'
import { cadaCuanto, cuandoVence, fechaLarga } from './historial.js'
import { agrupar } from './recordatorios.js'
import { pedirODejar } from './sincronizar.js'
import { Enlace, useRuta, volver } from './rutas.jsx'
import Icono from './componentes/atomos/Icono.jsx'
import Animal from './componentes/moleculas/Animal.jsx'
import Aviso from './componentes/moleculas/Aviso.jsx'
import Cabecera from './componentes/moleculas/Cabecera.jsx'
import Cargando from './componentes/moleculas/Cargando.jsx'
import AvisosPush from './componentes/moleculas/AvisosPush.jsx'
import Estado from './componentes/moleculas/Estado.jsx'
import FilaRecordatorio from './componentes/moleculas/FilaRecordatorio.jsx'
import Panel from './componentes/moleculas/Panel.jsx'
import Aplicado, { seAplica } from './componentes/organismos/Aplicado.jsx'
import './Recordatorios.css'

const VACIOS = { Vencidos: 'No tienes recordatorios vencidos.', Hoy: 'No quedan recordatorios para hoy.', Próximos: 'No tienes próximos recordatorios.' }

// Los controles de la finca y el detalle de uno: `?ver=` lleva su id (VAC-17)
export default function Recordatorios({ lista, error, cargar }) {
  const abierto = useRuta().parametros.get('ver')
  const animales = useAnimales()
  const elegido = lista?.find(({ id }) => id === abierto)
  const cerrar = () => volver('/recordatorios')

  function contenido() {
    if (error && !lista) {
      return (
        <Estado
          role="alert" titulo="No pudimos cargar tus recordatorios"
          dibujo={<span className="estado-circulo"><Icono nombre={error.sinConexion ? 'sinconexion' : 'aviso'} tamano={40} /></span>}
          accion={<button type="button" className="boton" onClick={cargar}>Intentar otra vez</button>}
        >
          {error.message}
        </Estado>
      )
    }
    if (!lista) return <Cargando texto="Cargando tus recordatorios…" />
    if (!lista.length) {
      return (
        <Estado
          titulo="Aún no tienes recordatorios" dibujo={<span className="estado-circulo"><Icono nombre="recordatorios" tamano={40} /></span>}
          accion={<Enlace a="/dictar?grabar" className="boton"><Icono nombre="microfono" /> Grabar dictado</Enlace>}
        >
          Dicta lo que hay que hacer y cuándo. Por ejemplo: «el viernes reviso a Luna».
        </Estado>
      )
    }
    const otros = lista.filter((r) => r !== elegido && !r.completado)
    return (
      <div className="recordatorios-columnas" data-detalle={elegido ? true : undefined}>
        {elegido && (
          <>
            <Detalle key={elegido.id} recordatorio={elegido} animal={animales[elegido.animal_id]} alCerrar={cerrar} cargar={cargar} />
            <section className="recordatorios-otros grupo-recordatorios">
              <h2>Otros recordatorios</h2>
              {otros.length ? otros.slice(0, 4).map(fila) : <p>No tienes otros pendientes.</p>}
            </section>
          </>
        )}
        <div className="recordatorios-grupos">
          <div>{grupo('Vencidos')}{grupo('Hoy')}</div>
          <div>{grupo('Próximos')}{grupo('Completados')}</div>
        </div>
      </div>
    )
  }

  const fila = (r) => <FilaRecordatorio key={r.id} recordatorio={r} animal={animales[r.animal_id]} />

  function grupo(titulo) {
    const suyos = agrupar(lista).find(([nombre]) => nombre === titulo)?.[1]
    if (!suyos && titulo === 'Completados') return null
    return (
      <section className="grupo-recordatorios" data-vencidos={(suyos && titulo === 'Vencidos') || undefined}>
        <h2>{suyos && titulo === 'Vencidos' && <Icono nombre="aviso" tamano={20} />} {titulo}</h2>
        {suyos ? suyos.map(fila) : <p>{VACIOS[titulo]}</p>}
      </section>
    )
  }

  return (
    <main className="recordatorios">
      <Cabecera titulo="Recordatorios" detalle={fechaLarga(hoy())} alVolver={elegido ? cerrar : undefined} />
      <AvisosPush />
      {error && lista && <Aviso titulo="La lista puede estar desactualizada">{error.message}</Aviso>}
      {contenido()}
    </main>
  )
}

// Hoja sobre la lista en el teléfono; en la computadora, una tarjeta junto a los otros
function Detalle({ recordatorio, animal = {}, alCerrar, cargar }) {
  const [enviando, setEnviando] = useState(false)
  const [fallo, setFallo] = useState('')
  const [aplicado, setAplicado] = useState('') // '', 'llenando', 'guardado' o 'espera'
  const { completado, descripcion, vence, repetir_cantidad, repetir_unidad } = recordatorio
  const deQuien = animal.nombre ?? animal.lote ?? recordatorio.animal

  async function marcar(completar) {
    setEnviando(true)
    setFallo('')
    try {
      await pedirODejar(`${completar ? 'Hecho' : 'Por hacer'}: ${descripcion}`, '/api/recordatorios', JSON.stringify({ id: recordatorio.id, completado: completar, hoy: hoy() }), 'PATCH')
      await cargar()
    } catch (error) {
      setFallo(error.message)
    }
    setEnviando(false)
  }

  return (
    <Panel etiqueta={descripcion} enPagina alCerrar={alCerrar}>
      <button type="button" className="detalle-cerrar" aria-label="Cerrar" onClick={alCerrar}><Icono nombre="cerrar" /></button>
      {completado ? (
        <div className="detalle-hecho" role="status">
          <span className="estado-circulo"><Icono nombre="confirmar" tamano={40} /></span>
          <h2>Recordatorio completado</h2>
          <p>«{descripcion}» quedó como hecho.</p>
          {aplicado === 'guardado' && <p>Lo aplicado ya está en la ficha de {deQuien}.</p>}
          {aplicado === 'espera' && <p>Lo aplicado se guardó en el teléfono y subirá a la ficha de {deQuien} con la conexión.</p>}
        </div>
      ) : (
        <>
          <Animal animal={animal} titulo={deQuien} detalle={animal.arete ? `Arete ${animal.arete}` : undefined} />
          <h2>{descripcion}</h2>
          <span className="etiqueta"><Icono nombre={vence < hoy() ? 'aviso' : 'calendario'} tamano={18} /> {cuandoVence(vence, hoy())}</span>
          <p>Programado para el {fechaLarga(vence).toLowerCase()}.</p>
          {repetir_cantidad && <p>Se repite {cadaCuanto(repetir_cantidad, repetir_unidad)}.</p>}
        </>
      )}
      {fallo && <Aviso titulo="No se guardó el cambio">{fallo}</Aviso>}
      {completado && aplicado === 'llenando' ? (
        <Aplicado recordatorio={recordatorio} alCerrar={() => setAplicado('')} alGuardar={(enEspera) => setAplicado(enEspera ? 'espera' : 'guardado')} />
      ) : completado ? (
        <>
          {seAplica(recordatorio) && !aplicado && (
            <button type="button" className="boton boton-grande" onClick={() => setAplicado('llenando')}><Icono nombre="agregar" /> Registrar lo aplicado</button>
          )}
          <button type="button" className="boton boton-grande boton-borde" onClick={alCerrar}>Volver a recordatorios</button>
          <button type="button" className="boton-texto" disabled={enviando} onClick={() => marcar(false)}>Deshacer</button>
        </>
      ) : (
        <button type="button" className="boton boton-grande" disabled={enviando} onClick={() => marcar(true)}>
          <Icono nombre="confirmar" /> {enviando ? 'Guardando…' : 'Marcar como completada'}
        </button>
      )}
      <Enlace a={`/animales/${recordatorio.animal_id}`} className={completado ? 'boton-texto' : 'boton boton-grande boton-borde'}>Ver ficha de {deQuien}</Enlace>
    </Panel>
  )
}
