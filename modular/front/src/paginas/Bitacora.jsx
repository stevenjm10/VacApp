import { useCallback, useEffect, useState } from 'react'
import { useAnimales } from '../animales.js'
import { hoy, pedir } from '../api.js'
import { armarHistorial, CATEGORIAS, contar, fechaLarga } from '../historial.js'
import { Enlace, ir, useRuta } from '../rutas.jsx'
import Campo from '../componentes/atomos/Campo.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Animal from '../componentes/moleculas/Animal.jsx'
import Cabecera from '../componentes/moleculas/Cabecera.jsx'
import Cargando from '../componentes/moleculas/Cargando.jsx'
import EntradaHistorial from '../componentes/moleculas/EntradaHistorial.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'
import Panel from '../componentes/moleculas/Panel.jsx'
import './Bitacora.css'

const { nacimiento: _, ...TIPOS } = CATEGORIAS // los nacimientos solo salen en la ficha
const SIN_ANIMAL = { nombre: 'Toda la finca' }

function masDias(dia, dias) {
  const fecha = new Date(`${dia}T12:00Z`)
  fecha.setUTCDate(fecha.getUTCDate() + dias)
  return fecha.toISOString().slice(0, 10)
}

// La API cuenta los días en UTC: lo anotado de noche en Ecuador cae en el siguiente. Se pide un día más y se recorta aquí
async function leer(desde, hasta) {
  const fechas = new URLSearchParams({ desde, hasta: masDias(hasta, 1) })
  const [{ tratamientos, bitacoras, tareas }, analisis] = await Promise.all(
    ['/api/reportes', '/api/analisis/bitacora'].map((ruta) => pedir(`${ruta}?${fechas}`, undefined, undefined, 'GET')),
  )
  const animalDe = Object.fromEntries([...tratamientos, ...bitacoras, ...tareas, ...analisis].map((registro) => [registro.id, registro.animal_id]))
  return armarHistorial({ animal: {}, tratamientos, novedades: bitacoras, tareas, analisis })
    .filter(({ dia }) => dia >= desde && dia <= hasta) // un tratamiento vigente pudo empezar antes
    .map((entrada) => ({ ...entrada, animal_id: animalDe[entrada.id] }))
}

export const descargarBitacora = () => leer(masDias(hoy(), -30), hoy()).catch(() => {})

// Para Excel en español: separa con punto y coma y lleva BOM por las tildes. El apóstrofo evita que un texto dictado se lea como fórmula
export function aCsv(filas) {
  const celda = (valor) => `"${String(valor ?? '').replace(/^(?=[=+\-@\t\r])/, "'").replaceAll('"', '""')}"`
  return `\uFEFF${filas.map((fila) => fila.map(celda).join(';')).join('\r\n')}\r\n`
}

function descargar(nombre, texto) {
  const direccion = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: direccion, download: nombre }).click()
  setTimeout(() => URL.revokeObjectURL(direccion), 1000) // algunos navegadores empiezan a leerlo después del clic
}

// Lo que se registró en la finca, día por día. Los filtros van en la dirección para no perderlos al volver (VAC-70)
export default function Bitacora() {
  const { parametros } = useRuta()
  const hasta = parametros.get('hasta') ?? hoy()
  const desde = parametros.get('desde') ?? masDias(hoy(), -30)
  const animalId = parametros.get('animal') ?? ''
  const tipo = parametros.get('tipo') ?? ''
  const animales = useAnimales()
  const [entradas, setEntradas] = useState(null)
  const [error, setError] = useState(null)
  const [abierta, setAbierta] = useState(null)
  const fechasMal = !desde || !hasta || desde > hasta

  const cargar = useCallback(() => {
    if (fechasMal) return undefined
    let vigente = true // si cambian las fechas, la respuesta anterior no debe mostrarse
    setEntradas(null)
    setError(null)
    leer(desde, hasta).then((lista) => vigente && setEntradas(lista)).catch((fallo) => vigente && setError(fallo))
    return () => {
      vigente = false
    }
  }, [desde, hasta, fechasMal])
  useEffect(cargar, [cargar])

  const filtro = (nombre, valor) => ({
    value: valor,
    onChange: (evento) => {
      const nuevos = new URLSearchParams(parametros)
      nuevos.set(nombre, evento.target.value)
      ir(`/bitacora?${nuevos}`, { reemplazar: true })
    },
  })
  const animalDe = (entrada) => (entrada.animal_id ? animales[entrada.animal_id] ?? {} : SIN_ANIMAL)

  const nombre = (animal) => animal.nombre ?? animal.lote ?? 'Sin nombre'

  function descargarReporte(visibles) {
    descargar(`vacapp-reporte-${desde}-a-${hasta}.csv`, aCsv([
      ['Fecha', 'Animal', 'Arete', 'Tipo', 'Registro', 'Detalle'],
      ...visibles.map((e) => [e.dia, nombre(animalDe(e)), animalDe(e).arete, CATEGORIAS[e.categoria][0], e.titulo, e.detalle]),
    ]))
  }

  function contenido() {
    if (fechasMal) return <Estado titulo="Revisa las fechas">La fecha «Desde» no puede ser posterior a «Hasta».</Estado>
    if (error) {
      return (
        <Estado
          role="alert" titulo="No pudimos cargar la bitácora"
          dibujo={<span className="estado-circulo"><Icono nombre={error.sinConexion ? 'sinconexion' : 'aviso'} tamano={40} /></span>}
          accion={<button type="button" className="boton" onClick={cargar}>Intentar otra vez</button>}
        >
          {error.message}
        </Estado>
      )
    }
    if (!entradas) return <Cargando texto="Cargando la bitácora…" />
    const visibles = entradas.filter((e) => (!animalId || e.animal_id === animalId) && (!tipo || e.categoria === tipo))
    if (!visibles.length) {
      return (
        <Estado
          titulo="No hay registros" dibujo={<span className="estado-circulo"><Icono nombre="bitacora" tamano={40} /></span>}
          accion={<Enlace a="/dictar?grabar" className="boton"><Icono nombre="microfono" /> Grabar dictado</Enlace>}
        >
          {entradas.length ? 'Prueba con otro animal u otro tipo.' : 'No se anotó nada entre estas fechas.'}
        </Estado>
      )
    }
    return (
      <>
        <div className="bitacora-total">
          <p role="status">{contar(visibles.length, 'registro', 'registros')}</p>
          <button type="button" className="boton-texto" onClick={() => descargarReporte(visibles)}>Descargar reporte</button>
        </div>
        {[...new Set(visibles.map(({ dia }) => dia))].map((dia) => (
          <section key={dia} className="bitacora-dia">
            <h2><time dateTime={dia}>{fechaLarga(dia)}{dia.slice(0, 4) !== hoy().slice(0, 4) && ` de ${dia.slice(0, 4)}`}</time></h2>
            {visibles.filter((e) => e.dia === dia).map((entrada) => (
              <button key={entrada.id} type="button" className="tarjeta-enlace bitacora-fila" onClick={() => setAbierta(entrada)}>
                <Animal animal={animalDe(entrada)} detalle={entrada.titulo}>
                  <span className={`categoria categoria-${entrada.categoria}`}>{CATEGORIAS[entrada.categoria][0]}</span>
                </Animal>
                <Icono nombre="avanzar" />
              </button>
            ))}
          </section>
        ))}
      </>
    )
  }

  return (
    <main className="bitacora">
      <Cabecera titulo="Bitácora" detalle="Lo que se registró en la finca" />
      <div className="bitacora-filtros">
        <Campo etiqueta="Desde" type="date" max={hasta || hoy()} {...filtro('desde', desde)} />
        <Campo etiqueta="Hasta" type="date" min={desde} max={hoy()} {...filtro('hasta', hasta)} />
        <Campo etiqueta="Animal" como="select" {...filtro('animal', animalId)}>
          <option value="">Todos</option>
          {Object.values(animales).map((animal) => <option key={animal.id} value={animal.id}>{[nombre(animal), animal.arete].filter(Boolean).join(' · ')}</option>)}
        </Campo>
        <Campo etiqueta="Tipo" como="select" {...filtro('tipo', tipo)}>
          <option value="">Todos</option>
          {Object.entries(TIPOS).map(([clave, [, varios]]) => <option key={clave} value={clave}>{varios}</option>)}
        </Campo>
      </div>
      {contenido()}
      {abierta && (
        <Panel etiqueta="Detalle del registro" alCerrar={() => setAbierta(null)}>
          <h2>{nombre(animalDe(abierta))}</h2>
          <ul className="bitacora-detalle"><EntradaHistorial entrada={abierta} /></ul>
          {abierta.animal_id && <Enlace a={`/animales/${abierta.animal_id}`} className="boton boton-grande">Ver su ficha</Enlace>}
          <button type="button" className="boton-texto" onClick={() => setAbierta(null)}>Cerrar</button>
        </Panel>
      )}
    </main>
  )
}
