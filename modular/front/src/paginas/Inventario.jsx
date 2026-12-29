import { useCallback, useEffect, useState } from 'react'
import { pedir } from '../api.js'
import { ESPECIES, especieDe, mayuscula } from '../especies.js'
import { animalesGuardados, guardarAnimales as guardarCache } from '../offline.js'
import { Enlace, ir, useRuta } from '../rutas.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Buscador from '../componentes/moleculas/Buscador.jsx'
import CabeceraMarca from '../componentes/moleculas/CabeceraMarca.jsx'
import Cargando from '../componentes/moleculas/Cargando.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'
import FiltroEspecies from '../componentes/moleculas/FiltroEspecies.jsx'
import Selector from '../componentes/moleculas/Selector.jsx'
import ListaAnimales from '../componentes/organismos/ListaAnimales.jsx'
import './Inventario.css'

const leer = (ruta) => pedir(ruta, undefined, undefined, 'GET')

// «Lucía» y «lucia» son la misma búsqueda
const simple = (texto) => (texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

// El recordatorio pendiente más cercano de cada animal; la API ya los ordena por fecha
function proximos(recordatorios) {
  const controles = {}
  for (const { animal_id, vence, completado } of recordatorios) if (!completado) controles[animal_id] ??= vence
  return controles
}

function resumen(animales, titulo) {
  const lotes = animales.filter((animal) => animal.lote).length
  const sueltos = animales.length - lotes
  const partes = [sueltos && `${sueltos}`, lotes && `${lotes} ${lotes === 1 ? 'lote' : 'lotes'}`].filter(Boolean)
  return partes.length ? `${titulo} · ${partes.join(' y ')}` : 'Sin resultados'
}

export default function Inventario({ finca }) {
  const { parametros } = useRuta() // los filtros van en la dirección: al volver de una ficha siguen puestos
  const [animales, setAnimales] = useState(null)
  const [controles, setControles] = useState(null)
  const [error, setError] = useState(null)

  const cargar = useCallback(() => {
    setError(null)
    leer('/api/animales')
      .then((lista) => { setAnimales(lista); void guardarCache(lista) })
      .catch((fallo) => animalesGuardados().then((lista) => { // sin señal se ven los descargados; sin caché se ofrece reintentar
        setAnimales(lista ?? [])
        if (!lista?.length) setError(fallo)
      }))
    leer('/api/recordatorios').then((lista) => setControles(proximos(lista))).catch(() => setControles(null)) // sin ellos se ve igual el inventario
  }, [])
  useEffect(cargar, [cargar])

  const verLotes = parametros.get('ver') === 'lotes'
  const texto = parametros.get('buscar') ?? ''
  const especie = ESPECIES.some(({ id }) => id === parametros.get('especie')) ? parametros.get('especie') : ''

  function cambiar(cambios) {
    const nuevos = new URLSearchParams(parametros)
    for (const [clave, valor] of Object.entries(cambios)) valor ? nuevos.set(clave, valor) : nuevos.delete(clave)
    ir(nuevos.size ? `/animales?${nuevos}` : '/animales', { reemplazar: true })
  }

  const buscado = simple(texto)
  const visibles = (animales ?? []).filter((animal) => {
    if (verLotes) return animal.lote
    if (especie && animal.especie !== especie) return false
    if (buscado) return [animal.arete, animal.nombre, animal.lote].some((dato) => simple(dato).includes(buscado))
    return animal.arete || especie // sin filtros, los lotes tienen su pestaña
  })
  const titulo = especie ? mayuscula(especieDe(especie).varios) : 'Animales'

  function contenido() {
    if (error) {
      return (
        <Estado
          role="alert" titulo="No pudimos cargar tus animales"
          dibujo={<span className="estado-circulo"><Icono nombre={error.sinConexion ? 'sinconexion' : 'aviso'} tamano={40} /></span>}
          accion={<button type="button" className="boton" onClick={cargar}>Intentar otra vez</button>}
        >
          {error.message}
        </Estado>
      )
    }
    if (!animales) return <Cargando texto="Cargando tus animales…" />
    if (!animales.length) {
      return (
        <Estado
          titulo="Registra tu primer animal" dibujo={<img src="/animales.svg" alt="" width="194" height="111" />}
          accion={<Enlace a="/animales/registrar" className="boton"><Icono nombre="agregar" /> Registrar animal o lote</Enlace>}
        >
          Crea su ficha para guardar vacunas, tratamientos y novedades.
        </Estado>
      )
    }
    return (
      <>
        <Selector
          etiqueta="Tipo de registro" opciones={['Animales', 'Lotes']} elegida={verLotes ? 1 : 0}
          alElegir={(lotes) => cambiar(lotes ? { ver: 'lotes', buscar: '', especie: '' } : { ver: '' })}
        />
        {!verLotes && (
          <div className="inventario-filtros">
            <div className="inventario-buscar">
              <Buscador texto={texto} alCambiar={(buscar) => cambiar({ buscar })} />
              <Enlace a="/escanear" className="boton boton-borde"><Icono nombre="codigoqr" /> Escanear</Enlace>
            </div>
            <FiltroEspecies elegida={especie} alElegir={(id) => cambiar({ especie: id })} />
          </div>
        )}
        <h2 className="inventario-total" role="status">
          {verLotes ? `Lotes · ${visibles.length}` : resumen(visibles, titulo)}
        </h2>
        {visibles.length ? <ListaAnimales animales={visibles} controles={controles} /> : sinResultados()}
        {verLotes && visibles.length > 0 && (
          <p className="inventario-nota">Estos lotes se cuentan por separado de los animales con arete.</p>
        )}
      </>
    )
  }

  function sinResultados() {
    if (verLotes) return <Estado titulo="Aún no tienes lotes">Un lote reúne animales sin arete, como las aves.</Estado>
    if (!buscado && !especie) return <Estado titulo="Aún no tienes animales con arete">Tus animales están en Lotes.</Estado>
    return (
      <Estado
        titulo={buscado ? `No encontramos a ${texto.trim()}` : `No tienes ${especieDe(especie).varios}`}
        accion={
          <button type="button" className="boton boton-borde" onClick={() => cambiar({ buscar: '', especie: '' })}>
            {buscado && !especie ? 'Limpiar búsqueda' : 'Quitar filtros'}
          </button>
        }
      >
        {buscado && especie && `Solo se buscó entre ${especieDe(especie).varios}. `}
        {buscado ? 'Revisa el nombre o el número de arete.' : 'El filtro muestra una sola especie.'}
      </Estado>
    )
  }

  return (
    <main className="inventario">
      <CabeceraMarca />
      <div className="pagina">
        <div className="inventario-titulo">
          <div>
            <h1>Animales</h1>
            <p>{finca}</p>
          </div>
          {animales?.length > 0 && (
            <Enlace a="/animales/registrar" className="boton"><Icono nombre="agregar" /> Registrar</Enlace>
          )}
        </div>
        {contenido()}
      </div>
    </main>
  )
}
