import { useEffect, useState } from 'react'
import { useAnimales } from '../animales.js'
import { hoy, pedir } from '../api.js'
import { fechaLarga } from '../historial.js'
import { Enlace, ir } from '../rutas.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Buscador from '../componentes/moleculas/Buscador.jsx'
import CabeceraMarca from '../componentes/moleculas/CabeceraMarca.jsx'
import Cuenta from '../componentes/moleculas/Cuenta.jsx'
import FilaRecordatorio from '../componentes/moleculas/FilaRecordatorio.jsx'
import './Inicio.css'

const ACCESOS = [
  ['/dictar?grabar', 'microfono', 'Dictar'],
  ['/analizar', 'analizar', 'Analizar'],
  ['/escanear', 'codigoqr', 'Escanear QR'],
  ['/animales/registrar', 'agregar', 'Registrar animal'],
]
const A_LA_VISTA = 4 // el resto está en «Ver todos»

function saludo() {
  const hora = new Date().getHours()
  if (hora < 12) return 'Buenos días'
  return hora < 19 ? 'Buenas tardes' : 'Buenas noches'
}

// Cuántos animales se están tratando hoy; null si aún no se sabe
function useEnTratamiento() {
  const [cuantos, setCuantos] = useState(null)
  useEffect(() => {
    pedir('/api/tratamientos/activos', undefined, undefined, 'GET')
      .then((lista) => setCuantos(new Set(lista.map((t) => t.animal_id)).size))
      .catch(() => {})
  }, [])
  return cuantos
}

export default function Inicio({ sesion, recordatorios, alSalir }) {
  const [buscado, setBuscado] = useState('')
  const animales = useAnimales()
  const enTratamiento = useEnTratamiento()
  const total = Object.values(animales).reduce((suma, { cantidad }) => suma + (cantidad ?? 1), 0) // un lote cuenta por todos los suyos
  const pendientes = recordatorios.lista?.filter((r) => !r.completado) // la API ya los ordena por fecha
  const deHoy = pendientes?.filter((r) => r.vence <= hoy()) ?? []
  const visibles = deHoy.length ? deHoy.slice(0, A_LA_VISTA) : pendientes?.slice(0, 1) ?? []

  function buscar(evento) {
    evento.preventDefault()
    ir(`/animales?${new URLSearchParams({ buscar: buscado })}`)
  }

  return (
    <main className="inicio">
      <CabeceraMarca />
      <div className="inicio-contenido">
        <div className="inicio-saludo">
          <h1>{saludo()}, {sesion.nombre.split(' ')[0]}</h1>
          <Cuenta sesion={sesion} alSalir={alSalir} className="inicio-finca">
            <span>
              {sesion.finca_nombre}
              {total > 0 && <span className="inicio-total"> · {total} {total === 1 ? 'animal' : 'animales'}</span>}
              <span className="inicio-fecha"> · {fechaLarga(hoy())}</span>
            </span> <Icono nombre="desplegar" tamano={18} />
          </Cuenta>
        </div>
        <form className="inicio-buscar" onSubmit={buscar}><Buscador texto={buscado} alCambiar={setBuscado} /></form>

        <nav className="inicio-accesos" aria-label="Accesos rápidos">
          {ACCESOS.map(([a, icono, texto]) => <Enlace key={a} a={a}><Icono nombre={icono} tamano={32} /> {texto}</Enlace>)}
        </nav>

        <section className="inicio-hoy">
          <h2>{deHoy.length ? `Hoy, ${deHoy.length} por hacer` : 'Hoy'}</h2>
          <Enlace a="/recordatorios" className="boton-texto">Ver todos</Enlace>
          {recordatorios.error && <p role="alert">No pudimos cargar tus recordatorios. {recordatorios.error.message}</p>}
          {pendientes && !deHoy.length && <p>No tienes nada pendiente para hoy.{visibles.length > 0 && ' Tu próximo control:'}</p>}
          {visibles.map((r) => <FilaRecordatorio key={r.id} recordatorio={r} animal={animales[r.animal_id]} />)}
        </section>

        <dl className="inicio-cifras">
          {total > 0 && <div><dt>Animales</dt><dd>{total}</dd></div>}
          {enTratamiento !== null && <div><dt>En tratamiento</dt><dd>{enTratamiento}</dd></div>}
        </dl>
      </div>
    </main>
  )
}
